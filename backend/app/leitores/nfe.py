"""Leitura do XML da NF-e, modelo 55, leiaute 4.00. Função pura: bytes entram, `NotaLida` sai.

O arquivo é tratado como hostil: sem DTD, sem entidades e sem rede. A leitura confere a estrutura e a coerência
interna. Não confere a assinatura digital nem consulta a SEFAZ: não prova que a nota é autêntica ou que continua
autorizada (RN-32).
"""

import re
from collections.abc import Iterator
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Final

from lxml import etree

from app.modelos.notas import AvisoDaNota, ItemDaNota, Nota, NotaLida, Participante, Tributo, TributoDaNota
from app.nucleo.erros import NotaRecusada
from app.validacoes.documentos import chave_valida, documento_valido

TAMANHO_MAXIMO: Final = 1024 * 1024
"""O leiaute limita o envio à SEFAZ a 500 KB; o dobro cobre o protocolo e a formatação."""
ITENS_MAXIMOS: Final = 990

_NS = "{http://www.portalfiscal.inf.br/nfe}"
# Com outra codificação, um DOCTYPE poderia passar despercebido pela busca abaixo.
_CODIFICACOES = {None, "UTF-8", "ISO-8859-1", "WINDOWS-1252", "US-ASCII", "ASCII"}
_PROIBIDO = re.compile(rb"<!(DOCTYPE|ENTITY)", re.IGNORECASE)
_AUTORIZADA = {"100", "150"}
# Séries em que a nota é emitida pelo fisco: o CNPJ da chave é o do órgão, e não o do emitente.
_SERIES_AVULSAS = range(890, 920)

type _No = etree._Element


# ---------------------------------------------------------------- Campos


def _filho(no: _No, caminho: str) -> _No | None:
    return no.find("/".join(_NS + parte for parte in caminho.split("/")))


def _exigir(no: _No, caminho: str) -> _No:
    achado = _filho(no, caminho)
    if achado is None:
        raise NotaRecusada("nota_incompleta", caminho)
    return achado


def _texto(no: _No, caminho: str, maximo: int = 200, formato: str | None = None) -> str | None:
    """`None` se a tag não existe ou está vazia. Fora do formato é recusa, e não um palpite."""
    achado = _filho(no, caminho)
    valor = " ".join((achado.text or "").split()) if achado is not None else ""
    if not valor:
        return None
    if len(valor) > maximo or (formato and not re.fullmatch(formato, valor, re.ASCII)):
        raise NotaRecusada("nota_incompleta", caminho)
    return valor


def _obrigatorio(no: _No, caminho: str, maximo: int = 200, formato: str | None = None) -> str:
    valor = _texto(no, caminho, maximo, formato)
    if valor is None:
        raise NotaRecusada("nota_incompleta", caminho)
    return valor


def _centavos(no: _No, caminho: str) -> int | None:
    valor = _texto(no, caminho, formato=r"\d{1,13}(\.\d{1,2})?")
    return None if valor is None else int(Decimal(valor).scaleb(2))


def _centavos_obrigatorio(no: _No, caminho: str) -> int:
    valor = _centavos(no, caminho)
    if valor is None:
        raise NotaRecusada("nota_incompleta", caminho)
    return valor


def _aliquota(no: _No, caminho: str) -> Decimal | None:
    valor = _texto(no, caminho, formato=r"\d{1,5}(\.\d{1,4})?")
    return None if valor is None else Decimal(valor)


def _instante(no: _No, caminho: str) -> datetime:
    valor = _obrigatorio(no, caminho, formato=r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d([+-]\d\d:\d\d|Z)")
    try:
        return datetime.fromisoformat(valor)
    except ValueError as erro:
        raise NotaRecusada("nota_incompleta", caminho) from erro


# ---------------------------------------------------------------- Documento


def _abrir(conteudo: bytes) -> _No:
    if len(conteudo) > TAMANHO_MAXIMO:
        raise NotaRecusada("arquivo_grande")
    if _PROIBIDO.search(conteudo):
        raise NotaRecusada("xml_inseguro")
    analisador = etree.XMLParser(
        resolve_entities=False,
        no_network=True,
        load_dtd=False,
        dtd_validation=False,
        attribute_defaults=False,
        huge_tree=False,
        recover=False,
        remove_comments=True,
        remove_pis=True,
    )
    try:
        raiz = etree.fromstring(conteudo, analisador)
    # LookupError: codificação desconhecida. A mensagem original pode repetir conteúdo do arquivo.
    except (etree.XMLSyntaxError, ValueError, LookupError):
        raise NotaRecusada("xml_invalido") from None
    informacao = raiz.getroottree().docinfo
    if informacao.internalDTD is not None or informacao.doctype:
        raise NotaRecusada("xml_inseguro")
    codificacao = informacao.encoding
    if (codificacao.upper() if codificacao else None) not in _CODIFICACOES:
        raise NotaRecusada("xml_invalido", "codificação")
    return raiz


def _localizar(raiz: _No) -> tuple[_No, _No | None]:
    """A nota e o protocolo, que só existe em `nfeProc`."""
    if raiz.tag == f"{_NS}nfeProc":
        nota, protocolo = _exigir(raiz, "NFe"), _filho(raiz, "protNFe/infProt")
    elif raiz.tag == f"{_NS}NFe":
        nota, protocolo = raiz, None
    else:
        raise NotaRecusada("nao_e_nfe")
    corpo = _exigir(nota, "infNFe")
    if _obrigatorio(corpo, "ide/mod", 2) != "55":
        raise NotaRecusada("modelo_nao_aceito")
    if corpo.get("versao") != "4.00":
        raise NotaRecusada("versao_nao_aceita")
    return corpo, protocolo


def _participante(no: _No, endereco: str) -> Participante:
    local = _filho(no, endereco)
    partes = [_texto(local, tag) for tag in ("xLgr", "nro", "xCpl", "xBairro")] if local is not None else []
    return Participante(
        documento=_texto(no, "CNPJ", formato=r"[0-9A-Z]{14}") or _texto(no, "CPF", formato=r"\d{11}"),
        nome=_texto(no, "xNome"),
        nome_fantasia=_texto(no, "xFant"),
        inscricao_estadual=_texto(no, "IE", 20),
        cep=_texto(local, "CEP", formato=r"\d{8}") if local is not None else None,
        endereco=", ".join(parte for parte in partes if parte)[:300] or None,
        municipio=_texto(local, "xMun", 120) if local is not None else None,
        uf=_texto(local, "UF", formato="[A-Z]{2}") if local is not None else None,
    )


def _conferir_chave(corpo: _No, emitente: Participante, emissao: date) -> str:
    """A chave repete dados da nota. Divergência indica arquivo alterado ou montado à mão."""
    chave = (corpo.get("Id") or "").removeprefix("NFe")
    if not chave_valida(chave):
        raise NotaRecusada("chave_de_acesso_invalida", "dígito verificador")
    serie = _obrigatorio(corpo, "ide/serie", formato=r"\d{1,3}")
    esperado = {
        "cUF": (chave[:2], _obrigatorio(corpo, "ide/cUF")),
        "dhEmi": (chave[2:6], f"{emissao:%y%m}"),
        "mod": (chave[20:22], "55"),
        "serie": (chave[22:25], serie.zfill(3)),
        "nNF": (chave[25:34], _obrigatorio(corpo, "ide/nNF", formato=r"\d{1,9}").zfill(9)),
    }
    if int(serie) not in _SERIES_AVULSAS:
        esperado["emit"] = (chave[6:20], (emitente.documento or "").zfill(14))
    for campo, (na_chave, na_nota) in esperado.items():
        if na_chave != na_nota:
            raise NotaRecusada("chave_de_acesso_invalida", campo)
    return chave


def _conferir_protocolo(protocolo: _No | None, chave: str) -> tuple[str | None, datetime | None]:
    if protocolo is None:
        return None, None
    if _obrigatorio(protocolo, "chNFe") != chave:
        raise NotaRecusada("chave_de_acesso_invalida", "protocolo")
    # Denegada ou rejeitada: a operação não foi autorizada, então não há compra a registrar.
    if _obrigatorio(protocolo, "cStat") not in _AUTORIZADA:
        raise NotaRecusada("nota_nao_autorizada")
    numero = _texto(protocolo, "nProt", formato=r"\d{1,20}")
    return numero, _instante(protocolo, "dhRecbto") if numero else None


# ---------------------------------------------------------------- Itens


def _item(detalhe: _No) -> ItemDaNota:
    numero = detalhe.get("nItem") or ""
    if not re.fullmatch(r"[1-9]\d{0,2}", numero, re.ASCII):
        raise NotaRecusada("nota_incompleta", "det/nItem")
    produto = _exigir(detalhe, "prod")
    return ItemDaNota(
        numero=int(numero),
        codigo=_obrigatorio(produto, "cProd", 120),
        descricao=_obrigatorio(produto, "xProd", 300),
        ncm=_texto(produto, "NCM", formato=r"\d{2}|\d{8}"),
        cfop=_obrigatorio(produto, "CFOP", formato=r"\d{4}"),
        cest=_texto(produto, "CEST", formato=r"\d{7}"),
        unidade=_obrigatorio(produto, "uCom", 20),
        quantidade=Decimal(_obrigatorio(produto, "qCom", formato=r"\d{1,11}(\.\d{1,4})?")),
        valor_unitario=Decimal(_obrigatorio(produto, "vUnCom", formato=r"\d{1,11}(\.\d{1,10})?")),
        valor_total=_centavos_obrigatorio(produto, "vProd"),
        valor_desconto=_centavos(produto, "vDesc"),
        valor_frete=_centavos(produto, "vFrete"),
        valor_seguro=_centavos(produto, "vSeg"),
        valor_outras=_centavos(produto, "vOutro"),
        compoe_total=_obrigatorio(produto, "indTot", formato="[01]") == "1",
    )


# ---------------------------------------------------------------- Tributos

type _Campos = tuple[Tributo, str | None, str | None, str | None]
"""Tributo e as tags da base de cálculo, da alíquota e do valor."""

_ICMS: tuple[_Campos, ...] = (
    ("icms", "vBC", "pICMS", "vICMS"),
    ("fcp", "vBCFCP", "pFCP", "vFCP"),
    ("icms_st", "vBCST", "pICMSST", "vICMSST"),
    ("fcp_st", "vBCFCPST", "pFCPST", "vFCPST"),
    ("icms_st_retido", "vBCSTRet", "pST", "vICMSSTRet"),
    ("fcp_st_retido", "vBCFCPSTRet", "pFCPSTRet", "vFCPSTRet"),
    ("icms_desonerado", None, None, "vICMSDeson"),
    ("icms_credito_simples", None, "pCredSN", "vCredICMSSN"),
)
_ICMS_DESTINO: tuple[_Campos, ...] = (
    ("icms_uf_destino", "vBCUFDest", "pICMSUFDest", "vICMSUFDest"),
    ("fcp_uf_destino", "vBCFCPUFDest", "pFCPUFDest", "vFCPUFDest"),
)
_IBS_CBS: tuple[_Campos, ...] = (
    ("ibs_uf", "vBC", "gIBSUF/pIBSUF", "gIBSUF/vIBSUF"),
    ("ibs_municipio", "vBC", "gIBSMun/pIBSMun", "gIBSMun/vIBSMun"),
    ("ibs", "vBC", None, "vIBS"),
    ("cbs", "vBC", "gCBS/pCBS", "gCBS/vCBS"),
)
_TOTAIS: tuple[_Campos, ...] = (
    ("icms", "ICMSTot/vBC", None, "ICMSTot/vICMS"),
    ("icms_desonerado", None, None, "ICMSTot/vICMSDeson"),
    ("icms_uf_destino", None, None, "ICMSTot/vICMSUFDest"),
    ("icms_st", "ICMSTot/vBCST", None, "ICMSTot/vST"),
    ("fcp", None, None, "ICMSTot/vFCP"),
    ("fcp_uf_destino", None, None, "ICMSTot/vFCPUFDest"),
    ("fcp_st", None, None, "ICMSTot/vFCPST"),
    ("fcp_st_retido", None, None, "ICMSTot/vFCPSTRet"),
    ("ipi", None, None, "ICMSTot/vIPI"),
    ("ii", None, None, "ICMSTot/vII"),
    ("pis", None, None, "ICMSTot/vPIS"),
    ("cofins", None, None, "ICMSTot/vCOFINS"),
    ("is", None, None, "ISTot/vIS"),
    ("ibs_uf", "IBSCBSTot/vBCIBSCBS", None, "IBSCBSTot/gIBS/gIBSUF/vIBSUF"),
    ("ibs_municipio", "IBSCBSTot/vBCIBSCBS", None, "IBSCBSTot/gIBS/gIBSMun/vIBSMun"),
    ("ibs", "IBSCBSTot/vBCIBSCBS", None, "IBSCBSTot/gIBS/vIBS"),
    ("cbs", "IBSCBSTot/vBCIBSCBS", None, "IBSCBSTot/gCBS/vCBS"),
)
_LIDOS = {"vTotTrib", "ICMS", "ICMSUFDest", "IPI", "II", "PIS", "PISST", "COFINS", "COFINSST", "IS", "IBSCBS"}
_LIDOS_IBS_CBS = {"CST", "cClassTrib", "indDoacao", "gIBSCBS"}


def _ler(no: _No, campos: tuple[_Campos, ...], item: int | None, cst: str | None = None) -> Iterator[TributoDaNota]:
    """O primeiro da lista sai mesmo sem valores, se houver CST: "isento" também é informação."""
    for indice, (tributo, base, aliquota, valor) in enumerate(campos):
        lido = TributoDaNota(
            item=item,
            tributo=tributo,
            cst=cst,
            base_calculo=_centavos(no, base) if base else None,
            aliquota=_aliquota(no, aliquota) if aliquota else None,
            valor=_centavos(no, valor) if valor else None,
        )
        # Só a base, repetida de outro tributo, não é informação sobre este.
        if (
            lido.valor is not None
            or lido.aliquota is not None
            or (indice == 0 and (cst or lido.base_calculo is not None))
        ):
            yield lido


def _nome(no: _No) -> str:
    return etree.QName(no).localname


def _tributos_do_item(imposto: _No, item: int) -> Iterator[TributoDaNota]:
    def grupos(caminho: str) -> list[_No]:
        pai = _filho(imposto, caminho)
        return [] if pai is None else list(pai)

    for grupo in grupos("ICMS"):
        cst = _texto(grupo, "CST", 4) or _texto(grupo, "CSOSN", 4)
        yield from _ler(grupo, _ICMS, item, cst)
    for grupo in grupos("IPI"):
        if _nome(grupo) in ("IPITrib", "IPINT"):
            yield from _ler(grupo, (("ipi", "vBC", "pIPI", "vIPI"),), item, _texto(grupo, "CST", 4))
    for grupo in grupos("PIS"):
        yield from _ler(grupo, (("pis", "vBC", "pPIS", "vPIS"),), item, _texto(grupo, "CST", 4))
    for grupo in grupos("COFINS"):
        yield from _ler(grupo, (("cofins", "vBC", "pCOFINS", "vCOFINS"),), item, _texto(grupo, "CST", 4))
    simples: tuple[tuple[str, tuple[_Campos, ...]], ...] = (
        ("ICMSUFDest", _ICMS_DESTINO),
        ("II", (("ii", "vBC", None, "vII"),)),
        ("PISST", (("pis_st", "vBC", "pPIS", "vPIS"),)),
        ("COFINSST", (("cofins_st", "vBC", "pCOFINS", "vCOFINS"),)),
    )
    for tag, campos in simples:
        if (no := _filho(imposto, tag)) is not None:
            yield from _ler(no, campos, item)
    if (seletivo := _filho(imposto, "IS")) is not None:
        yield from _ler(seletivo, (("is", "vBCIS", "pIS", "vIS"),), item, _texto(seletivo, "CSTIS", 4))
    if (reforma := _filho(imposto, "IBSCBS")) is not None and (valores := _filho(reforma, "gIBSCBS")) is not None:
        yield from _ler(valores, _IBS_CBS, item, _texto(reforma, "CST", 4))


def _tem_tributo_nao_lido(detalhe: _No, imposto: _No) -> bool:
    """O que o leitor não extrai, como ISS e regime monofásico, é avisado. Continua no arquivo original."""
    if _filho(detalhe, "impostoDevol") is not None or any(_nome(no) not in _LIDOS for no in imposto):
        return True
    icms, reforma = _filho(imposto, "ICMS"), _filho(imposto, "IBSCBS")
    if icms is not None and any("Mono" in _nome(campo) for grupo in icms for campo in grupo):
        return True
    return reforma is not None and any(_nome(no) not in _LIDOS_IBS_CBS for no in reforma)


# ---------------------------------------------------------------- Coerência


def _somas_divergem(nota: Nota, itens: list[ItemDaNota]) -> bool:
    pares = (
        (nota.valor_produtos, sum(item.valor_total for item in itens if item.compoe_total)),
        (nota.valor_desconto, sum(item.valor_desconto or 0 for item in itens)),
        (nota.valor_frete, sum(item.valor_frete or 0 for item in itens)),
        (nota.valor_seguro, sum(item.valor_seguro or 0 for item in itens)),
        (nota.valor_outras, sum(item.valor_outras or 0 for item in itens)),
    )
    return any(total is not None and total != soma for total, soma in pares)


def _total_diverge(corpo: _No, totais: _No, itens: list[ItemDaNota]) -> bool:
    """Refaz o vNF com as parcelas do leiaute (regra W16-10, rejeição 610), com a mesma tolerância de um centavo.

    A SEFAZ aceita o total com ou sem a subtração do ICMS desonerado, e só parte das notas soma serviços: qualquer
    dessas contas vale. Importação (CFOP iniciado em 3) fica fora da regra. IBS, CBS e IS não entram no vNF.
    """
    if any(item.cfop.startswith("3") for item in itens):
        return False

    def parcela(caminho: str) -> int:
        return _centavos(totais, caminho) or 0

    somadas = ("vProd", "vST", "vFCPST", "vICMSMonoReten", "vFrete", "vSeg", "vOutro", "vII", "vIPI", "vIPIDevol")
    calculado = sum(parcela(f"ICMSTot/{tag}") for tag in somadas) - parcela("ICMSTot/vDesc")
    # PIS-ST e COFINS-ST só compõem o total quando o próprio item diz que sim.
    for grupo, indicador, valor in (("PISST", "indSomaPISST", "vPIS"), ("COFINSST", "indSomaCOFINSST", "vCOFINS")):
        for detalhe in corpo.findall(f"{_NS}det"):
            retido = _filho(detalhe, f"imposto/{grupo}")
            if retido is not None and _texto(retido, indicador) == "1":
                calculado += _centavos(retido, valor) or 0
    informado = parcela("ICMSTot/vNF")
    aceitos = (
        calculado - desonerado + servicos
        for desonerado in (0, parcela("ICMSTot/vICMSDeson"))
        for servicos in (0, parcela("ISSQNtot/vServ"))
    )
    return all(abs(informado - aceito) > 1 for aceito in aceitos)


def _item_diverge(item: ItemDaNota) -> bool:
    """A SEFAZ tolera um centavo entre quantidade × unitário e o total do item."""
    calculado = (item.quantidade * item.valor_unitario * 100).quantize(Decimal(1), ROUND_HALF_UP)
    return abs(int(calculado) - item.valor_total) > 1


def ler_nfe(conteudo: bytes) -> NotaLida:
    """Lança `NotaRecusada` com o motivo."""
    corpo, protocolo = _localizar(_abrir(conteudo))
    ide, totais = _exigir(corpo, "ide"), _exigir(corpo, "total")

    emitente = _participante(_exigir(corpo, "emit"), "enderEmit")
    if not emitente.nome or not emitente.documento or not documento_valido(emitente.documento):
        raise NotaRecusada("nota_incompleta", "emit")
    destino = _filho(corpo, "dest")
    emitida_em = _instante(ide, "dhEmi")
    chave = _conferir_chave(corpo, emitente, emitida_em.date())
    numero_do_protocolo, autorizada_em = _conferir_protocolo(protocolo, chave)

    detalhes = corpo.findall(f"{_NS}det")
    if not 0 < len(detalhes) <= ITENS_MAXIMOS:
        raise NotaRecusada("nota_incompleta", "det")
    itens = [_item(detalhe) for detalhe in detalhes]
    if len({item.numero for item in itens}) != len(itens):
        raise NotaRecusada("nota_incompleta", "det/nItem")

    tributos: list[TributoDaNota] = []
    nao_lido = _filho(totais, "ISSQNtot") is not None
    for detalhe, item in zip(detalhes, itens, strict=True):
        imposto = _exigir(detalhe, "imposto")
        tributos += _tributos_do_item(imposto, item.numero)
        nao_lido = nao_lido or _tem_tributo_nao_lido(detalhe, imposto)
    tributos += _ler(totais, _TOTAIS, None)
    if len({(tributo.item, tributo.tributo) for tributo in tributos}) != len(tributos):
        raise NotaRecusada("nota_incompleta", "imposto")

    nota = Nota(
        chave=chave,
        numero=str(int(_obrigatorio(ide, "nNF"))),
        serie=_obrigatorio(ide, "serie"),
        emissao=emitida_em.date(),
        emitida_em=emitida_em,
        natureza_operacao=_obrigatorio(ide, "natOp", 120),
        tipo_operacao="entrada" if _obrigatorio(ide, "tpNF", formato="[01]") == "0" else "saida",
        finalidade=int(_obrigatorio(ide, "finNFe", formato="[1-9]")),
        ambiente="producao" if _obrigatorio(ide, "tpAmb", formato="[12]") == "1" else "homologacao",
        protocolo=numero_do_protocolo,
        autorizada_em=autorizada_em,
        emitente=emitente,
        destinatario=None if destino is None else _participante(destino, "enderDest"),
        valor_produtos=_centavos_obrigatorio(totais, "ICMSTot/vProd"),
        valor_desconto=_centavos(totais, "ICMSTot/vDesc"),
        valor_frete=_centavos(totais, "ICMSTot/vFrete"),
        valor_seguro=_centavos(totais, "ICMSTot/vSeg"),
        valor_outras=_centavos(totais, "ICMSTot/vOutro"),
        valor_total=_centavos_obrigatorio(totais, "ICMSTot/vNF"),
        valor_total_reforma=_centavos(totais, "vNFTot"),
        avisos=[],
    )
    condicoes: tuple[tuple[AvisoDaNota, bool], ...] = (
        ("homologacao", nota.ambiente == "homologacao"),
        ("sem_protocolo", nota.protocolo is None),
        ("finalidade_especial", nota.finalidade != 1),
        ("soma_divergente", _somas_divergem(nota, itens)),
        ("total_divergente", _total_diverge(corpo, totais, itens)),
        ("item_divergente", any(_item_diverge(item) for item in itens)),
        ("tributo_nao_reconhecido", nao_lido),
    )
    avisos = [aviso for aviso, vale in condicoes if vale]
    return NotaLida(nota=nota.model_copy(update={"avisos": avisos}), itens=itens, tributos=tributos)

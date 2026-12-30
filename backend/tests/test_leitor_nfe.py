"""RN-31 e RN-32: o que sai de um XML de NF-e, e o que é recusado."""

from datetime import date
from decimal import Decimal

import pytest

from app.leitores.nfe import TAMANHO_MAXIMO, ler_nfe
from app.modelos.notas import NotaLida, TributoDaNota
from app.nucleo.erros import NotaRecusada
from app.validacoes.documentos import chave_valida, cnpj_valido, cpf_valido
from tests.nfe_ficticia import EMPRESA, FORNECEDOR, IBSCBS, NS, NotaFicticia


def tributo(lida: NotaLida, nome: str, item: int | None) -> TributoDaNota | None:
    return next((t for t in lida.tributos if (t.tributo, t.item) == (nome, item)), None)


def recusa(conteudo: bytes) -> str:
    with pytest.raises(NotaRecusada) as erro:
        ler_nfe(conteudo)
    return erro.value.codigo


# ---------------------------------------------------------------- Extração


def test_identificacao_e_participantes() -> None:
    ficticia = NotaFicticia()
    nota = ler_nfe(ficticia.xml()).nota
    assert (nota.chave, nota.numero, nota.serie) == (ficticia.chave_calculada(), "1234", "1")
    assert (nota.emissao, nota.natureza_operacao, nota.tipo_operacao) == (
        date(2026, 12, 10), "Venda de mercadoria", "saida",
    )  # fmt: skip
    assert (nota.protocolo, nota.ambiente) == ("135260000000001", "producao")
    assert nota.emitente.documento == FORNECEDOR
    assert nota.emitente.nome_fantasia == "Fictícia Solar"
    assert nota.emitente.endereco == "Rua do Exemplo, 100, Centro"
    assert (nota.emitente.municipio, nota.emitente.uf) == ("São Paulo", "SP")
    assert nota.destinatario is not None
    assert nota.destinatario.documento == EMPRESA
    assert nota.destinatario.inscricao_estadual is None
    assert nota.avisos == []


def test_totais_em_centavos() -> None:
    nota = ler_nfe(NotaFicticia().xml()).nota
    assert (nota.valor_produtos, nota.valor_desconto, nota.valor_frete) == (105000, 5000, 3000)
    assert (nota.valor_total, nota.valor_total_reforma) == (110200, 111200)


def test_rn31_itens_guardam_todas_as_casas_e_distinguem_ausente_de_zero() -> None:
    com_zero = NotaFicticia(trocar={"<indTot>": "<vOutro>0.00</vOutro><indTot>"})
    modulo, cabo = ler_nfe(com_zero.xml()).itens
    assert modulo.descricao == "Módulo fotovoltaico fictício 550 W & cabo"
    assert (modulo.quantidade, modulo.valor_unitario) == (Decimal("3.0000"), Decimal("333.3333333333"))
    assert (modulo.valor_outras, modulo.valor_seguro) == (0, None)
    assert (cabo.quantidade, cabo.cest, cabo.valor_desconto, cabo.valor_total) == (Decimal("12.3456"), None, None, 5000)


def test_tributos_por_item_e_totais() -> None:
    lida = ler_nfe(NotaFicticia().xml())
    icms = tributo(lida, "icms", 1)
    assert icms == TributoDaNota(
        item=1, tributo="icms", cst="10", base_calculo=100000, aliquota=Decimal("18.0000"), valor=18000
    )
    valores = {t.tributo: t.valor for t in lida.tributos if t.item == 1}
    assert valores == {
        "icms": 18000, "fcp": 2000, "icms_st": 7200, "ipi": 0, "pis": 1650, "cofins": 7600,
        "ibs_uf": 100, "ibs_municipio": 0, "ibs": 100, "cbs": 900,
    }  # fmt: skip
    totais = {t.tributo: t.valor for t in lida.tributos if t.item is None}
    assert (totais["icms"], totais["icms_st"], totais["ibs"], totais["cbs"]) == (18000, 7200, 100, 900)
    assert "is" not in totais


def test_rn31_isento_tem_cst_e_nenhum_valor() -> None:
    lida = ler_nfe(NotaFicticia().xml())
    icms = tributo(lida, "icms", 2)
    assert icms is not None
    assert (icms.cst, icms.base_calculo, icms.aliquota, icms.valor) == ("40", None, None, None)
    assert tributo(lida, "ipi", 2) is None


def test_simples_nacional_e_st_retido() -> None:
    retido = (
        "<ICMS><ICMSSN500><orig>0</orig><CSOSN>500</CSOSN><vBCSTRet>10.00</vBCSTRet><pST>18.00</pST>"
        "<vICMSSTRet>1.80</vICMSSTRet></ICMSSN500></ICMS>"
    )
    lida = ler_nfe(NotaFicticia(trocar={"<ICMS><ICMS40><orig>0</orig><CST>40</CST></ICMS40></ICMS>": retido}).xml())
    icms, st = tributo(lida, "icms", 2), tributo(lida, "icms_st_retido", 2)
    assert icms is not None
    assert (icms.cst, icms.valor) == ("500", None)
    assert st is not None
    assert (st.base_calculo, st.valor) == (1000, 180)


def test_nfe_sem_protocolo() -> None:
    nota = ler_nfe(NotaFicticia(protocolo=None).xml()).nota
    assert (nota.protocolo, nota.autorizada_em, nota.avisos) == (None, None, ["sem_protocolo"])


def test_emitente_pessoa_fisica() -> None:
    # CPF de exemplo, comum em documentação de validadores.
    nota = ler_nfe(NotaFicticia(emitente="12345678909").xml()).nota
    assert nota.emitente.documento == "12345678909"


@pytest.mark.parametrize(
    ("trocar", "aviso"),
    [
        ({"<finNFe>1": "<finNFe>4"}, "finalidade_especial"),
        ({"<indTot>1": "<indTot>0"}, "soma_divergente"),
        ({"<vNF>1102.00": "<vNF>1102.02"}, "total_divergente"),
        ({"<vNF>1102.00": "<vNF>1000.00"}, "total_divergente"),
        ({"<vIPI>0.00</vIPI><vIPIDevol>": "<vIPI>5.00</vIPI><vIPIDevol>"}, "total_divergente"),
        ({"<qCom>3.0000": "<qCom>4.0000"}, "item_divergente"),
        (
            {IBSCBS: "<IBSCBS><CST>620</CST><cClassTrib>620001</cClassTrib><gIBSCBSMono/></IBSCBS>"},
            "tributo_nao_reconhecido",
        ),
        ({"</imposto></det><det": "</imposto><impostoDevol/></det><det"}, "tributo_nao_reconhecido"),
    ],
)
def test_avisos(trocar: dict[str, str], aviso: str) -> None:
    assert ler_nfe(NotaFicticia(trocar=trocar).xml()).nota.avisos == [aviso]


PIS_ST = "<PISST><indSomaPISST>{}</indSomaPISST><vBC>10.00</vBC><pPIS>1.0000</pPIS><vPIS>3.00</vPIS></PISST><COFINS>"


@pytest.mark.parametrize(
    "trocar",
    [
        # Um centavo de arredondamento.
        {"<vNF>1102.00": "<vNF>1102.01"},
        # ICMS desonerado: subtraído ou não, a SEFAZ aceita.
        {"<vICMSDeson>0.00": "<vICMSDeson>100.00"},
        {"<vICMSDeson>0.00": "<vICMSDeson>100.00", "<vNF>1102.00": "<vNF>1002.00"},
        # Outras parcelas do leiaute.
        {"<vIPIDevol>0.00": "<vIPIDevol>8.00", "<vNF>1102.00": "<vNF>1110.00"},
        {"<vII>0.00": "<vII>8.00", "<vNF>1102.00": "<vNF>1110.00"},
        {"<vFCPST>0.00": "<vFCPST>8.00", "<vNF>1102.00": "<vNF>1110.00"},
        {"<vProd>1050.00": "<vICMSMonoReten>8.00</vICMSMonoReten><vProd>1050.00", "<vNF>1102.00": "<vNF>1110.00"},
        # PIS-ST só soma quando o item diz.
        {"<COFINS>": PIS_ST.format(1), "<vNF>1102.00": "<vNF>1105.00"},
        {"<COFINS>": PIS_ST.format(0)},
        # Importação fica fora da regra.
        {"<CFOP>5405": "<CFOP>3102", "<vNF>1102.00": "<vNF>1500.00"},
    ],
)
def test_rn31_total_que_o_leiaute_permite_nao_gera_aviso(trocar: dict[str, str]) -> None:
    assert ler_nfe(NotaFicticia(trocar=trocar).xml()).nota.avisos == []


def test_rn31_total_com_servico_so_avisa_do_iss() -> None:
    servico = "</ICMSTot><ISSQNtot><vServ>50.00</vServ></ISSQNtot>"
    lida = ler_nfe(NotaFicticia(trocar={"</ICMSTot>": servico, "<vNF>1102.00": "<vNF>1152.00"}).xml())
    assert lida.nota.avisos == ["tributo_nao_reconhecido"]


def test_homologacao() -> None:
    assert ler_nfe(NotaFicticia(ambiente=2).xml()).nota.avisos == ["homologacao"]


# ---------------------------------------------------------------- Recusas


def com_dtd(dtd: str, valor: str = "") -> bytes:
    xml = NotaFicticia(trocar={"Venda de mercadoria": valor or "Venda"}).xml()
    return xml.replace(b"?>", f"?>{dtd}".encode(), 1)


@pytest.mark.parametrize(
    "conteudo",
    [
        com_dtd('<!DOCTYPE NFe [<!ENTITY x SYSTEM "file:///etc/passwd">]>', "&x;"),
        com_dtd('<!DOCTYPE NFe [<!ENTITY x SYSTEM "http://exemplo.test/x">]>', "&x;"),
        com_dtd('<!DOCTYPE NFe [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;&a;"><!ENTITY c "&b;&b;&b;">]>', "&c;"),
        com_dtd('<!DOCTYPE NFe SYSTEM "http://exemplo.test/nfe.dtd">'),
        com_dtd("<!doctype NFe>"),
    ],
    ids=["arquivo local", "rede", "expansão", "DTD externa", "minúsculas"],
)
def test_dtd_e_entidades_sao_recusadas(conteudo: bytes) -> None:
    assert recusa(conteudo) == "xml_inseguro"


@pytest.mark.parametrize("codificacao", ["utf-16", "utf-32", "utf-7", "cp037"])
def test_dtd_escondida_em_outra_codificacao(codificacao: str) -> None:
    texto = com_dtd('<!DOCTYPE NFe [<!ENTITY x "y">]>', "&x;").decode()
    conteudo = texto.replace("UTF-8", codificacao.upper(), 1).encode(codificacao)
    assert recusa(conteudo) in ("xml_inseguro", "xml_invalido")


@pytest.mark.parametrize(
    "conteudo", [b"", b"nao e xml", b"<NFe>", b"\x00\x01", b'<?xml version="1.0" encoding="x"?><a/>']
)
def test_xml_invalido(conteudo: bytes) -> None:
    assert recusa(conteudo) == "xml_invalido"


def test_tamanho() -> None:
    assert recusa(b" " * (TAMANHO_MAXIMO + 1)) == "arquivo_grande"


def test_outros_documentos() -> None:
    assert recusa(b"<html/>") == "nao_e_nfe"
    assert recusa(f'<cteProc xmlns="{NS}"/>'.encode()) == "nao_e_nfe"
    assert recusa(b"<NFe/>") == "nao_e_nfe"  # sem o namespace


@pytest.mark.parametrize(
    ("trocar", "motivo"),
    [
        ({"<mod>55": "<mod>65"}, "modelo_nao_aceito"),
        ({'<infNFe versao="4.00"': '<infNFe versao="3.10"'}, "versao_nao_aceita"),
        ({"<nNF>1234<": "<nNF>1235<"}, "chave_de_acesso_invalida"),
        ({f"<CNPJ>{FORNECEDOR}": "<CNPJ>11222333000181"}, "chave_de_acesso_invalida"),
        ({"<dhEmi>2026-12": "<dhEmi>2026-11"}, "chave_de_acesso_invalida"),
        ({"<chNFe>35": "<chNFe>36"}, "chave_de_acesso_invalida"),
        ({"<cStat>100": "<cStat>302"}, "nota_nao_autorizada"),
        ({"<vNF>1102.00</vNF>": ""}, "nota_incompleta"),
        ({"<vNF>1102.00": "<vNF>1.102,00"}, "nota_incompleta"),
        ({"<vNF>1102.00": "<vNF>-1102.00"}, "nota_incompleta"),
        ({"<vNF>1102.00": "<vNF>1102.005"}, "nota_incompleta"),
        ({"<vNF>1102.00": "<vNF>NaN"}, "nota_incompleta"),
        ({"<qCom>3.0000": "<qCom>1e3"}, "nota_incompleta"),
        ({'nItem="2"': 'nItem="1"'}, "nota_incompleta"),
        ({"<dhEmi>2026-12-10": "<dhEmi>2026-12-40"}, "nota_incompleta"),
    ],
)
def test_nota_fora_do_leiaute(trocar: dict[str, str], motivo: str) -> None:
    assert recusa(NotaFicticia(trocar=trocar).xml()) == motivo


def test_digito_da_chave() -> None:
    chave = NotaFicticia().chave_calculada()
    trocada = chave[:-1] + str((int(chave[-1]) + 1) % 10)
    assert recusa(NotaFicticia(chave=trocada).xml()) == "chave_de_acesso_invalida"


def test_documentos() -> None:
    assert cnpj_valido("12ABC34501DE35")
    assert cnpj_valido("11222333000181")
    assert not cnpj_valido("11222333000182")
    assert not cnpj_valido("00000000000000")
    assert cpf_valido("12345678909")
    assert not cpf_valido("12345678908")
    assert not chave_valida("0" * 43)
    assert not chave_valida("٣" * 44)

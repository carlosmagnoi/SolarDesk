"""Importação completa: XML fictício, API, RLS e transação no PostgreSQL de verdade."""

import base64
from concurrent.futures import ThreadPoolExecutor
from typing import Any
from uuid import uuid4

import httpx2
import pytest

from app.leitores.nfe import ler_nfe
from tests.integracao.conftest import Cenario
from tests.nfe_ficticia import FORNECEDOR, NotaFicticia

pytestmark = pytest.mark.integracao


def envio(nota: NotaFicticia, **campos: Any) -> dict[str, Any]:
    return {"arquivo": "nota.xml", "conteudo": base64.b64encode(nota.xml()).decode(), **campos}


def test_importar_do_arquivo_ao_banco(cenario: Cenario) -> None:
    notas, nota = f"/empresas/{cenario.empresa_a}/notas", NotaFicticia(numero=1)
    previa = cenario.enviar(f"{notas}/analise", cenario.ana, envio(nota)).json()
    assert (previa["fornecedor"], previa["nota_existente"], previa["nota"]["avisos"]) == (None, None, [])
    assert cenario.ler(cenario.ana, "notas_fiscais", chave=f"eq.{nota.chave_calculada()}") == []

    sem_fornecedor = cenario.enviar(notas, cenario.ana, envio(nota, destinacao="estoque"))
    assert sem_fornecedor.json()["erro"]["codigo"] == "fornecedor_ausente"

    pedido = envio(nota, destinacao="estoque", cadastrar_fornecedor="equipamentos")
    gravada = cenario.enviar(notas, cenario.ana, pedido)
    assert gravada.status_code == 200, gravada.text
    nota_id = gravada.json()["nota_id"]

    (linha,) = cenario.ler(cenario.ana, "notas_fiscais", id=f"eq.{nota_id}")
    # A linha do banco é a mesma que a prévia mostrou.
    for campo, valor in previa["nota"].items():
        if campo not in ("emitida_em", "autorizada_em"):
            assert linha[campo] == valor, campo
    assert linha["valor_total"] == 110200
    itens = cenario.ler(cenario.ana, "notas_fiscais_itens", nota_id=f"eq.{nota_id}", order="numero")
    assert [item["valor_total"] for item in itens] == [100000, 5000]
    assert itens[0]["valor_seguro"] is None
    numeros = cenario.supabase.sql(
        f"select quantidade, valor_unitario from public.notas_fiscais_itens where nota_id = '{nota_id}' and numero = 1"
    )
    assert numeros == "3.0000|333.3333333333"
    tributos = cenario.ler(cenario.ana, "notas_fiscais_tributos", nota_id=f"eq.{nota_id}")
    assert len(tributos) == len(previa["tributos"])
    (arquivo,) = cenario.ler(cenario.ana, "notas_fiscais_arquivos", nota_id=f"eq.{nota_id}")
    assert bytes.fromhex(arquivo["conteudo"].removeprefix("\\x")) == nota.xml()

    repetida = cenario.enviar(notas, cenario.ana, pedido).json()
    assert repetida == {"nota_id": nota_id, "resultado": "repetida"}
    assert cenario.enviar(f"{notas}/analise", cenario.ana, envio(nota)).json()["nota_existente"] == nota_id


def test_confirmacoes_simultaneas_gravam_uma_nota(cenario: Cenario) -> None:
    nota = NotaFicticia(numero=2, emitente="12345678909")
    pedido = envio(nota, destinacao="uso_consumo", cadastrar_fornecedor="outros")
    with ThreadPoolExecutor(8) as linhas:
        respostas = list(
            linhas.map(lambda _: cenario.enviar(f"/empresas/{cenario.empresa_a}/notas", cenario.ana, pedido), range(8))
        )
    assert [resposta.status_code for resposta in respostas] == [200] * 8
    corpos = [resposta.json() for resposta in respostas]
    assert sorted(corpo["resultado"] for corpo in corpos) == ["importada"] + ["repetida"] * 7
    assert len({corpo["nota_id"] for corpo in corpos}) == 1
    assert len(cenario.ler(cenario.ana, "fornecedores", documento="eq.12345678909")) == 1


def test_empresas_isoladas_com_a_mesma_nota(cenario: Cenario) -> None:
    nota = NotaFicticia(numero=3)
    pedido = envio(nota, destinacao="estoque", cadastrar_fornecedor="equipamentos")
    de_a = cenario.enviar(f"/empresas/{cenario.empresa_a}/notas", cenario.ana, pedido).json()
    # B importa a mesma chave e não descobre nada sobre A.
    previa = cenario.enviar(f"/empresas/{cenario.empresa_b}/notas/analise", cenario.bruno, envio(nota)).json()
    assert (previa["nota_existente"], previa["fornecedor"]) == (None, None)
    assert previa["nota"]["avisos"] == ["destinatario_diferente"]
    de_b = cenario.enviar(f"/empresas/{cenario.empresa_b}/notas", cenario.bruno, pedido).json()
    assert de_b["resultado"] == "importada"
    assert de_a["nota_id"] != de_b["nota_id"]

    for tabela in ("notas_fiscais", "notas_fiscais_itens", "notas_fiscais_tributos", "importacoes_fiscais"):
        for pessoa, empresa in ((cenario.ana, cenario.empresa_a), (cenario.bruno, cenario.empresa_b)):
            assert {linha["empresa_id"] for linha in cenario.ler(pessoa, tabela)} == {str(empresa)}
    assert cenario.ler(cenario.bruno, "notas_fiscais_arquivos", nota_id=f"eq.{de_a['nota_id']}") == []
    cruzado = cenario.enviar(f"/empresas/{cenario.empresa_a}/notas", cenario.bruno, pedido)
    assert (cruzado.status_code, cruzado.json()["erro"]["codigo"]) == (403, "empresa_sem_acesso")


def test_instalador_nao_importa_nem_ve(cenario: Cenario) -> None:
    corpo = envio(NotaFicticia(numero=4))
    resposta = cenario.enviar(f"/empresas/{cenario.empresa_a}/notas/analise", cenario.ivo, corpo)
    assert resposta.status_code == 403
    assert cenario.ler(cenario.ivo, "notas_fiscais") == []


def test_recusa_e_obra_de_outra_empresa(cenario: Cenario) -> None:
    notas = f"/empresas/{cenario.empresa_a}/notas"
    ruim = NotaFicticia(numero=5, trocar={"<cStat>100": "<cStat>302"})
    assert cenario.enviar(f"{notas}/analise", cenario.ana, envio(ruim)).status_code == 422
    (tentativa,) = cenario.ler(
        cenario.ana, "importacoes_fiscais", resultado="eq.recusada", motivo="eq.nota_nao_autorizada"
    )
    assert tentativa["nota_id"] is None

    # Fornecedor e nota são desfeitos juntos.
    pedido = envio(
        NotaFicticia(numero=6, emitente="11222333000181"), destinacao="obra",
        obra_id="99999999-0000-4000-8000-000000000001", cadastrar_fornecedor="outros",
    )  # fmt: skip
    resposta = cenario.enviar(notas, cenario.ana, pedido)
    assert (resposta.status_code, resposta.json()["erro"]["codigo"]) == (422, "registro_indisponivel")
    assert cenario.ler(cenario.ana, "fornecedores", documento="eq.11222333000181") == []
    assert len(cenario.ler(cenario.ana, "fornecedores", documento=f"eq.{FORNECEDOR}")) == 1


def test_rn31_o_banco_recusa_o_que_nao_esta_no_arquivo(cenario: Cenario) -> None:
    """Alguém com permissão chama a função direto, sem a API, com o XML certo e um valor trocado."""
    nota = NotaFicticia(numero=7)
    lida = ler_nfe(nota.xml())
    corpo: dict[str, Any] = {
        "p_empresa": str(cenario.empresa_a),
        "p_nota": lida.nota.model_dump(mode="json"),
        "p_itens": [item.model_dump(mode="json") for item in lida.itens],
        "p_tributos": [tributo.model_dump(mode="json") for tributo in lida.tributos],
        "p_xml": base64.b64encode(nota.xml()).decode(),
        "p_arquivo": "nota.xml",
        "p_destinacao": "estoque",
        "p_segmento": "outros",
    }
    cabecalhos = {"Authorization": f"Bearer {cenario.ana.token}"}

    def chamar(**troca: Any) -> httpx2.Response:
        return cenario.supabase.http.post("/rest/v1/rpc/importar_nota", json={**corpo, **troca}, headers=cabecalhos)

    for troca in (
        {"p_nota": {**corpo["p_nota"], "valor_total": 1}},
        {"p_itens": corpo["p_itens"][:1]},
        {"p_tributos": [{**linha, "valor": 1} for linha in corpo["p_tributos"]]},
    ):
        assert chamar(**troca).json()["hint"] == "dados_invalidos"
    assert chamar().json()["resultado"] == "importada"


@pytest.mark.parametrize(("numero", "codificacao"), [(8, "ISO-8859-1"), (9, "windows-1252")])
def test_outras_codificacoes(cenario: Cenario, numero: int, codificacao: str) -> None:
    xml = NotaFicticia(numero=numero).xml().decode().replace("UTF-8", codificacao, 1).encode("cp1252")
    pedido = {"arquivo": "nota.xml", "conteudo": base64.b64encode(xml).decode(), "destinacao": "estoque"}
    gravada = cenario.enviar(
        f"/empresas/{cenario.empresa_a}/notas", cenario.ana, {**pedido, "cadastrar_fornecedor": "outros"}
    )
    assert gravada.json().get("resultado") == "importada", gravada.text


def test_rn36_envios_simultaneos_criam_um_pedido(cenario: Cenario) -> None:
    cabecalhos = {"Authorization": f"Bearer {cenario.ana.token}", "Prefer": "return=representation"}
    (fornecedor,) = cenario.supabase.http.post(
        "/rest/v1/fornecedores",
        params={"select": "id"},
        json={"empresa_id": str(cenario.empresa_a), "nome": "Fornecedor do envio", "segmento": "outros"},
        headers=cabecalhos,
    ).json()
    corpo = {
        "p_empresa": str(cenario.empresa_a), "p_pedido": None, "p_versao": None,
        "p_ficha": {
            "fornecedor_id": fornecedor["id"], "destinacao": "estoque", "obra_id": None, "categoria": "materiais",
            "data_pedido": "2026-12-30", "envio": str(uuid4()),
        },
        "p_itens": [{"descricao": "Cabo", "unidade": "m", "quantidade": 1000, "valor_unitario": 100}],
    }  # fmt: skip

    def salvar(_: int) -> httpx2.Response:
        return cenario.supabase.http.post("/rest/v1/rpc/salvar_pedido", json=corpo, headers=cabecalhos)

    with ThreadPoolExecutor(8) as linhas:
        respostas = list(linhas.map(salvar, range(8)))
    assert [resposta.status_code for resposta in respostas] == [200] * 8, respostas[0].text
    assert len({resposta.json() for resposta in respostas}) == 1
    assert len(cenario.ler(cenario.ana, "pedidos_compra", fornecedor_id=f"eq.{fornecedor['id']}")) == 1

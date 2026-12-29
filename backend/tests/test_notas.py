"""Rotas de importação: quem pode, o que chega ao banco e como cada falha volta."""

import base64
import logging
from io import StringIO
from typing import Any
from uuid import UUID

import httpx2
import pytest
from fastapi.testclient import TestClient

from app.nucleo.logs import FormatoJson
from tests.conftest import ANA, EMPRESA_A, EMPRESA_B, SupabaseFalso
from tests.nfe_ficticia import EMPRESA, FORNECEDOR, NotaFicticia

NOTA = UUID("11111111-0000-4000-8000-000000000001")
FORNECEDOR_ID = UUID("22222222-0000-4000-8000-000000000001")
OBRA = UUID("33333333-0000-4000-8000-000000000001")


def envio(xml: bytes, **campos: Any) -> dict[str, Any]:
    return {"arquivo": "nota.xml", "conteudo": base64.b64encode(xml).decode(), **campos}


@pytest.fixture
def enviar(api: TestClient, supabase: SupabaseFalso) -> Any:
    def _enviar(corpo: dict[str, Any], caminho: str = "/analise", empresa: UUID = EMPRESA_A, **opcoes: Any) -> Any:
        token = opcoes.pop("token", supabase.token())
        cabecalhos = {"Authorization": f"Bearer {token}"} if token else {}
        return api.post(f"/api/v1/empresas/{empresa}/notas{caminho}", json=corpo, headers=cabecalhos)

    supabase.linhas["empresas"] = [{"documento": EMPRESA}]
    return _enviar


def codigo(resposta: httpx2.Response) -> tuple[int, str]:
    return resposta.status_code, resposta.json()["erro"]["codigo"]


# ---------------------------------------------------------------- Prévia


def test_previa_nao_grava(enviar: Any, supabase: SupabaseFalso) -> None:
    resposta = enviar(envio(NotaFicticia().xml()))
    assert resposta.status_code == 200
    corpo = resposta.json()
    assert (corpo["nota"]["valor_total"], corpo["nota"]["avisos"]) == (110200, [])
    # Texto, para a tela não perder casas em ponto flutuante.
    assert corpo["itens"][0]["valor_unitario"] == "333.3333333333"
    assert (corpo["fornecedor"], corpo["nota_existente"]) == (None, None)
    assert not any("/rpc/" in pedido.url.path for pedido in supabase.pedidos)


def test_previa_reconhece_fornecedor_e_nota_repetida(enviar: Any, supabase: SupabaseFalso) -> None:
    supabase.linhas["fornecedores"] = [{"id": str(FORNECEDOR_ID), "nome": "Fictícia", "ativo": False}]
    supabase.linhas["notas_fiscais"] = [{"id": str(NOTA)}]
    corpo = enviar(envio(NotaFicticia().xml())).json()
    assert corpo["fornecedor"]["id"] == str(FORNECEDOR_ID)
    assert corpo["nota"]["avisos"] == ["fornecedor_inativo"]
    assert corpo["nota_existente"] == str(NOTA)
    busca = next(p for p in supabase.pedidos if p.url.path.endswith("/fornecedores"))
    assert busca.url.params["documento"] == f"eq.{FORNECEDOR}"
    assert busca.url.params["empresa_id"] == f"eq.{EMPRESA_A}"
    assert supabase.chamadas("registrar_tentativa_de_importacao")[0]["p_nota"] == str(NOTA)


def test_destinatario(enviar: Any, supabase: SupabaseFalso) -> None:
    outro = NotaFicticia(destinatario="11222333000181").xml()
    assert enviar(envio(outro)).json()["nota"]["avisos"] == ["destinatario_diferente"]
    supabase.linhas["empresas"] = [{"documento": None}]
    assert enviar(envio(outro)).json()["nota"]["avisos"] == ["empresa_sem_cnpj"]


# ---------------------------------------------------------------- Acesso


def test_sem_token_outra_empresa_e_perfil_sem_permissao(enviar: Any, supabase: SupabaseFalso) -> None:
    corpo = envio(NotaFicticia().xml())
    confirmar = {**corpo, "destinacao": "estoque"}
    for caminho, dados in (("/analise", corpo), ("", confirmar)):
        assert codigo(enviar(dados, caminho, token=None)) == (401, "nao_autenticado")
        assert codigo(enviar(dados, caminho, empresa=EMPRESA_B)) == (403, "empresa_sem_acesso")
        for perfil in ("contador", "instalador", "almoxarife", "gestor_obras"):
            supabase.vinculos[ANA][0]["perfil"] = perfil
            assert codigo(enviar(dados, caminho)) == (403, "sem_permissao")
        supabase.vinculos[ANA][0]["perfil"] = "financeiro"
    assert not any("/rpc/" in pedido.url.path for pedido in supabase.pedidos)


# ---------------------------------------------------------------- Recusas


def test_recusa_fica_no_historico_sem_conteudo(enviar: Any, supabase: SupabaseFalso) -> None:
    corpo = envio(b"<html/>", arquivo="C:\\pasta\\nota\n1.xml")
    assert codigo(enviar(corpo)) == (422, "nao_e_nfe")
    assert supabase.chamadas("registrar_tentativa_de_importacao") == [
        {"p_empresa": str(EMPRESA_A), "p_arquivo": "nota1.xml", "p_motivo": "nao_e_nfe", "p_nota": None}
    ]


def test_nota_emitida_pela_propria_empresa(enviar: Any, supabase: SupabaseFalso) -> None:
    supabase.linhas["empresas"] = [{"documento": FORNECEDOR}]
    assert codigo(enviar(envio(NotaFicticia().xml()))) == (422, "nota_propria")


def test_base64_e_campos_estranhos(enviar: Any) -> None:
    assert codigo(enviar({"arquivo": "a.xml", "conteudo": "@@@"})) == (422, "xml_invalido")
    resposta = enviar(envio(b"segredo", valor_total=1))
    assert codigo(resposta) == (422, "entrada_invalida")
    assert "segredo" not in resposta.text


def test_limite_de_tamanho(enviar: Any, api: TestClient, supabase: SupabaseFalso) -> None:
    # Acima de 1 MB, mas dentro do limite do corpo: quem recusa é o leitor.
    assert codigo(enviar(envio(b"x" * 1_100_000))) == (413, "arquivo_grande")
    assert codigo(enviar(envio(b"x" * 2_000_000))) == (413, "arquivo_grande")

    def aos_poucos() -> Any:
        yield b'{"arquivo": "a", "conteudo": "'
        for _ in range(40):
            yield b"A" * 50_000

    # Sem Content-Length: a leitura para no limite.
    cabecalhos = {"Authorization": f"Bearer {supabase.token()}", "Content-Type": "application/json"}
    resposta = api.post(f"/api/v1/empresas/{EMPRESA_A}/notas/analise", content=aos_poucos(), headers=cabecalhos)
    assert codigo(resposta) == (413, "arquivo_grande")


# ---------------------------------------------------------------- Confirmação


def test_confirmar_grava_o_que_foi_lido_do_arquivo(enviar: Any, supabase: SupabaseFalso) -> None:
    supabase.resposta_da_funcao = httpx2.Response(200, json={"nota_id": str(NOTA), "resultado": "importada"})
    xml = NotaFicticia().xml()
    corpo = envio(xml, destinacao="obra", obra_id=str(OBRA), cadastrar_fornecedor="equipamentos")
    resposta = enviar(corpo, "")
    assert (resposta.status_code, resposta.json()) == (200, {"nota_id": str(NOTA), "resultado": "importada"})
    (chamada,) = supabase.chamadas("importar_nota")
    assert base64.b64decode(chamada["p_xml"]) == xml
    assert (chamada["p_empresa"], chamada["p_obra"], chamada["p_segmento"]) == (
        str(EMPRESA_A),
        str(OBRA),
        "equipamentos",
    )
    assert chamada["p_nota"]["valor_total"] == 110200
    assert chamada["p_itens"][1]["quantidade"] == "12.3456"


@pytest.mark.parametrize(
    ("corpo", "situacao", "esperado"),
    [
        ({"code": "P0001", "hint": "fornecedor_ausente", "message": "x"}, 400, (422, "fornecedor_ausente")),
        ({"code": "23503", "message": "Key (obra_id)"}, 409, (422, "registro_indisponivel")),
        ({"code": "23514", "message": "sigiloso"}, 400, (422, "dados_recusados")),
        ({"code": "42501"}, 403, (403, "sem_permissao")),
        ({"code": "PGRST202"}, 404, (502, "resposta_inesperada")),
        ([], 400, (502, "resposta_inesperada")),
    ],
)
def test_recusas_do_banco(
    enviar: Any, supabase: SupabaseFalso, corpo: object, situacao: int, esperado: tuple[int, str]
) -> None:
    supabase.resposta_da_funcao = httpx2.Response(situacao, json=corpo)
    resposta = enviar(envio(NotaFicticia().xml(), destinacao="estoque"), "")
    assert codigo(resposta) == esperado
    assert "sigiloso" not in resposta.text


def test_log_sem_conteudo_fiscal(enviar: Any, api: TestClient, supabase: SupabaseFalso) -> None:
    saida = StringIO()
    for destino in logging.getLogger().handlers:
        if isinstance(destino, logging.StreamHandler) and isinstance(destino.formatter, FormatoJson):
            destino.setStream(saida)
    enviar(envio(NotaFicticia().xml()))
    enviar(envio(NotaFicticia(trocar={"<vNF>1102.00": "<vNF>x9y"}).xml()))
    enviar(envio(b"<Distribuidora"))
    supabase.resposta_da_funcao = httpx2.Response(400, json={"code": "23514", "message": "Distribuidora 1102.00"})
    enviar(envio(NotaFicticia().xml(), destinacao="estoque"), "")
    registro = saida.getvalue()
    assert registro
    for proibido in ("Distribuidora", FORNECEDOR, "1102", "x9y", NotaFicticia().chave_calculada(), "nota.xml", "PD94"):
        assert proibido not in registro

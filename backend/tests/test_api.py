"""O que vale para toda a API: endereços, erros, CORS, logs e documentação."""

import json
import logging
from io import StringIO

import httpx2
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.nucleo.logs import FormatoJson
from tests.conftest import EMPRESA_A, SITE, Pedir, SupabaseFalso


def test_saude_nao_depende_do_supabase(pedir: Pedir, supabase: SupabaseFalso) -> None:
    supabase.falhar = httpx2.ConnectError("fora do ar")
    resposta = pedir("/saude")
    assert (resposta.status_code, resposta.json()["situacao"]) == (200, "funcionando")
    assert supabase.pedidos == []


def test_openapi_descreve_a_seguranca(pedir: Pedir) -> None:
    esquema = pedir("/openapi.json").json()
    assert set(esquema["paths"]) == {
        "/api/v1/saude",
        "/api/v1/eu",
        "/api/v1/empresas/{empresa_id}/acesso",
        "/api/v1/empresas/{empresa_id}/notas/analise",
        "/api/v1/empresas/{empresa_id}/notas",
    }
    assert esquema["paths"]["/api/v1/eu"]["get"]["security"] == [{"HTTPBearer": []}]
    assert "security" not in esquema["paths"]["/api/v1/saude"]["get"]
    assert pedir("/docs").status_code == 200


def test_cabecalhos_de_seguranca(pedir: Pedir) -> None:
    cabecalhos = pedir("/saude").headers
    assert cabecalhos["x-content-type-options"] == "nosniff"
    assert cabecalhos["cache-control"] == "no-store"
    assert len(cabecalhos["x-request-id"]) == 32


# ---------------------------------------------------------------- Erros


def codigo(resposta: httpx2.Response) -> tuple[int, str]:
    erro = resposta.json()["erro"]
    assert erro["mensagem"]
    assert erro["id_requisicao"] == resposta.headers["x-request-id"]
    return resposta.status_code, erro["codigo"]


def test_formato_unico_de_erro(pedir: Pedir, api: TestClient) -> None:
    assert codigo(pedir("/nada")) == (404, "nao_encontrado")
    assert codigo(api.post("/api/v1/saude")) == (405, "metodo_nao_permitido")


def test_entrada_invalida_nao_repete_o_valor(pedir: Pedir, supabase: SupabaseFalso) -> None:
    resposta = pedir("/empresas/12345678900/acesso", supabase.token())
    assert codigo(resposta) == (422, "entrada_invalida")
    assert resposta.json()["erro"]["campos"] == [{"campo": "path.empresa_id", "motivo": "uuid_parsing"}]
    assert "12345678900" not in resposta.text


@pytest.mark.parametrize(
    ("falha", "esperado"),
    [
        (httpx2.ConnectError("sem rede"), (503, "supabase_indisponivel")),
        (httpx2.ReadTimeout("demorou"), (503, "supabase_indisponivel")),
        (httpx2.Response(500), (503, "supabase_indisponivel")),
        (httpx2.Response(429), (503, "supabase_indisponivel")),
        (httpx2.Response(401, json={"code": "PGRST303"}), (401, "nao_autenticado")),
        (httpx2.Response(403, json={"code": "42501"}), (403, "sem_permissao")),
        (httpx2.Response(404), (502, "resposta_inesperada")),
        (httpx2.Response(302, headers={"location": "https://outro.test"}), (502, "resposta_inesperada")),
        (httpx2.Response(200, text="<html>"), (502, "resposta_inesperada")),
        (
            httpx2.Response(200, json=[{"empresa_id": "x", "perfil": "novo", "empresas": None}]),
            (502, "resposta_inesperada"),
        ),
    ],
    ids=str,
)
def test_falhas_do_supabase(
    pedir: Pedir, supabase: SupabaseFalso, falha: Exception | httpx2.Response, esperado: tuple[int, str]
) -> None:
    supabase.falhar = falha
    assert codigo(pedir("/eu", supabase.token())) == esperado


@pytest.fixture
def saida(api: TestClient) -> StringIO:
    """O que a API escreveu no log, já no formato final."""
    texto = StringIO()
    for destino in logging.getLogger().handlers:
        if isinstance(destino, logging.StreamHandler) and isinstance(destino.formatter, FormatoJson):
            destino.setStream(texto)
    return texto


@pytest.fixture
def quebrada(api: TestClient) -> TestClient:
    app = api.app
    assert isinstance(app, FastAPI)

    @app.get("/quebra/{item}")
    async def quebra(item: str) -> None:
        raise RuntimeError(f"dado sigiloso {item}")

    return api


def test_erro_nao_previsto_nao_vaza_e_passa_pelo_cors(quebrada: TestClient, saida: StringIO) -> None:
    resposta = quebrada.get("/quebra/pessoa", headers={"Origin": SITE})
    assert codigo(resposta) == (500, "erro_interno")
    assert "sigiloso" not in resposta.text
    assert resposta.headers["access-control-allow-origin"] == SITE

    registro = saida.getvalue()
    assert "sigiloso" not in registro
    linhas = [json.loads(linha) for linha in registro.splitlines()]
    falha = next(linha for linha in linhas if linha["nivel"] == "ERROR")
    assert falha["erro"] == "RuntimeError"
    assert falha["id_requisicao"] == resposta.headers["x-request-id"]
    assert any("quebra" in quadro for quadro in falha["pilha"])


# ---------------------------------------------------------------- Logs


def test_log_nao_guarda_token_parametros_nem_identificadores(
    pedir: Pedir, supabase: SupabaseFalso, saida: StringIO
) -> None:
    token = supabase.token()
    pedir(f"/empresas/{EMPRESA_A}/acesso?cpf=12345678900", token)
    registro = saida.getvalue()
    pedido = json.loads(registro.splitlines()[-1])
    assert (pedido["metodo"], pedido["rota"], pedido["status"]) == ("GET", "/empresas/{empresa_id}/acesso", 200)
    for proibido in (token, "12345678900", str(EMPRESA_A), "pessoa@exemplo.test", "sb_publishable"):
        assert proibido not in registro


# ---------------------------------------------------------------- CORS


def consultar_cors(
    api: TestClient, origem: str, metodo: str = "GET", cabecalho: str = "authorization"
) -> httpx2.Response:
    return api.options(
        "/api/v1/eu",
        headers={
            "Origin": origem, "Access-Control-Request-Method": metodo, "Access-Control-Request-Headers": cabecalho,
        },
    )  # fmt: skip


def test_cors_so_para_o_site_configurado(api: TestClient) -> None:
    permitida = consultar_cors(api, SITE)
    assert permitida.status_code == 200
    assert permitida.headers["access-control-allow-origin"] == SITE
    assert "access-control-allow-credentials" not in permitida.headers

    for outra in ("https://outro.test", "https://site.exemplo.test.outro.test", "http://site.exemplo.test", "null"):
        assert "access-control-allow-origin" not in consultar_cors(api, outra).headers
        assert "access-control-allow-origin" not in api.get("/api/v1/saude", headers={"Origin": outra}).headers


def test_cors_aceita_envio_em_json(api: TestClient) -> None:
    assert consultar_cors(api, SITE, metodo="POST", cabecalho="authorization, content-type").status_code == 200


def test_cors_recusa_metodo_e_cabecalho_fora_da_lista(api: TestClient) -> None:
    assert consultar_cors(api, SITE, metodo="DELETE").status_code == 400
    assert consultar_cors(api, SITE, cabecalho="x-qualquer").status_code == 400

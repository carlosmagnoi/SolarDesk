import time

import httpx2
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from tests.conftest import ANA, BRUNO, EMPRESA_A, Pedir, SupabaseFalso


def test_sessao_valida_identifica_a_pessoa(pedir: Pedir, supabase: SupabaseFalso) -> None:
    resposta = pedir("/eu", supabase.token())
    assert resposta.status_code == 200
    assert resposta.json() == {
        "usuario_id": str(ANA),
        "empresas": [{"empresa_id": str(EMPRESA_A), "empresa_nome": "Empresa A", "perfil": "financeiro"}],
    }


def test_consulta_o_banco_com_o_token_da_pessoa(pedir: Pedir, supabase: SupabaseFalso) -> None:
    token = supabase.token()
    pedir("/eu", token)
    assert supabase.pedidos[-1].headers["authorization"] == f"Bearer {token}"


def recusado(resposta: httpx2.Response) -> bool:
    return (
        resposta.status_code == 401
        and resposta.headers["www-authenticate"] == "Bearer"
        and resposta.json()["erro"]["codigo"] == "nao_autenticado"
    )


def test_sem_token(pedir: Pedir, api: TestClient) -> None:
    assert recusado(pedir("/eu"))
    assert recusado(api.get("/api/v1/eu", headers={"Authorization": "Basic YTpi"}))


@pytest.mark.parametrize(
    "mudar",
    [
        {"exp": int(time.time()) - 60},
        {"nbf": int(time.time()) + 600},
        {"iss": "https://outro.supabase.co/auth/v1"},
        {"aud": "outro"},
        {"role": "anon"},
        {"role": "service_role"},
        {"sub": "nao-e-uuid"},
        {"sem": "exp"},
        {"sem": "sub"},
        {"sem": "role"},
        {"kid": "desconhecida"},
        {"chave": ec.generate_private_key(ec.SECP256R1())},
    ],
    ids=str,
)
def test_token_recusado_nao_chega_ao_banco(pedir: Pedir, supabase: SupabaseFalso, mudar: dict[str, object]) -> None:
    assert recusado(pedir("/eu", supabase.token(**mudar)))  # type: ignore[arg-type]
    assert not [pedido for pedido in supabase.pedidos if pedido.url.path.startswith("/rest")]


@pytest.mark.parametrize("token", ["texto", "a.b.c", "x" * 9000])
def test_token_malformado(pedir: Pedir, token: str) -> None:
    assert recusado(pedir("/eu", token))


def test_token_sem_assinatura(pedir: Pedir, supabase: SupabaseFalso) -> None:
    declaracoes = jwt.decode(supabase.token(), options={"verify_signature": False})
    assert recusado(pedir("/eu", jwt.encode(declaracoes, "", algorithm="none")))


def test_algoritmo_vem_da_chave_publicada_e_nao_do_token(pedir: Pedir, supabase: SupabaseFalso) -> None:
    """Confusão de algoritmos: um HS256 com o kid da chave pública não é conferido com ela."""
    falso = supabase.token(algoritmo="HS256", chave="chave-publica-usada-como-segredo-falso")
    assert recusado(pedir("/eu", falso))


def test_assinatura_legada_e_conferida_pelo_supabase(pedir: Pedir, supabase: SupabaseFalso) -> None:
    assert pedir("/eu", supabase.token(algoritmo="HS256")).status_code == 200
    assert "/auth/v1/user" in [pedido.url.path for pedido in supabase.pedidos]


def test_assinatura_legada_vencida_nem_consulta_o_supabase(pedir: Pedir, supabase: SupabaseFalso) -> None:
    assert recusado(pedir("/eu", supabase.token(algoritmo="HS256", exp=int(time.time()) - 60)))
    assert supabase.pedidos == []


def test_chaves_ficam_guardadas_e_token_inventado_nao_vira_rajada(pedir: Pedir, supabase: SupabaseFalso) -> None:
    for _ in range(3):
        pedir("/eu", supabase.token())
        pedir("/eu", supabase.token(kid="inventada"))
    assert supabase.buscas_de_chaves() == 1


def test_troca_da_chave_de_assinatura(monkeypatch: pytest.MonkeyPatch, pedir: Pedir, supabase: SupabaseFalso) -> None:
    antigo = supabase.token()
    assert pedir("/eu", antigo).status_code == 200
    supabase.chave, supabase.kid = ec.generate_private_key(ec.SECP256R1()), "chave-2"
    monkeypatch.setattr("app.repositorios.supabase.autenticador.INTERVALO_MINIMO_S", 0)
    assert pedir("/eu", supabase.token()).status_code == 200
    # A chave revogada saiu da lista publicada.
    assert recusado(pedir("/eu", antigo))


def test_metadados_da_pessoa_nao_dao_acesso(pedir: Pedir, supabase: SupabaseFalso) -> None:
    supabase.vinculos[BRUNO] = []
    token = supabase.token(BRUNO, user_metadata={"empresa_id": str(EMPRESA_A), "perfil": "proprietario"})
    assert pedir("/eu", token).json()["empresas"] == []
    assert pedir(f"/empresas/{EMPRESA_A}/acesso", token).status_code == 403

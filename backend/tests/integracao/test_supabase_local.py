"""Login, RLS e isolamento com os serviços do Supabase de verdade, em contêineres.

`uv run pytest -m integracao` (exige Docker).
"""

import json
import time

import jwt
import pytest

from app.validacoes.permissoes import PERMISSOES
from tests.integracao.conftest import Cenario
from tests.integracao.supabase_local import ENDERECO

pytestmark = pytest.mark.integracao


def test_sessao_real_e_assinada_com_chave_assimetrica(cenario: Cenario) -> None:
    assert jwt.get_unverified_header(cenario.ana.token)["alg"] == "ES256"
    conta = cenario.pedir("/eu", cenario.ana.token)
    assert conta.status_code == 200
    assert conta.json() == {
        "usuario_id": str(cenario.ana.id),
        "empresas": [{"empresa_id": str(cenario.empresa_a), "empresa_nome": "Empresa A", "perfil": "proprietario"}],
    }


def test_nenhuma_empresa_alcanca_a_outra(cenario: Cenario) -> None:
    assert cenario.acesso(cenario.empresa_a, cenario.ana.token) == 200
    assert cenario.acesso(cenario.empresa_b, cenario.bruno.token) == 200
    assert cenario.acesso(cenario.empresa_b, cenario.ana.token) == 403
    assert cenario.acesso(cenario.empresa_a, cenario.bruno.token) == 403
    assert cenario.acesso(cenario.empresa_b, cenario.ivo.token) == 403


def test_perfil_vem_do_vinculo(cenario: Cenario) -> None:
    corpo = cenario.pedir(f"/empresas/{cenario.empresa_a}/acesso", cenario.ivo.token).json()
    assert corpo["perfil"] == "instalador"
    assert corpo["permissoes"] == {"empresas": ["ler"], "materiais": ["ler"], "obras": ["ler"]}


def test_token_adulterado(cenario: Cenario) -> None:
    cabecalho, _, assinatura = cenario.ana.token.split(".")
    conteudo = cenario.bruno.token.split(".")[1]
    assert cenario.pedir("/eu", f"{cabecalho}.{conteudo}.{assinatura}").status_code == 401


def test_assinatura_legada_e_conferida_pelo_auth(cenario: Cenario) -> None:
    agora = int(time.time())
    declaracoes = {
        "iss": f"{ENDERECO}/auth/v1", "sub": str(cenario.ana.id), "aud": "authenticated", "role": "authenticated",
        "iat": agora, "exp": agora + 600,
    }  # fmt: skip
    legado = jwt.encode(declaracoes, cenario.supabase.segredo, algorithm="HS256")
    falso = jwt.encode(declaracoes, "outro-segredo-que-nao-e-o-do-projeto", algorithm="HS256")
    assert cenario.pedir("/eu", legado).status_code == 200
    assert cenario.pedir("/eu", falso).status_code == 401


def test_revogar_o_vinculo_e_suspender_a_empresa_valem_na_hora(cenario: Cenario) -> None:
    sql, empresa = cenario.supabase.sql, cenario.empresa_a
    condicao = f"where empresa_id = '{empresa}' and usuario_id = '{cenario.ivo.id}'"
    try:
        sql(f"update public.membros_empresa set ativo = false {condicao}")
        assert cenario.acesso(empresa, cenario.ivo.token) == 403
        sql(f"update public.membros_empresa set ativo = true {condicao}")
        assert cenario.acesso(empresa, cenario.ivo.token) == 200
        sql(f"update public.empresas set ativa = false where id = '{empresa}'")
        assert cenario.acesso(empresa, cenario.ana.token) == 403
    finally:
        sql(f"update public.membros_empresa set ativo = true {condicao}")
        sql(f"update public.empresas set ativa = true where id = '{empresa}'")


def test_matriz_igual_a_do_banco_em_execucao(cenario: Cenario) -> None:
    linhas = json.loads(
        cenario.supabase.sql("select json_agg(json_build_array(recurso, acao, perfil)) from privado.permissoes")
    )
    daqui = {(r, a, str(p)) for r, acoes in PERMISSOES.items() for a, perfis in acoes.items() for p in perfis}
    assert daqui == {tuple(linha) for linha in linhas}

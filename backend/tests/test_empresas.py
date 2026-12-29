"""Isolamento e permissões conferidos no servidor. O RLS de verdade é exercitado em tests/integracao."""

import re
from pathlib import Path
from typing import Annotated
from uuid import UUID, uuid4

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.modelos.acesso import Perfil, Vinculo
from app.rotas.dependencias import exigir_permissao
from app.validacoes.permissoes import PERMISSOES
from tests.conftest import ANA, BRUNO, EMPRESA_A, EMPRESA_B, Pedir, SupabaseFalso


def test_acesso_traz_o_perfil_e_as_permissoes(pedir: Pedir, supabase: SupabaseFalso) -> None:
    corpo = pedir(f"/empresas/{EMPRESA_A}/acesso", supabase.token()).json()
    assert corpo["perfil"] == "financeiro"
    assert corpo["permissoes"]["clientes"] == ["ler", "criar", "atualizar"]
    assert corpo["permissoes"]["obras"] == ["ler"]
    assert "membros" not in corpo["permissoes"]


def test_empresa_alheia_e_inexistente_tem_a_mesma_resposta(pedir: Pedir, supabase: SupabaseFalso) -> None:
    respostas = [pedir(f"/empresas/{empresa}/acesso", supabase.token()) for empresa in (EMPRESA_B, uuid4())]
    assert [resposta.status_code for resposta in respostas] == [403, 403]
    alheia, inexistente = ({**resposta.json()["erro"], "id_requisicao": ""} for resposta in respostas)
    assert alheia == inexistente
    assert alheia["codigo"] == "empresa_sem_acesso"


def test_banco_que_ignorasse_o_filtro_nao_abriria_outra_empresa(pedir: Pedir, supabase: SupabaseFalso) -> None:
    """Segunda barreira: a empresa devolvida é comparada com a pedida."""
    linha: dict[str, object] = {
        "empresa_id": str(EMPRESA_A),
        "perfil": "proprietario",
        "empresas": {"nome": "Empresa A"},
    }
    supabase.vinculos[ANA] = [linha]
    supabase.ignorar_filtro = True
    assert pedir(f"/empresas/{EMPRESA_B}/acesso", supabase.token()).status_code == 403


def test_empresa_suspensa_some(pedir: Pedir, supabase: SupabaseFalso) -> None:
    supabase.vinculos[ANA][0]["empresas"] = None
    assert pedir("/eu", supabase.token()).json()["empresas"] == []
    assert pedir(f"/empresas/{EMPRESA_A}/acesso", supabase.token()).status_code == 403


def test_vinculo_revogado_vale_no_pedido_seguinte(pedir: Pedir, supabase: SupabaseFalso) -> None:
    token = supabase.token()
    assert pedir(f"/empresas/{EMPRESA_A}/acesso", token).status_code == 200
    supabase.vinculos[ANA] = []
    assert pedir(f"/empresas/{EMPRESA_A}/acesso", token).status_code == 403


def test_rota_protegida_por_permissao(api: TestClient, supabase: SupabaseFalso) -> None:
    app = api.app
    assert isinstance(app, FastAPI)

    @app.get("/teste/{empresa_id}/clientes")
    async def ler(vinculo: Annotated[Vinculo, Depends(exigir_permissao("clientes", "ler"))]) -> str:
        return vinculo.perfil

    @app.get("/teste/{empresa_id}/membros")
    async def membros(vinculo: Annotated[Vinculo, Depends(exigir_permissao("membros", "criar"))]) -> str:
        return vinculo.perfil

    def codigo(caminho: str, pessoa: UUID) -> int:
        cabecalhos = {"Authorization": f"Bearer {supabase.token(pessoa)}"}
        return api.get(f"/teste/{caminho}", headers=cabecalhos).status_code

    assert codigo(f"{EMPRESA_A}/clientes", ANA) == 200
    assert codigo(f"{EMPRESA_A}/membros", ANA) == 403
    assert codigo(f"{EMPRESA_B}/membros", BRUNO) == 200
    # Proprietário em B não é nada em A.
    assert codigo(f"{EMPRESA_A}/membros", BRUNO) == 403
    assert api.get(f"/teste/{EMPRESA_A}/clientes").status_code == 401


def matriz_das_migrations() -> dict[tuple[str, str], set[str]]:
    matriz: dict[tuple[str, str], set[str]] = {}
    for arquivo in sorted((Path(__file__).parents[2] / "supabase/migrations").glob("*.sql")):
        for bloco in re.findall(r"insert into privado\.permissoes.*?;", arquivo.read_text("utf-8"), re.S):
            for recurso, acao, perfis in re.findall(r"\('(\w+)',\s*'(\w+)',\s*array\[([^\]]*)\]", bloco):
                matriz.setdefault((recurso, acao), set()).update(re.findall(r"\w+", perfis))
            # A da auditoria traz um perfil por linha.
            for perfil, recurso, acao in re.findall(r"\('(\w+)',\s*'(\w+)',\s*'(\w+)'\)", bloco):
                matriz.setdefault((recurso, acao), set()).add(perfil)
    return matriz


def test_matriz_igual_a_do_banco() -> None:
    daqui = {(r, a): set(map(str, perfis)) for r, acoes in PERMISSOES.items() for a, perfis in acoes.items()}
    assert daqui == matriz_das_migrations()


@pytest.mark.parametrize("perfil", Perfil)
def test_so_a_direcao_administra_membros(perfil: Perfil) -> None:
    assert (perfil in PERMISSOES["membros"]["criar"]) == (perfil in (Perfil.PROPRIETARIO, Perfil.ADMINISTRADOR))

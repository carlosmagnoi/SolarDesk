"""O mesmo Supabase em contêineres para todos os testes de integração."""

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import httpx2
import pytest
from fastapi.testclient import TestClient

from app.configuracao import Configuracao
from app.principal import criar_app
from tests.integracao.supabase_local import CHAVE, ENDERECO, Pessoa, SupabaseLocal


@dataclass
class Cenario:
    supabase: SupabaseLocal
    api: TestClient
    ana: Pessoa
    bruno: Pessoa
    ivo: Pessoa
    """Instalador em A."""
    empresa_a: UUID
    empresa_b: UUID

    def pedir(self, caminho: str, token: str) -> httpx2.Response:
        return self.api.get(f"/api/v1{caminho}", headers={"Authorization": f"Bearer {token}"})

    def enviar(self, caminho: str, pessoa: Pessoa, corpo: dict[str, Any]) -> httpx2.Response:
        return self.api.post(f"/api/v1{caminho}", headers={"Authorization": f"Bearer {pessoa.token}"}, json=corpo)

    def ler(self, pessoa: Pessoa, tabela: str, **parametros: str) -> list[dict[str, Any]]:
        """Direto na Data API, como o frontend faz."""
        resposta = self.supabase.http.get(
            f"/rest/v1/{tabela}", params=parametros, headers={"Authorization": f"Bearer {pessoa.token}"}
        )
        linhas: list[dict[str, Any]] = resposta.raise_for_status().json()
        return linhas

    def acesso(self, empresa: UUID, token: str) -> int:
        return self.pedir(f"/empresas/{empresa}/acesso", token).status_code


@pytest.fixture(scope="session")
def cenario() -> Iterator[Cenario]:
    supabase = SupabaseLocal()
    try:
        supabase.iniciar()
        ana, bruno, ivo = (supabase.cadastrar(nome) for nome in ("ana", "bruno", "ivo"))
        # CNPJ de exemplo da documentação da Receita e outro fictício.
        empresa_a = supabase.criar_empresa(ana, "Empresa A", "12ABC34501DE35")
        empresa_b = supabase.criar_empresa(bruno, "Empresa B", "11222333000181")
        supabase.convidar(ana, empresa_a, ivo, "instalador")
        conf = Configuracao(
            _env_file=None, supabase_url=ENDERECO, supabase_publishable_key=CHAVE, ambiente="desenvolvimento"
        )
        with TestClient(criar_app(conf)) as api:
            yield Cenario(supabase, api, ana, bruno, ivo, empresa_a, empresa_b)
    finally:
        supabase.encerrar()

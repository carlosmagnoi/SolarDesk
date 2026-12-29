"""Monta a aplicação. Em execução: `uvicorn app.principal:criar_app --factory`."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx2
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from app.configuracao import Configuracao
from app.nucleo.erros import registrar_erros
from app.nucleo.logs import configurar_logs
from app.nucleo.middleware import CABECALHO_ID, LimiteDeCorpo, Requisicoes
from app.repositorios.supabase.autenticador import AutenticadorSupabase
from app.repositorios.supabase.cliente import ClienteSupabase, criar_cliente_http
from app.repositorios.supabase.notas import NotasSupabase
from app.repositorios.supabase.vinculos import VinculosSupabase
from app.rotas import v1
from app.servicos.acesso import ServicoAcesso
from app.servicos.notas import ServicoNotas
from app.versao import VERSAO


def criar_app(configuracao: Configuracao | None = None, transporte: httpx2.AsyncBaseTransport | None = None) -> FastAPI:
    """`transporte` troca a rede nos testes."""
    # Sem argumento, os campos vêm do ambiente; faltando algum, a API não inicia.
    conf = configuracao or Configuracao()
    configurar_logs(conf.nivel_log)

    http = criar_cliente_http(conf, transporte)
    supabase = ClienteSupabase(http)

    @asynccontextmanager
    async def ciclo_de_vida(_: FastAPI) -> AsyncIterator[None]:
        yield
        await http.aclose()

    app = FastAPI(
        title="SolarDesk API",
        version=VERSAO,
        description="Serviços do SolarDesk em Python. Cada pedido vale com a sessão e as permissões de quem o faz.",
        docs_url=f"{v1.PREFIXO}/docs",
        redoc_url=None,
        openapi_url=f"{v1.PREFIXO}/openapi.json",
        lifespan=ciclo_de_vida,
    )
    app.state.autenticador = AutenticadorSupabase(supabase, conf.emissor)
    app.state.servico_acesso = ServicoAcesso(VinculosSupabase(supabase))
    app.state.servico_notas = ServicoNotas(NotasSupabase(supabase))

    registrar_erros(app)
    app.include_router(v1.roteador)

    # O último acrescentado fica por fora: o CORS vale também para as respostas de erro.
    app.add_middleware(LimiteDeCorpo)
    app.add_middleware(Requisicoes)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(conf.origens_permitidas),
        # A sessão vai no cabeçalho Authorization. Cookies não são usados nem aceitos.
        allow_credentials=False,
        # Só o que já existe. Acrescente aqui o método da primeira rota que gravar dados.
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=[CABECALHO_ID],
        max_age=600,
    )
    return app

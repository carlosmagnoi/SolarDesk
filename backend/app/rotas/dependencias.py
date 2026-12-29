"""O que as rotas declaram para receber a pessoa, a empresa e a permissão já conferidas."""

from collections.abc import Awaitable, Callable
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.modelos.acesso import Vinculo
from app.nucleo.erros import NaoAutenticado
from app.repositorios.contratos import Autenticador
from app.servicos.acesso import ServicoAcesso
from app.servicos.notas import ServicoNotas
from app.validacoes.permissoes import Acao, Recurso
from app.validacoes.token import Identidade

_portador = HTTPBearer(auto_error=False, description="Token de acesso da sessão do Supabase Auth.")


def obter_autenticador(request: Request) -> Autenticador:
    autenticador: Autenticador = request.app.state.autenticador
    return autenticador


def obter_servico_acesso(request: Request) -> ServicoAcesso:
    servico: ServicoAcesso = request.app.state.servico_acesso
    return servico


def obter_servico_notas(request: Request) -> ServicoNotas:
    servico: ServicoNotas = request.app.state.servico_notas
    return servico


AcessoDep = Annotated[ServicoAcesso, Depends(obter_servico_acesso)]
NotasDep = Annotated[ServicoNotas, Depends(obter_servico_notas)]


async def pessoa_autenticada(
    autenticador: Annotated[Autenticador, Depends(obter_autenticador)],
    credencial: Annotated[HTTPAuthorizationCredentials | None, Security(_portador)],
) -> Identidade:
    if credencial is None:
        raise NaoAutenticado()
    return await autenticador.identificar(credencial.credentials)


Pessoa = Annotated[Identidade, Depends(pessoa_autenticada)]


async def _vinculo_da_empresa(empresa_id: UUID, pessoa: Pessoa, acesso: AcessoDep) -> Vinculo:
    return await acesso.vinculo(pessoa, empresa_id)


VinculoDaEmpresa = Annotated[Vinculo, Depends(_vinculo_da_empresa)]
"""Para rotas em /empresas/{empresa_id}: só segue quem tem vínculo ativo com ela."""


def exigir_permissao(recurso: Recurso, acao: Acao) -> Callable[..., Awaitable[Vinculo]]:
    """Toda rota de módulo usa: `Annotated[Vinculo, Depends(exigir_permissao("obras", "criar"))]`."""

    async def conferir(empresa_id: UUID, pessoa: Pessoa, acesso: AcessoDep) -> Vinculo:
        return await acesso.exigir(pessoa, empresa_id, recurso, acao)

    return conferir

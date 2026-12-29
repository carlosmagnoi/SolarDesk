from typing import Any

from fastapi import APIRouter

from app.modelos.acesso import AcessoEmpresa, MinhaConta
from app.modelos.erros import RespostaDeErro
from app.rotas.dependencias import AcessoDep, Pessoa, VinculoDaEmpresa

_ERROS: dict[int | str, dict[str, Any]] = {
    401: {"model": RespostaDeErro, "description": "Sem sessão válida"},
    502: {"model": RespostaDeErro, "description": "Resposta inesperada do Supabase"},
    503: {"model": RespostaDeErro, "description": "Supabase fora do ar"},
}

roteador = APIRouter(tags=["Acesso"], responses=_ERROS)


@roteador.get("/eu", summary="Pessoa autenticada e as empresas dela")
async def eu(pessoa: Pessoa, acesso: AcessoDep) -> MinhaConta:
    return await acesso.minha_conta(pessoa)


@roteador.get(
    "/empresas/{empresa_id}/acesso",
    summary="Perfil e permissões na empresa",
    responses={
        403: {"model": RespostaDeErro, "description": "Sem acesso à empresa, exista ela ou não"},
        422: {"model": RespostaDeErro, "description": "Identificador inválido"},
    },
)
async def acesso_a_empresa(vinculo: VinculoDaEmpresa, acesso: AcessoDep) -> AcessoEmpresa:
    return acesso.detalhar(vinculo)

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends

from app.modelos.acesso import Vinculo
from app.modelos.erros import RespostaDeErro
from app.modelos.notas import ArquivoEnviado, ConfirmacaoDaNota, PreviaDaNota, ResultadoDaImportacao
from app.rotas.dependencias import NotasDep, Pessoa, exigir_permissao

_ERROS: dict[int | str, dict[str, Any]] = {
    401: {"model": RespostaDeErro, "description": "Sem sessão válida"},
    403: {"model": RespostaDeErro, "description": "Sem acesso à empresa ou perfil sem permissão"},
    413: {"model": RespostaDeErro, "description": "Arquivo acima de 1 MB"},
    422: {"model": RespostaDeErro, "description": "Arquivo recusado; o código diz o motivo"},
    502: {"model": RespostaDeErro, "description": "Resposta inesperada do Supabase"},
    503: {"model": RespostaDeErro, "description": "Supabase fora do ar"},
}

roteador = APIRouter(prefix="/empresas/{empresa_id}/notas", tags=["Notas fiscais"], responses=_ERROS)

PodeImportar = Annotated[Vinculo, Depends(exigir_permissao("notas_fiscais", "criar"))]


@roteador.post("/analise", summary="Lê o XML de uma NF-e e devolve a prévia, sem gravar a nota")
async def analisar(
    empresa_id: UUID, _: PodeImportar, pessoa: Pessoa, notas: NotasDep, envio: ArquivoEnviado
) -> PreviaDaNota:
    return await notas.analisar(pessoa, empresa_id, envio)


@roteador.post("", summary="Grava a nota depois da conferência")
async def confirmar(
    empresa_id: UUID, _: PodeImportar, pessoa: Pessoa, notas: NotasDep, envio: ConfirmacaoDaNota
) -> ResultadoDaImportacao:
    """Repetir o pedido é seguro: a nota já gravada volta com `resultado: repetida`."""
    return await notas.confirmar(pessoa, empresa_id, envio)

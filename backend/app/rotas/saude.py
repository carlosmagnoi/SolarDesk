from fastapi import APIRouter

from app.modelos.saude import Saude
from app.versao import VERSAO

roteador = APIRouter(tags=["Funcionamento"])


@roteador.get("/saude", summary="Verifica se a API está no ar")
async def saude() -> Saude:
    """Não exige login e não consulta o Supabase: a hospedagem o chama para saber se o processo responde."""
    return Saude(situacao="funcionando", versao=VERSAO)

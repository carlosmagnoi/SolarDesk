"""O que os serviços precisam das fontes de dados. Eles não sabem que existe um Supabase."""

from typing import Protocol
from uuid import UUID

from app.modelos.acesso import Vinculo
from app.validacoes.token import Identidade


class Autenticador(Protocol):
    async def identificar(self, token: str) -> Identidade:
        """Lança `NaoAutenticado` se o token não for de uma sessão válida deste projeto."""
        ...


class RepositorioDeVinculos(Protocol):
    async def ativos(self, pessoa: Identidade, empresa_id: UUID | None = None) -> list[Vinculo]:
        """Vínculos ativos da própria pessoa com empresas ativas."""
        ...

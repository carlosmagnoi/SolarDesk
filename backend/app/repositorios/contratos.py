"""O que os serviços precisam das fontes de dados. Eles não sabem que existe um Supabase."""

from typing import Protocol
from uuid import UUID

from app.modelos.acesso import Vinculo
from app.modelos.notas import Destinacao, FornecedorEncontrado, NotaLida, ResultadoDaImportacao, Segmento
from app.validacoes.token import Identidade


class Autenticador(Protocol):
    async def identificar(self, token: str) -> Identidade:
        """Lança `NaoAutenticado` se o token não for de uma sessão válida deste projeto."""
        ...


class RepositorioDeVinculos(Protocol):
    async def ativos(self, pessoa: Identidade, empresa_id: UUID | None = None) -> list[Vinculo]:
        """Vínculos ativos da própria pessoa com empresas ativas."""
        ...


class RepositorioDeNotas(Protocol):
    async def documento_da_empresa(self, pessoa: Identidade, empresa_id: UUID) -> str | None: ...

    async def fornecedor(self, pessoa: Identidade, empresa_id: UUID, documento: str) -> FornecedorEncontrado | None: ...

    async def id_da_chave(self, pessoa: Identidade, empresa_id: UUID, chave: str) -> UUID | None: ...

    async def importar(
        self,
        pessoa: Identidade,
        empresa_id: UUID,
        lida: NotaLida,
        conteudo: bytes,
        arquivo: str,
        *,
        destinacao: Destinacao,
        obra_id: UUID | None,
        segmento: Segmento | None,
    ) -> ResultadoDaImportacao:
        """Grava nota, itens, tributos, arquivo, fornecedor novo e histórico: ou tudo, ou nada."""
        ...

    async def registrar_tentativa(
        self, pessoa: Identidade, empresa_id: UUID, arquivo: str, motivo: str | None, nota_id: UUID | None
    ) -> None: ...

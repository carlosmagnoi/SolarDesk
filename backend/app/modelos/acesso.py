from enum import StrEnum
from uuid import UUID

from app.modelos.base import Modelo


class Perfil(StrEnum):
    """Os oito perfis da RN-19."""

    PROPRIETARIO = "proprietario"
    ADMINISTRADOR = "administrador"
    FINANCEIRO = "financeiro"
    COMERCIAL = "comercial"
    GESTOR_OBRAS = "gestor_obras"
    ALMOXARIFE = "almoxarife"
    INSTALADOR = "instalador"
    CONTADOR = "contador"


class Vinculo(Modelo):
    """Empresa que a pessoa pode abrir, com o perfil dela."""

    empresa_id: UUID
    empresa_nome: str
    perfil: Perfil


class MinhaConta(Modelo):
    usuario_id: UUID
    empresas: list[Vinculo]


class AcessoEmpresa(Vinculo):
    permissoes: dict[str, list[str]]
    """Recurso e as ações permitidas. Orienta a interface; o servidor confere de novo a cada operação."""

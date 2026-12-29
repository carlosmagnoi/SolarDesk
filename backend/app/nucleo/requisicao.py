"""Identificação de cada pedido, para ligar a resposta recebida à linha do log."""

from contextvars import ContextVar

_id: ContextVar[str] = ContextVar("id_da_requisicao", default="")


def id_da_requisicao() -> str:
    return _id.get()


def definir_id(valor: str) -> None:
    _id.set(valor)

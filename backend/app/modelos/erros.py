from typing import Literal

from app.modelos.base import Modelo

type CodigoErro = Literal[
    "nao_autenticado",
    "sem_permissao",
    "empresa_sem_acesso",
    "entrada_invalida",
    "nao_encontrado",
    "metodo_nao_permitido",
    "pedido_recusado",
    "supabase_indisponivel",
    "resposta_inesperada",
    "erro_interno",
]


class CampoInvalido(Modelo):
    campo: str
    motivo: str


class DetalheDoErro(Modelo):
    codigo: CodigoErro
    mensagem: str
    campos: list[CampoInvalido]
    id_requisicao: str


class RespostaDeErro(Modelo):
    erro: DetalheDoErro

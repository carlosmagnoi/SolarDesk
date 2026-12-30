"""Matriz de permissões (RN-19), igual à do banco em `privado.permissoes`.

O servidor recusa cedo e com uma mensagem clara; quem protege os dados continua sendo o RLS. Um teste
compara esta matriz com a das migrations: mudar uma sem a outra quebra a verificação.
"""

from typing import Literal

from app.modelos.acesso import Perfil

type Acao = Literal["ler", "criar", "atualizar", "excluir"]
type Recurso = Literal[
    "empresas",
    "membros",
    "membros_direcao",
    "clientes",
    "fornecedores",
    "materiais",
    "funcionarios",
    "categorias_custo",
    "obras",
    "obras_equipe",
    "obras_valores",
    "interacoes_cliente",
    "remuneracoes",
    "materiais_fornecedores",
    "notas_fiscais",
    "pedidos_compra",
    "pedidos_aprovacao",
    "auditoria",
]

_P = Perfil
_TODOS = frozenset(Perfil)
_PROPRIETARIO = frozenset({_P.PROPRIETARIO})
_DIRECAO = _PROPRIETARIO | {_P.ADMINISTRADOR}
_FINANCEIRO = _DIRECAO | {_P.FINANCEIRO}
_COMERCIAL = _FINANCEIRO | {_P.COMERCIAL}
_ALMOXARIFE = _DIRECAO | {_P.ALMOXARIFE}
_OBRAS = _DIRECAO | {_P.GESTOR_OBRAS}
_COMPRAS = _FINANCEIRO | {_P.GESTOR_OBRAS, _P.ALMOXARIFE}
_CONSULTA = _FINANCEIRO | {_P.GESTOR_OBRAS, _P.CONTADOR}
_NINGUEM: frozenset[Perfil] = frozenset()

PERMISSOES: dict[Recurso, dict[Acao, frozenset[Perfil]]] = {
    "empresas": {"ler": _TODOS, "atualizar": _DIRECAO},
    "membros": {"ler": _DIRECAO, "criar": _DIRECAO, "atualizar": _DIRECAO, "excluir": _DIRECAO},
    "membros_direcao": {"criar": _PROPRIETARIO, "atualizar": _PROPRIETARIO, "excluir": _PROPRIETARIO},
    "clientes": {
        "ler": _CONSULTA | {_P.COMERCIAL},
        "criar": _COMERCIAL,
        "atualizar": _COMERCIAL,
        "excluir": _DIRECAO,
    },
    "fornecedores": {
        "ler": _CONSULTA | {_P.ALMOXARIFE},
        "criar": _FINANCEIRO,
        "atualizar": _FINANCEIRO,
        "excluir": _DIRECAO,
    },
    "materiais": {"ler": _TODOS, "criar": _ALMOXARIFE, "atualizar": _ALMOXARIFE, "excluir": _DIRECAO},
    "funcionarios": {"ler": _CONSULTA, "criar": _DIRECAO, "atualizar": _DIRECAO, "excluir": _DIRECAO},
    "categorias_custo": {"ler": _CONSULTA, "criar": _FINANCEIRO, "atualizar": _FINANCEIRO, "excluir": _DIRECAO},
    "obras": {"ler": _TODOS, "criar": _OBRAS, "atualizar": _OBRAS, "excluir": _DIRECAO},
    "obras_equipe": {"ler": _CONSULTA, "criar": _OBRAS, "excluir": _OBRAS},
    "obras_valores": {"ler": _CONSULTA | {_P.COMERCIAL}, "criar": _OBRAS, "atualizar": _OBRAS},
    "interacoes_cliente": {"ler": _COMERCIAL | {_P.GESTOR_OBRAS}, "criar": _COMERCIAL},
    "remuneracoes": {"ler": _FINANCEIRO, "criar": _DIRECAO, "atualizar": _DIRECAO},
    "materiais_fornecedores": {
        "ler": _CONSULTA | {_P.ALMOXARIFE},
        "criar": _ALMOXARIFE,
        "excluir": _ALMOXARIFE,
    },
    "notas_fiscais": {"ler": _FINANCEIRO | {_P.CONTADOR}, "criar": _FINANCEIRO, "atualizar": _FINANCEIRO},
    "pedidos_compra": {"ler": _COMPRAS | {_P.CONTADOR}, "criar": _COMPRAS, "atualizar": _COMPRAS},
    "pedidos_aprovacao": {"atualizar": _DIRECAO},
    "auditoria": {"ler": _DIRECAO},
}


def pode(perfil: Perfil, recurso: Recurso, acao: Acao) -> bool:
    return perfil in PERMISSOES[recurso].get(acao, _NINGUEM)


def permissoes_do_perfil(perfil: Perfil) -> dict[str, list[str]]:
    """Recurso e ações permitidas, só com os recursos em que há alguma."""
    permissoes: dict[str, list[str]] = {}
    for recurso, acoes in PERMISSOES.items():
        for acao, perfis in acoes.items():
            if perfil in perfis:
                permissoes.setdefault(recurso, []).append(acao)
    return permissoes

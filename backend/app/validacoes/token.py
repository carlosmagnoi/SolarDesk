"""O que um token de acesso precisa declarar para ser aceito, além da assinatura."""

from dataclasses import dataclass, field
from uuid import UUID

import jwt

from app.nucleo.erros import NaoAutenticado

TAMANHO_MAXIMO = 8192
TOLERANCIA_S = 10
PUBLICO = "authenticated"
EXIGIDOS = ["exp", "iat", "sub", "aud", "iss"]


@dataclass(frozen=True, slots=True)
class Identidade:
    """Pessoa autenticada. O token acompanha cada consulta, para o banco aplicar o RLS dela."""

    usuario_id: UUID
    token: str = field(repr=False)


def cabecalho_do_token(token: str) -> dict[str, object]:
    if len(token) > TAMANHO_MAXIMO:
        raise NaoAutenticado("token grande demais")
    try:
        return dict(jwt.get_unverified_header(token))
    except jwt.InvalidTokenError as erro:
        raise NaoAutenticado("token malformado") from erro


def ler_declaracoes(
    token: str, emissor: str, chave: jwt.PyJWK | None = None, algoritmo: str | None = None
) -> dict[str, object]:
    """Confere validade, emissor e público. Sem `chave`, a assinatura NÃO é conferida: cabe ao Supabase Auth."""
    try:
        return dict(
            jwt.decode(
                token,
                key=chave or "",
                algorithms=[algoritmo] if algoritmo else None,
                audience=PUBLICO,
                issuer=emissor,
                leeway=TOLERANCIA_S,
                options={
                    "require": EXIGIDOS,
                    "verify_signature": chave is not None,
                    # Desligar a assinatura desliga também o restante, se não for pedido de volta.
                    "verify_exp": True,
                    "verify_iat": True,
                    "verify_nbf": True,
                    "verify_aud": True,
                    "verify_iss": True,
                },
            )
        )
    except jwt.InvalidTokenError as erro:
        raise NaoAutenticado(type(erro).__name__) from erro


def identidade_das_declaracoes(declaracoes: dict[str, object], token: str) -> Identidade:
    """`user_metadata` nunca é lido: a própria pessoa pode editá-lo."""
    if declaracoes.get("role") != PUBLICO:
        raise NaoAutenticado("papel diferente de authenticated")
    try:
        return Identidade(usuario_id=UUID(str(declaracoes["sub"])), token=token)
    except ValueError as erro:
        raise NaoAutenticado("sub não é um uuid") from erro

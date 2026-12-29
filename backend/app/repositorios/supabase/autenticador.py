"""Confere os tokens emitidos pelo Supabase Auth.

- Assinatura assimétrica (ES256 ou RS256): conferida aqui, com as chaves públicas do projeto.
- Assinatura legada (HS256): só o Supabase Auth confere. O segredo compartilhado permitiria criar tokens em nome
  de qualquer pessoa e, por isso, nunca vem para a API.
"""

import asyncio
from collections.abc import Callable
from time import monotonic

import jwt

from app.nucleo.erros import NaoAutenticado, RespostaInesperada, SemPermissao
from app.repositorios.supabase.cliente import ClienteSupabase
from app.validacoes.token import Identidade, cabecalho_do_token, identidade_das_declaracoes, ler_declaracoes

ASSIMETRICOS = ("ES256", "RS256")
VALIDADE_S = 600
"""O mesmo prazo do cache do Supabase: uma chave revogada deixa de valer logo."""
INTERVALO_MINIMO_S = 30
"""Entre buscas por chave desconhecida: tokens inventados não viram uma rajada contra o Supabase."""


class ChavesPublicas:
    def __init__(self, supabase: ClienteSupabase, relogio: Callable[[], float] = monotonic) -> None:
        self._supabase = supabase
        self._relogio = relogio
        self._chaves: dict[str, jwt.PyJWK] = {}
        self._buscadas_em: float | None = None
        self._trava = asyncio.Lock()

    async def obter(self, kid: str) -> jwt.PyJWK | None:
        if self._precisa_buscar(kid):
            async with self._trava:
                # Outro pedido pode ter buscado enquanto este esperava.
                if self._precisa_buscar(kid):
                    await self._buscar()
        return self._chaves.get(kid)

    def _precisa_buscar(self, kid: str) -> bool:
        if self._buscadas_em is None:
            return True
        idade = self._relogio() - self._buscadas_em
        return idade >= VALIDADE_S or (kid not in self._chaves and idade >= INTERVALO_MINIMO_S)

    async def _buscar(self) -> None:
        conjunto = await self._supabase.obter("/auth/v1/.well-known/jwks.json")
        itens = conjunto.get("keys") if isinstance(conjunto, dict) else None
        if not isinstance(itens, list):
            raise RespostaInesperada("JWKS sem chaves")
        chaves: dict[str, jwt.PyJWK] = {}
        for item in itens:
            if isinstance(item, dict) and item.get("kid") and item.get("alg") in ASSIMETRICOS:
                try:
                    chaves[str(item["kid"])] = jwt.PyJWK(item)
                except jwt.PyJWTError as erro:
                    raise RespostaInesperada("JWKS com chave inválida") from erro
        self._chaves = chaves
        self._buscadas_em = self._relogio()


class AutenticadorSupabase:
    def __init__(self, supabase: ClienteSupabase, emissor: str, chaves: ChavesPublicas | None = None) -> None:
        self._supabase = supabase
        self._emissor = emissor
        self._chaves = chaves or ChavesPublicas(supabase)

    async def identificar(self, token: str) -> Identidade:
        cabecalho = cabecalho_do_token(token)
        algoritmo, kid = cabecalho.get("alg"), cabecalho.get("kid")
        if algoritmo in ASSIMETRICOS and isinstance(kid, str):
            return await self._pela_chave_publica(token, str(algoritmo), kid)
        if algoritmo == "HS256":
            return await self._pelo_servidor(token)
        raise NaoAutenticado("algoritmo não aceito")

    async def _pela_chave_publica(self, token: str, algoritmo: str, kid: str) -> Identidade:
        chave = await self._chaves.obter(kid)
        # O algoritmo é o da chave publicada, e não o que o token diz.
        if chave is None or chave.algorithm_name != algoritmo:
            raise NaoAutenticado("chave desconhecida")
        return identidade_das_declaracoes(ler_declaracoes(token, self._emissor, chave, algoritmo), token)

    async def _pelo_servidor(self, token: str) -> Identidade:
        # Primeiro o que dá para recusar sem rede. Nada aqui é confiável até o Supabase responder.
        declarada = identidade_das_declaracoes(ler_declaracoes(token, self._emissor), token)
        try:
            usuario = await self._supabase.obter("/auth/v1/user", token=token)
        except (SemPermissao, RespostaInesperada) as erro:
            raise NaoAutenticado("recusado pelo Supabase Auth") from erro
        if not isinstance(usuario, dict) or usuario.get("id") != str(declarada.usuario_id):
            raise NaoAutenticado("usuário diferente do token")
        return declarada

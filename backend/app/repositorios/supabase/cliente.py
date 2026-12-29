"""Única porta de saída para o Supabase.

Usa só a chave publicável. As consultas levam o token da pessoa, e o banco aplica o RLS dela: a API não
enxerga nada que a própria pessoa não veria.
"""

from typing import Any

import httpx2

from app.configuracao import Configuracao
from app.nucleo.erros import NaoAutenticado, RespostaInesperada, SemPermissao, SupabaseIndisponivel

LIMITE = httpx2.Timeout(10.0, connect=5.0)


def criar_cliente_http(
    configuracao: Configuracao, transporte: httpx2.AsyncBaseTransport | None = None
) -> httpx2.AsyncClient:
    return httpx2.AsyncClient(
        base_url=configuracao.supabase_url,
        headers={"apikey": configuracao.supabase_publishable_key},
        timeout=LIMITE,
        # Seguir um redirecionamento poderia levar o token a outro endereço.
        follow_redirects=False,
        transport=transporte,
    )


class ClienteSupabase:
    def __init__(self, http: httpx2.AsyncClient) -> None:
        self._http = http

    async def obter(self, caminho: str, *, token: str | None = None, parametros: dict[str, str] | None = None) -> Any:
        cabecalhos = {"Authorization": f"Bearer {token}"} if token else {}
        try:
            resposta = await self._http.get(caminho, params=parametros, headers=cabecalhos)
        except httpx2.HTTPError as erro:
            raise SupabaseIndisponivel(type(erro).__name__) from erro
        if resposta.status_code == 401:
            if token is None:
                # Sem token, o recusado foi a chave da API: é falha de configuração, e não da pessoa.
                raise RespostaInesperada("chave publicável recusada")
            raise NaoAutenticado("recusado pelo Supabase")
        if resposta.status_code == 403:
            raise SemPermissao("recusado pelo Supabase")
        if resposta.status_code >= 500 or resposta.status_code == 429:
            raise SupabaseIndisponivel(f"HTTP {resposta.status_code}")
        if resposta.status_code != 200:
            raise RespostaInesperada(f"HTTP {resposta.status_code}")
        try:
            return resposta.json()
        except ValueError as erro:
            raise RespostaInesperada("não é JSON") from erro

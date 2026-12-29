"""Única porta de saída para o Supabase.

Usa só a chave publicável. As consultas levam o token da pessoa, e o banco aplica o RLS dela: a API não
enxerga nada que a própria pessoa não veria.
"""

from typing import Any

import httpx2

from app.configuracao import Configuracao
from app.nucleo.erros import (
    DadosRecusados,
    FornecedorAusente,
    NaoAutenticado,
    RegistroIndisponivel,
    RespostaInesperada,
    SemPermissao,
    SupabaseIndisponivel,
)

CHAVE_ESTRANGEIRA = "23503"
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
        resposta = await self._pedir("GET", caminho, token, params=parametros)
        self._recusar_falha(resposta, token)
        if resposta.status_code != 200:
            raise RespostaInesperada(f"HTTP {resposta.status_code}")
        return self._json(resposta)

    async def executar(self, funcao: str, parametros: dict[str, Any], *, token: str) -> Any:
        """Chama uma função do banco com a permissão da pessoa. Uma recusa desfaz a transação inteira."""
        resposta = await self._pedir("POST", f"/rest/v1/rpc/{funcao}", token, json=parametros)
        self._recusar_falha(resposta, token)
        if resposta.status_code == 204:
            return None
        if resposta.status_code == 200:
            return self._json(resposta)
        # A mensagem do banco pode repetir o dado recusado: só o código e o HINT, que são nossos, são lidos.
        corpo = self._json(resposta)
        codigo, motivo = (corpo.get("code"), corpo.get("hint")) if isinstance(corpo, dict) else (None, None)
        if motivo == "fornecedor_ausente":
            raise FornecedorAusente()
        if codigo == CHAVE_ESTRANGEIRA:
            raise RegistroIndisponivel()
        # Classes 22 e 23 do PostgreSQL: valor fora do formato e restrição violada.
        if motivo == "dados_invalidos" or (isinstance(codigo, str) and codigo[:2] in ("22", "23")):
            raise DadosRecusados(f"PostgreSQL {codigo}")
        raise RespostaInesperada(f"HTTP {resposta.status_code}, {codigo if isinstance(codigo, str) else 'sem código'}")

    async def _pedir(self, metodo: str, caminho: str, token: str | None, **opcoes: Any) -> httpx2.Response:
        cabecalhos = {"Authorization": f"Bearer {token}"} if token else {}
        try:
            return await self._http.request(metodo, caminho, headers=cabecalhos, **opcoes)
        except httpx2.HTTPError as erro:
            raise SupabaseIndisponivel(type(erro).__name__) from erro

    @staticmethod
    def _recusar_falha(resposta: httpx2.Response, token: str | None) -> None:
        if resposta.status_code == 401:
            if token is None:
                # Sem token, o recusado foi a chave da API: é falha de configuração, e não da pessoa.
                raise RespostaInesperada("chave publicável recusada")
            raise NaoAutenticado("recusado pelo Supabase")
        if resposta.status_code == 403:
            raise SemPermissao("recusado pelo Supabase")
        if resposta.status_code >= 500 or resposta.status_code == 429:
            raise SupabaseIndisponivel(f"HTTP {resposta.status_code}")

    @staticmethod
    def _json(resposta: httpx2.Response) -> Any:
        try:
            return resposta.json()
        except ValueError as erro:
            raise RespostaInesperada("não é JSON") from erro

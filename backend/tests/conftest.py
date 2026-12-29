"""Um Supabase de mentira, que responde como o real às poucas chamadas que a API faz."""

import json
import time
from collections.abc import Callable, Iterator
from typing import Any
from uuid import UUID

import httpx2
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from app.configuracao import Configuracao
from app.principal import criar_app

URL = "https://exemplo.supabase.co"
CHAVE = "sb_publishable_ficticia"
SITE = "https://site.exemplo.test"
SEGREDO_LEGADO = "segredo-ficticio-que-so-o-supabase-conhece"

ANA = UUID("a0000000-0000-4000-8000-000000000001")
BRUNO = UUID("b0000000-0000-4000-8000-000000000001")
EMPRESA_A = UUID("aaaaaaaa-0000-4000-8000-000000000001")
EMPRESA_B = UUID("bbbbbbbb-0000-4000-8000-000000000001")


class SupabaseFalso:
    def __init__(self) -> None:
        self.chave = ec.generate_private_key(ec.SECP256R1())
        self.kid = "chave-1"
        self.pedidos: list[httpx2.Request] = []
        self.falhar: Exception | httpx2.Response | None = None
        """Resposta para tudo o que não for a busca de chaves."""
        self.ignorar_filtro = False
        self.linhas: dict[str, list[dict[str, object]]] = {"empresas": [{"documento": None}]}
        """O que as outras tabelas devolvem, já como o RLS deixaria."""
        self.resposta_da_funcao: httpx2.Response | None = None
        self.vinculos: dict[UUID, list[dict[str, object]]] = {
            ANA: [{"empresa_id": str(EMPRESA_A), "perfil": "financeiro", "empresas": {"nome": "Empresa A"}}],
            BRUNO: [{"empresa_id": str(EMPRESA_B), "perfil": "proprietario", "empresas": {"nome": "Empresa B"}}],
        }

    def jwks(self) -> dict[str, object]:
        publica = json.loads(ECAlgorithm.to_jwk(self.chave.public_key()))
        return {"keys": [{**publica, "kid": self.kid, "alg": "ES256", "use": "sig"}]}

    def token(
        self,
        pessoa: UUID = ANA,
        *,
        chave: object = None,
        algoritmo: str = "ES256",
        kid: str | None = None,
        sem: str | None = None,
        **mudar: object,
    ) -> str:
        agora = int(time.time())
        declaracoes: dict[str, object] = {
            "iss": f"{URL}/auth/v1", "sub": str(pessoa), "aud": "authenticated", "role": "authenticated",
            "iat": agora, "exp": agora + 3600, "email": "pessoa@exemplo.test", **mudar,
        }  # fmt: skip
        if sem:
            del declaracoes[sem]
        assinar = chave or (SEGREDO_LEGADO if algoritmo == "HS256" else self.chave)
        return jwt.encode(declaracoes, assinar, algorithm=algoritmo, headers={"kid": kid or self.kid})  # type: ignore[arg-type]

    def responder(self, pedido: httpx2.Request) -> httpx2.Response:
        self.pedidos.append(pedido)
        assert pedido.headers["apikey"] == CHAVE
        if pedido.url.path == "/auth/v1/.well-known/jwks.json":
            return httpx2.Response(200, json=self.jwks())
        if isinstance(self.falhar, Exception):
            raise self.falhar
        if self.falhar:
            return self.falhar

        token = pedido.headers["authorization"].removeprefix("Bearer ")
        if pedido.url.path == "/auth/v1/user":
            try:
                dados = jwt.decode(token, SEGREDO_LEGADO, algorithms=["HS256"], audience="authenticated")
            except jwt.InvalidTokenError:
                return httpx2.Response(403, json={"error_code": "bad_jwt"})
            return httpx2.Response(200, json={"id": dados["sub"]})

        if pedido.url.path == "/rest/v1/rpc/registrar_tentativa_de_importacao":
            return httpx2.Response(204)
        if pedido.url.path.startswith("/rest/v1/rpc/"):
            assert self.resposta_da_funcao is not None
            return self.resposta_da_funcao
        if (tabela := pedido.url.path.removeprefix("/rest/v1/")) != "membros_empresa":
            return httpx2.Response(200, json=self.linhas.get(tabela, []))
        # Como o RLS: responde conforme o token, seja qual for o filtro pedido.
        pessoa = UUID(jwt.decode(token, options={"verify_signature": False})["sub"])
        assert pedido.url.params["usuario_id"] == f"eq.{pessoa}"
        filtro = pedido.url.params.get("empresa_id")
        linhas = [v for v in self.vinculos[pessoa] if self.ignorar_filtro or filtro in (None, f"eq.{v['empresa_id']}")]
        return httpx2.Response(200, json=linhas)

    def chamadas(self, funcao: str) -> list[dict[str, Any]]:
        return [json.loads(pedido.content) for pedido in self.pedidos if pedido.url.path.endswith(f"/rpc/{funcao}")]

    def buscas_de_chaves(self) -> int:
        return sum(pedido.url.path.endswith("jwks.json") for pedido in self.pedidos)


def configuracao(**mudar: object) -> Configuracao:
    valores: dict[str, object] = {
        "supabase_url": URL, "supabase_publishable_key": CHAVE, "origens_permitidas": SITE, "ambiente": "producao",
        **mudar,
    }  # fmt: skip
    return Configuracao(_env_file=None, **valores)  # type: ignore[arg-type]


@pytest.fixture
def supabase() -> SupabaseFalso:
    return SupabaseFalso()


@pytest.fixture
def api(supabase: SupabaseFalso) -> Iterator[TestClient]:
    app = criar_app(configuracao(), httpx2.MockTransport(supabase.responder))
    with TestClient(app, raise_server_exceptions=False) as cliente:
        yield cliente


type Pedir = Callable[..., httpx2.Response]


@pytest.fixture
def pedir(api: TestClient) -> Pedir:
    def _pedir(caminho: str, token: str | None = None) -> httpx2.Response:
        return api.get(f"/api/v1{caminho}", headers={"Authorization": f"Bearer {token}"} if token else {})

    return _pedir

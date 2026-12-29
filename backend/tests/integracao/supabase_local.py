"""Sobe os serviços do Supabase em contêineres, com as migrations do projeto, e os derruba no fim."""

import json
import os
import secrets
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import httpx2
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm, HMACAlgorithm

PASTA = Path(__file__).parent
MIGRATIONS = PASTA.parents[2] / "supabase/migrations"
PORTA = 54329
ENDERECO = f"http://localhost:{PORTA}"
CHAVE = "sb_publishable_local"

# O serviço de arquivos não é iniciado; a migration de logotipos só precisa das tabelas dele.
STORAGE = """
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
"""


@dataclass
class Pessoa:
    id: UUID
    email: str
    senha: str = field(repr=False)
    token: str = field(repr=False)


class SupabaseLocal:
    def __init__(self) -> None:
        self.segredo = secrets.token_hex(32)
        self._senha = secrets.token_hex(16)
        privada = ec.generate_private_key(ec.SECP256R1())
        comum = {"kid": str(uuid4()), "alg": "ES256", "use": "sig"}
        legada = {
            **json.loads(HMACAlgorithm.to_jwk(self.segredo.encode())), "kid": str(uuid4()), "alg": "HS256",
        }  # fmt: skip
        self._ambiente = os.environ | {
            "SENHA": self._senha,
            "SEGREDO_JWT": self.segredo,
            "ENDERECO": ENDERECO,
            "PORTA": str(PORTA),
            "CHAVES_PRIVADAS": json.dumps(
                [
                    {**json.loads(ECAlgorithm.to_jwk(privada)), **comum, "key_ops": ["sign", "verify"]},
                    {**legada, "key_ops": ["verify"]},
                ]
            ),
            "CHAVES_PUBLICAS": json.dumps(
                {"keys": [{**json.loads(ECAlgorithm.to_jwk(privada.public_key())), **comum}, legada]}
            ),
        }
        self.http = httpx2.Client(base_url=ENDERECO, headers={"apikey": CHAVE}, timeout=15, trust_env=False)

    def _compose(self, *argumentos: str, entrada: str | None = None) -> str:
        comando = ["docker", "compose", "-f", str(PASTA / "compose.yaml"), *argumentos]
        fim = subprocess.run(comando, env=self._ambiente, input=entrada, capture_output=True, text=True, check=False)
        if fim.returncode:
            raise RuntimeError(f"docker compose {argumentos[0]}: {fim.stderr[-3000:]}")
        return fim.stdout

    def sql(self, comandos: str) -> str:
        """Como administrador do banco, fora do RLS: só para preparar e conferir."""
        psql = ("psql", "-h", "127.0.0.1", "-U", "supabase_admin", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt")
        return self._compose("exec", "-T", "-e", f"PGPASSWORD={self._senha}", "db", *psql, entrada=comandos).strip()

    def iniciar(self) -> None:
        self._derrubar()  # sobras de uma execução interrompida
        self._compose("up", "-d", "--wait", "db")
        for papel in ("supabase_auth_admin", "authenticator"):
            self.sql(f"alter role {papel} password '{self._senha}';")
        self._compose("up", "-d", "--wait", "auth")
        self.sql(STORAGE)
        for arquivo in sorted(MIGRATIONS.glob("*.sql")):
            self.sql(arquivo.read_text("utf-8"))
        self._compose("up", "-d", "rest", "porta")
        self._esperar()

    def _esperar(self) -> None:
        for _ in range(60):
            try:
                # 401 é a resposta certa a um visitante: a Data API já conhece as tabelas.
                if (
                    self.http.get("/rest/v1/empresas").status_code == 401
                    and self.http.get("/auth/v1/health").is_success
                ):
                    return
            except httpx2.HTTPError:
                pass
            time.sleep(0.5)
        raise RuntimeError("Os serviços não responderam a tempo.")

    def encerrar(self) -> None:
        self.http.close()
        self._derrubar()

    def _derrubar(self) -> None:
        self._compose("down", "-v", "--timeout", "1")

    # ------------------------------------------------------------ Como o frontend faria

    def cadastrar(self, nome: str) -> Pessoa:
        email, senha = f"{nome}@exemplo.test", secrets.token_urlsafe(16)
        resposta = self.http.post("/auth/v1/signup", json={"email": email, "password": senha, "data": {"nome": nome}})
        corpo = resposta.raise_for_status().json()
        return Pessoa(UUID(corpo["user"]["id"]), email, senha, corpo["access_token"])

    def chamar(self, pessoa: Pessoa, funcao: str, **parametros: str) -> Any:
        resposta = self.http.post(
            f"/rest/v1/rpc/{funcao}", json=parametros, headers={"Authorization": f"Bearer {pessoa.token}"}
        )
        return resposta.raise_for_status().json()

    def criar_empresa(self, pessoa: Pessoa, razao_social: str, documento: str) -> UUID:
        return UUID(
            self.chamar(
                pessoa, "cadastrar_empresa",
                p_razao_social=razao_social, p_documento=documento, p_cidade="Cidade", p_uf="SP",
            )
        )  # fmt: skip

    def convidar(self, direcao: Pessoa, empresa: UUID, pessoa: Pessoa, perfil: str) -> None:
        self.http.post(
            "/rest/v1/convites",
            json={"empresa_id": str(empresa), "email": pessoa.email, "perfil": perfil},
            headers={"Authorization": f"Bearer {direcao.token}"},
        ).raise_for_status()
        convite = self.chamar(pessoa, "meus_convites")[0]["id"]
        self.chamar(pessoa, "aceitar_convite", p_convite=convite)

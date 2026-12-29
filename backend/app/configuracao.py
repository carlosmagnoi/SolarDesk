"""Configuração lida das variáveis de ambiente e conferida antes de a API aceitar pedidos."""

import base64
import json
from pathlib import Path
from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

LOCAIS = ("localhost", "127.0.0.1")


def papel_da_chave_legada(chave: str) -> str | None:
    """Papel declarado em uma chave antiga (JWT), ou None se o texto não for uma."""
    partes = chave.split(".")
    if len(partes) != 3 or not partes[0].startswith("eyJ"):
        return None
    try:
        conteudo = json.loads(base64.urlsafe_b64decode(partes[1] + "=" * (-len(partes[1]) % 4)))
    except ValueError:
        return None
    return str(conteudo.get("role")) if isinstance(conteudo, dict) else None


def origem(endereco: str) -> str:
    """Confere que o endereço é só esquema, máquina e porta, e o devolve sem barra final."""
    partes = urlsplit(endereco.strip())
    if partes.scheme not in ("http", "https") or not partes.hostname or "*" in partes.netloc:
        raise ValueError("Use um endereço completo, como https://exemplo.com, sem curingas.")
    if partes.path not in ("", "/") or partes.query or partes.fragment or partes.username is not None:
        raise ValueError("Use só o endereço do site, sem caminho, usuário ou parâmetros.")
    if partes.scheme == "http" and partes.hostname not in LOCAIS:
        raise ValueError("Fora do próprio computador, só endereços https.")
    return f"{partes.scheme}://{partes.netloc.lower()}"


class Configuracao(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).parent.parent / ".env",
        env_ignore_empty=True,
        extra="ignore",
        frozen=True,
        # Uma chave digitada no lugar errado não pode aparecer no log de inicialização.
        hide_input_in_errors=True,
    )

    ambiente: Literal["desenvolvimento", "producao"] = "desenvolvimento"
    nivel_log: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    supabase_url: str
    supabase_publishable_key: str
    origens_permitidas: Annotated[tuple[str, ...], NoDecode] = ()

    @field_validator("supabase_url")
    @classmethod
    def _conferir_url(cls, valor: str) -> str:
        return origem(valor)

    @field_validator("supabase_publishable_key")
    @classmethod
    def _conferir_chave(cls, valor: str) -> str:
        chave = valor.strip()
        papel = papel_da_chave_legada(chave)
        if chave.startswith("sb_secret_") or papel == "service_role":
            raise ValueError("Chave privilegiada: ela ignora o RLS. Use a publicável e revogue esta.")
        if not chave.startswith("sb_publishable_") and papel != "anon":
            raise ValueError("Não é uma chave publicável do Supabase (sb_publishable_...).")
        return chave

    @field_validator("origens_permitidas", mode="before")
    @classmethod
    def _separar_origens(cls, valor: object) -> object:
        return [item for item in valor.split(",") if item.strip()] if isinstance(valor, str) else valor

    @field_validator("origens_permitidas")
    @classmethod
    def _conferir_origens(cls, valor: tuple[str, ...]) -> tuple[str, ...]:
        return tuple(origem(item) for item in valor)

    @model_validator(mode="after")
    def _exigir_https_em_producao(self) -> Self:
        if self.ambiente == "producao" and any(
            endereco.startswith("http://") for endereco in (self.supabase_url, *self.origens_permitidas)
        ):
            raise ValueError("Em produção, SUPABASE_URL e ORIGENS_PERMITIDAS exigem https.")
        return self

    @property
    def emissor(self) -> str:
        """Quem assina os tokens de acesso deste projeto."""
        return f"{self.supabase_url}/auth/v1"

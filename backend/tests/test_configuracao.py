import base64
import json

import pytest
from pydantic import ValidationError

from tests.conftest import configuracao


def chave_legada(papel: str) -> str:
    def parte(dados: dict[str, str]) -> str:
        return base64.urlsafe_b64encode(json.dumps(dados).encode()).decode().rstrip("=")

    return f"{parte({'alg': 'HS256', 'typ': 'JWT'})}.{parte({'role': papel})}.assinatura"


@pytest.mark.parametrize("chave", ["sb_secret_abc123", chave_legada("service_role")])
def test_recusa_chave_privilegiada_sem_mostrar_o_valor(chave: str) -> None:
    with pytest.raises(ValidationError, match="Chave privilegiada") as erro:
        configuracao(supabase_publishable_key=chave)
    assert chave not in str(erro.value)


def test_aceita_a_chave_publicavel_nova_e_a_antiga() -> None:
    assert configuracao(supabase_publishable_key=" sb_publishable_x ").supabase_publishable_key == "sb_publishable_x"
    assert configuracao(supabase_publishable_key=chave_legada("anon"))
    with pytest.raises(ValidationError):
        configuracao(supabase_publishable_key="outra-coisa")


@pytest.mark.parametrize(
    "origens", ["*", "https://*.exemplo.com", "http://exemplo.com", "https://exemplo.com/SolarDesk", "exemplo.com"]
)
def test_cors_recusa_curinga_http_e_caminho(origens: str) -> None:
    with pytest.raises(ValidationError):
        configuracao(ambiente="desenvolvimento", origens_permitidas=origens)


def test_origens_separadas_por_virgula_e_sem_barra_final() -> None:
    conf = configuracao(ambiente="desenvolvimento", origens_permitidas="https://Um.test/, http://localhost:5173,")
    assert conf.origens_permitidas == ("https://um.test", "http://localhost:5173")


def test_producao_nao_aceita_endereco_local_sem_https() -> None:
    with pytest.raises(ValidationError, match="exigem https"):
        configuracao(origens_permitidas="http://localhost:5173")


def test_le_as_variaveis_de_ambiente(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.configuracao import Configuracao

    monkeypatch.setenv("SUPABASE_URL", "https://exemplo.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x")
    monkeypatch.setenv("ORIGENS_PERMITIDAS", "https://um.test,https://dois.test")
    conf = Configuracao(_env_file=None)
    assert (conf.emissor, len(conf.origens_permitidas)) == ("https://exemplo.supabase.co/auth/v1", 2)


def test_sem_configuracao_nao_inicia(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.configuracao import Configuracao

    monkeypatch.delenv("SUPABASE_URL", raising=False)
    with pytest.raises(ValidationError):
        Configuracao(_env_file=None)

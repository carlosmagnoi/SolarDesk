from typing import Any
from uuid import UUID

from pydantic import BaseModel, TypeAdapter, ValidationError

from app.modelos.acesso import Perfil, Vinculo
from app.nucleo.erros import RespostaInesperada
from app.repositorios.supabase.cliente import ClienteSupabase
from app.validacoes.token import Identidade


class _Empresa(BaseModel):
    nome: str


class _Linha(BaseModel):
    empresa_id: UUID
    perfil: Perfil
    empresas: _Empresa | None
    """Nulo quando o RLS esconde a empresa, por estar suspensa."""


_linhas = TypeAdapter(list[_Linha])


class VinculosSupabase:
    def __init__(self, supabase: ClienteSupabase) -> None:
        self._supabase = supabase

    async def ativos(self, pessoa: Identidade, empresa_id: UUID | None = None) -> list[Vinculo]:
        parametros = {
            "select": "empresa_id,perfil,empresas(nome)",
            # A direção também enxerga os vínculos da equipe; aqui interessam só os da própria pessoa.
            "usuario_id": f"eq.{pessoa.usuario_id}",
            "ativo": "is.true",
            "order": "criado_em",
        }
        if empresa_id is not None:
            parametros["empresa_id"] = f"eq.{empresa_id}"
        dados: Any = await self._supabase.obter("/rest/v1/membros_empresa", token=pessoa.token, parametros=parametros)
        try:
            linhas = _linhas.validate_python(dados)
        except ValidationError as erro:
            raise RespostaInesperada("vínculo fora do formato") from erro
        return [
            Vinculo(empresa_id=linha.empresa_id, empresa_nome=linha.empresas.nome, perfil=linha.perfil)
            for linha in linhas
            if linha.empresas
        ]

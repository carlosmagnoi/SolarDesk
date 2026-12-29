import base64
from typing import Any
from uuid import UUID

from pydantic import BaseModel, TypeAdapter, ValidationError

from app.modelos.notas import Destinacao, FornecedorEncontrado, NotaLida, ResultadoDaImportacao, Segmento
from app.nucleo.erros import RespostaInesperada
from app.repositorios.supabase.cliente import ClienteSupabase
from app.validacoes.token import Identidade


class _Empresa(BaseModel):
    documento: str | None


class _Id(BaseModel):
    id: UUID


def _validar[T](tipo: type[T], dados: Any) -> T:
    try:
        return TypeAdapter(tipo).validate_python(dados)
    except ValidationError as erro:
        raise RespostaInesperada("linha fora do formato") from erro


class NotasSupabase:
    def __init__(self, supabase: ClienteSupabase) -> None:
        self._supabase = supabase

    async def _primeira(self, pessoa: Identidade, tabela: str, parametros: dict[str, str]) -> Any | None:
        linhas = await self._supabase.obter(f"/rest/v1/{tabela}", token=pessoa.token, parametros=parametros)
        if not isinstance(linhas, list):
            raise RespostaInesperada("não é uma lista")
        return linhas[0] if linhas else None

    async def documento_da_empresa(self, pessoa: Identidade, empresa_id: UUID) -> str | None:
        linha = await self._primeira(pessoa, "empresas", {"select": "documento", "id": f"eq.{empresa_id}"})
        return _validar(_Empresa, linha).documento

    async def fornecedor(self, pessoa: Identidade, empresa_id: UUID, documento: str) -> FornecedorEncontrado | None:
        linha = await self._primeira(
            pessoa,
            "fornecedores",
            {"select": "id,nome,ativo", "empresa_id": f"eq.{empresa_id}", "documento": f"eq.{documento}"},
        )
        return None if linha is None else _validar(FornecedorEncontrado, linha)

    async def id_da_chave(self, pessoa: Identidade, empresa_id: UUID, chave: str) -> UUID | None:
        linha = await self._primeira(
            pessoa, "notas_fiscais", {"select": "id", "empresa_id": f"eq.{empresa_id}", "chave": f"eq.{chave}"}
        )
        return None if linha is None else _validar(_Id, linha).id

    async def importar(
        self,
        pessoa: Identidade,
        empresa_id: UUID,
        lida: NotaLida,
        conteudo: bytes,
        arquivo: str,
        *,
        destinacao: Destinacao,
        obra_id: UUID | None,
        segmento: Segmento | None,
    ) -> ResultadoDaImportacao:
        dados = await self._supabase.executar(
            "importar_nota",
            {
                "p_empresa": str(empresa_id),
                "p_nota": lida.nota.model_dump(mode="json"),
                "p_itens": [item.model_dump(mode="json") for item in lida.itens],
                "p_tributos": [tributo.model_dump(mode="json") for tributo in lida.tributos],
                "p_xml": base64.b64encode(conteudo).decode("ascii"),
                "p_arquivo": arquivo,
                "p_destinacao": destinacao,
                "p_obra": str(obra_id) if obra_id else None,
                "p_segmento": segmento,
            },
            token=pessoa.token,
        )
        return _validar(ResultadoDaImportacao, dados)

    async def registrar_tentativa(
        self, pessoa: Identidade, empresa_id: UUID, arquivo: str, motivo: str | None, nota_id: UUID | None
    ) -> None:
        await self._supabase.executar(
            "registrar_tentativa_de_importacao",
            {
                "p_empresa": str(empresa_id),
                "p_arquivo": arquivo,
                "p_motivo": motivo,
                "p_nota": str(nota_id) if nota_id else None,
            },
            token=pessoa.token,
        )

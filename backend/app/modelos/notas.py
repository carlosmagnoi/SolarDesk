"""Nota fiscal lida de um arquivo e o que a pessoa decide sobre ela.

Os nomes dos campos são os das colunas do banco: a mesma nota sai da leitura, vai para a prévia e é gravada sem
tradução. Dinheiro é `int`, em centavos. Quantidade, unitário e alíquota são `Decimal`, que viajam como texto: têm mais
casas do que centavos e milésimos guardam (RN-31). `None` é ausente no XML; zero é zero informado.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.modelos.base import Modelo

type Tributo = Literal[
    "icms",
    "icms_st",
    "icms_st_retido",
    "icms_desonerado",
    "icms_credito_simples",
    "icms_uf_destino",
    "fcp",
    "fcp_st",
    "fcp_st_retido",
    "fcp_uf_destino",
    "ipi",
    "ii",
    "pis",
    "pis_st",
    "cofins",
    "cofins_st",
    "is",
    "ibs_uf",
    "ibs_municipio",
    "ibs",
    "cbs",
]
type AvisoDaNota = Literal[
    "sem_protocolo",
    "homologacao",
    "finalidade_especial",
    "soma_divergente",
    "total_divergente",
    "item_divergente",
    "tributo_nao_reconhecido",
    "destinatario_diferente",
    "empresa_sem_cnpj",
    "fornecedor_inativo",
]
type Destinacao = Literal["estoque", "obra", "uso_consumo", "imobilizado", "outra"]
type Segmento = Literal[
    "equipamentos",
    "estruturas",
    "material_eletrico",
    "ferragens",
    "ferramentas",
    "engenharia",
    "transporte",
    "locacao",
    "servicos",
    "outros",
]


class Participante(Modelo):
    documento: str | None
    """CPF ou CNPJ sem pontuação. Ausente quando o destinatário é estrangeiro."""
    nome: str | None
    nome_fantasia: str | None
    inscricao_estadual: str | None
    cep: str | None
    endereco: str | None
    municipio: str | None
    uf: str | None


class ItemDaNota(Modelo):
    numero: int
    codigo: str
    descricao: str
    ncm: str | None
    cfop: str
    cest: str | None
    unidade: str
    quantidade: Decimal
    valor_unitario: Decimal
    valor_total: int
    valor_desconto: int | None
    valor_frete: int | None
    valor_seguro: int | None
    valor_outras: int | None
    compoe_total: bool


class TributoDaNota(Modelo):
    """Informado no documento. Não diz se é devido, pago ou recuperável pela empresa (RN-06)."""

    item: int | None
    """Número do item; `None` é o total da nota."""
    tributo: Tributo
    cst: str | None = None
    base_calculo: int | None = None
    aliquota: Decimal | None = None
    valor: int | None = None


class Nota(Modelo):
    chave: str
    numero: str
    serie: str
    emissao: date
    emitida_em: datetime
    natureza_operacao: str
    tipo_operacao: Literal["entrada", "saida"]
    """Do ponto de vista do emitente."""
    finalidade: int
    ambiente: Literal["producao", "homologacao"]
    protocolo: str | None
    autorizada_em: datetime | None
    emitente: Participante
    destinatario: Participante | None
    valor_produtos: int
    valor_desconto: int | None
    valor_frete: int | None
    valor_seguro: int | None
    valor_outras: int | None
    valor_total: int
    valor_total_reforma: int | None
    """vNFTot: o total com IBS, CBS e IS."""
    avisos: list[AvisoDaNota]


class NotaLida(Modelo):
    nota: Nota
    itens: list[ItemDaNota]
    tributos: list[TributoDaNota]


class FornecedorEncontrado(Modelo):
    id: UUID
    nome: str
    ativo: bool


class PreviaDaNota(NotaLida):
    fornecedor: FornecedorEncontrado | None
    """O cadastro com o mesmo documento do emitente, se houver."""
    nota_existente: UUID | None
    """Preenchido quando esta empresa já importou a mesma chave."""


class ResultadoDaImportacao(Modelo):
    nota_id: UUID
    resultado: Literal["importada", "repetida"]


class _Entrada(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, hide_input_in_errors=True)


class ArquivoEnviado(_Entrada):
    """Um arquivo por pedido. O limite do corpo é conferido antes, em `nucleo/middleware.py`."""

    arquivo: Annotated[str, StringConstraints(min_length=1, max_length=1000)] = Field(description="Nome do arquivo")
    conteudo: str = Field(repr=False, description="XML em base64, para chegar byte a byte")


class ConfirmacaoDaNota(ArquivoEnviado):
    """O arquivo vai de novo e é lido de novo: os valores gravados nunca são os que a tela enviou."""

    destinacao: Destinacao
    obra_id: UUID | None = None
    cadastrar_fornecedor: Segmento | None = None
    """Categoria do fornecedor a criar com os dados do emitente. Ausente: só segue se ele já existir."""

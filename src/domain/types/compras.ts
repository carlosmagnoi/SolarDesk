import type { Centavos, DataISO, Milesimos } from './base'
import type { CategoriaCusto, PedidoCompra } from './entidades'
import type { DestinacaoDaCompra } from './notas'

export type StatusPedido = PedidoCompra['status']
/** Linhas do custo da obra em que uma compra pode entrar. */
export type CategoriaDeCompra = Extract<CategoriaCusto, 'materiais' | 'servicos_terceiros' | 'logistica'>

export interface ItemDoPedido {
  /** null = serviço ou material fora do catálogo. */
  materialId: string | null
  descricao: string
  unidade: string
  quantidade: Milesimos
  valorUnitario: Centavos
}

/** O que a pessoa preenche. Texto vazio e null significam não informado. O total não entra: é calculado. */
export interface FichaPedido {
  fornecedorId: string
  destinacao: DestinacaoDaCompra
  /** Preenchida só quando a destinação é uma obra. */
  obraId: string | null
  categoria: CategoriaDeCompra
  dataPedido: DataISO
  previsaoEntrega: DataISO | null
  condicoesPagamento: string
  observacoes: string
  valorFrete: Centavos
  /** Impostos e demais cobranças fora do preço dos itens. */
  valorOutras: Centavos
  valorDesconto: Centavos
  itens: ItemDoPedido[]
}

export interface NotaDoPedido {
  id: string
  numero: string
  emissao: DataISO
  valorTotal: Centavos
  ambiente: 'producao' | 'homologacao'
  /** O que foi informado na importação. Pode ser diferente do pedido (RN-35). */
  destinacao: DestinacaoDaCompra
  obraId: string | null
}

/** Gravado pelo banco e nunca editado (RN-33). */
export type EventoDoPedido = {
  id: string
  /** Instante ISO 8601. */
  em: string
  autor: string
  /** Total do pedido naquele momento. */
  valorTotal: Centavos
} & (
  | { tipo: 'criacao' }
  | { tipo: 'status'; de: StatusPedido; para: StatusPedido; motivo: string }
  | { tipo: 'nota_vinculada' | 'nota_desvinculada'; nota: string }
)

export interface PedidoDetalhado {
  id: string
  numero: string
  status: StatusPedido
  /** Muda a cada gravação. Quem altera informa a que viu, para não agir sobre um pedido que já mudou. */
  versao: number
  ficha: FichaPedido
  fornecedor: { id: string; nome: string }
  obra: { id: string; codigo: string; nome: string } | null
  valorItens: Centavos
  valorTotal: Centavos
  /** Vazio também para quem não pode ver notas fiscais. */
  notas: NotaDoPedido[]
  historico: EventoDoPedido[]
}

export interface PedidoNaLista {
  id: string
  numero: string
  status: StatusPedido
  fornecedor: string
  destinacao: DestinacaoDaCompra
  obra: { codigo: string; nome: string } | null
  dataPedido: DataISO
  previsaoEntrega: DataISO | null
  valorTotal: Centavos
}

export interface FiltrosDePedidos {
  status: StatusPedido | ''
  fornecedorId: string
  obraId: string
}

/** Preço pago por um material em um pedido aprovado ou encerrado. */
export interface CompraDoMaterial {
  id: string
  pedido: { id: string; numero: string }
  fornecedor: string
  data: DataISO
  quantidade: Milesimos
  unidade: string
  valorUnitario: Centavos
}

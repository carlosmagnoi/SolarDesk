import type { Centavos, Competencia, DataISO } from './base'
import type { SegmentoFornecedor } from './entidades'

/**
 * Nota de compra lida de um XML. É o documento: não é custo, título nem entrada de estoque (RN-30).
 * `null` é ausente no XML; zero é zero informado (RN-31).
 */
export interface NotaFiscalLida {
  chave: string
  numero: string
  serie: string
  emissao: DataISO
  naturezaOperacao: string
  /** Do ponto de vista do emitente: a compra da empresa é a saída dele. */
  tipoOperacao: 'entrada' | 'saida'
  finalidade: number
  ambiente: 'producao' | 'homologacao'
  /** Como está no arquivo. Não prova a situação atual na SEFAZ (RN-32). */
  protocolo: string | null
  /** Instante ISO 8601. */
  autorizadaEm: string | null
  emitente: ParticipanteDaNota
  destinatario: ParticipanteDaNota | null
  valorProdutos: Centavos
  valorDesconto: Centavos | null
  valorFrete: Centavos | null
  valorSeguro: Centavos | null
  valorOutras: Centavos | null
  valorTotal: Centavos
  /** Total com IBS, CBS e IS, quando o arquivo o traz. */
  valorTotalReforma: Centavos | null
  avisos: string[]
}

export interface ParticipanteDaNota {
  documento: string | null
  nome: string | null
  nomeFantasia: string | null
  inscricaoEstadual: string | null
  cep: string | null
  endereco: string | null
  municipio: string | null
  uf: string | null
}

/** Quantidade, unitário e alíquota ficam em texto decimal: têm mais casas do que milésimos e centavos guardam (RN-31). */
export interface ItemDaNotaFiscal {
  numero: number
  codigo: string
  descricao: string
  ncm: string | null
  cfop: string
  cest: string | null
  unidade: string
  quantidade: string
  valorUnitario: string
  valorTotal: Centavos
  valorDesconto: Centavos | null
  valorFrete: Centavos | null
  valorSeguro: Centavos | null
  valorOutras: Centavos | null
  /** Falso para brinde ou item que não soma no total da nota. */
  compoeTotal: boolean
}

export type TributoFiscal =
  | 'icms' | 'icms_st' | 'icms_st_retido' | 'icms_desonerado' | 'icms_credito_simples' | 'icms_uf_destino'
  | 'fcp' | 'fcp_st' | 'fcp_st_retido' | 'fcp_uf_destino' | 'ipi' | 'ii' | 'pis' | 'pis_st' | 'cofins' | 'cofins_st'
  | 'is' | 'ibs_uf' | 'ibs_municipio' | 'ibs' | 'cbs'

/** Informado no documento. Não diz se é devido, pago ou recuperável (RN-06). */
export interface TributoDaNotaFiscal {
  /** Número do item; null é o total da nota. */
  item: number | null
  tributo: TributoFiscal
  cst: string | null
  baseCalculo: Centavos | null
  aliquota: string | null
  valor: Centavos | null
}

export interface ConteudoDaNota {
  nota: NotaFiscalLida
  itens: ItemDaNotaFiscal[]
  tributos: TributoDaNotaFiscal[]
}

export interface PreviaDaNota extends ConteudoDaNota {
  /** Cadastro com o mesmo documento do emitente. */
  fornecedor: { id: string; nome: string; ativo: boolean } | null
  /** Preenchido se a empresa já importou esta chave. */
  notaExistente: string | null
}

/** Para que a compra foi feita. É uma intenção: não movimenta estoque nem custo (RN-30). */
export type DestinacaoDaCompra = 'estoque' | 'obra' | 'uso_consumo' | 'imobilizado' | 'outra'

export interface DestinoDaNota {
  destinacao: DestinacaoDaCompra
  /** Obrigatória quando a destinação é uma obra. */
  obraId: string | null
}

export interface ConfirmacaoDaNota extends DestinoDaNota {
  /** Categoria do fornecedor a cadastrar com os dados do emitente; null se ele já existe. */
  cadastrarFornecedor: SegmentoFornecedor | null
}

export interface NotaImportada extends ConteudoDaNota, DestinoDaNota {
  id: string
  fornecedor: { id: string; nome: string }
  obra: { id: string; codigo: string; nome: string } | null
  /** Pedido de compra que a nota atende (RN-35). */
  pedido: { id: string; numero: string } | null
  /** Nome do arquivo enviado. */
  arquivo: string
  /** Instante ISO 8601. */
  importadaEm: string
}

export interface NotaNaLista {
  id: string
  numero: string
  serie: string
  emissao: DataISO
  emitente: string
  valorTotal: Centavos
  destinacao: DestinacaoDaCompra
  obra: { codigo: string; nome: string } | null
}

export interface FiltrosDeNotas {
  destinacao: DestinacaoDaCompra | ''
  obraId: string
  /** Mês da emissão. */
  mes: Competencia | ''
}

export interface TentativaDeImportacao {
  id: string
  resultado: 'importada' | 'repetida' | 'recusada'
  /** Só nas recusadas. */
  motivo: string | null
  arquivo: string
  notaId: string | null
  autor: string
  /** Instante ISO 8601. */
  em: string
}

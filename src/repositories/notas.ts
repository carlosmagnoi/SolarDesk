import type { ItemDaNotaFiscal, NotaFiscalLida, ParticipanteDaNota, TributoDaNotaFiscal } from '@/domain/types'

/** A API e o banco usam os mesmos nomes de campo: a prévia e a nota gravada são lidas pelo mesmo código. */
export type Linha = Record<string, unknown>
type Colunas<T> = Record<keyof T, string>

const PARTICIPANTE: Colunas<ParticipanteDaNota> = {
  documento: 'documento', nome: 'nome', nomeFantasia: 'nome_fantasia', inscricaoEstadual: 'inscricao_estadual', cep: 'cep',
  endereco: 'endereco', municipio: 'municipio', uf: 'uf',
}
const VALORES = { valorDesconto: 'valor_desconto', valorFrete: 'valor_frete', valorSeguro: 'valor_seguro', valorOutras: 'valor_outras' }
export const COLUNAS_NOTA: Colunas<NotaFiscalLida> = {
  chave: 'chave', numero: 'numero', serie: 'serie', emissao: 'emissao', naturezaOperacao: 'natureza_operacao', tipoOperacao: 'tipo_operacao',
  finalidade: 'finalidade', ambiente: 'ambiente', protocolo: 'protocolo', autorizadaEm: 'autorizada_em', emitente: 'emitente', destinatario: 'destinatario',
  valorProdutos: 'valor_produtos', ...VALORES, valorTotal: 'valor_total', valorTotalReforma: 'valor_total_reforma', avisos: 'avisos',
}
export const COLUNAS_ITEM: Colunas<ItemDaNotaFiscal> = {
  numero: 'numero', codigo: 'codigo', descricao: 'descricao', ncm: 'ncm', cfop: 'cfop', cest: 'cest', unidade: 'unidade', quantidade: 'quantidade',
  valorUnitario: 'valor_unitario', valorTotal: 'valor_total', ...VALORES, compoeTotal: 'compoe_total',
}
export const COLUNAS_TRIBUTO: Colunas<TributoDaNotaFiscal> = {
  item: 'item', tributo: 'tributo', cst: 'cst', baseCalculo: 'base_calculo', aliquota: 'aliquota', valor: 'valor',
}

/** Campo que não veio vira null, nunca zero (RN-31). */
const ler = <T>(linha: Linha, colunas: Colunas<T>) =>
  Object.fromEntries(Object.entries<string>(colunas).map(([campo, coluna]) => [campo, linha[coluna] ?? null])) as T

export function lerNota(linha: Linha): NotaFiscalLida {
  const nota = ler(linha, COLUNAS_NOTA)
  return {
    ...nota,
    emitente: ler(linha.emitente as Linha, PARTICIPANTE),
    destinatario: linha.destinatario ? ler(linha.destinatario as Linha, PARTICIPANTE) : null,
  }
}
export const lerItem = (linha: Linha) => ler(linha, COLUNAS_ITEM)
export const lerTributo = (linha: Linha) => ler(linha, COLUNAS_TRIBUTO)

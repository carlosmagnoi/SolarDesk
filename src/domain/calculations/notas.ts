import type { Centavos, DestinacaoDaCompra, DestinoDaNota, NotaFiscal, SegmentoFornecedor } from '../types'
import type { Conferencia, Erros } from './cadastros'
import { somarPor } from './dinheiro'

export const notaValida = (nota: NotaFiscal) => nota.situacao === 'autorizada'

/** Nota autorizada que ainda não foi validada e, por isso, não alimenta o sistema (RN-15). */
export const aguardaConferencia = (nota: NotaFiscal) => notaValida(nota) && nota.statusValidacao !== 'validada'

/** Chave de unicidade da nota (RN-13). */
export const chaveDaNota = (nota: NotaFiscal) =>
  [nota.tipo, nota.fornecedorId ?? 'proprio', nota.serie, nota.numero].join(':')

export const rateioFecha = (nota: NotaFiscal) =>
  somarPor(nota.rateios, (rateio) => rateio.valor) === nota.valorTotal

export const valorNaObra = (nota: NotaFiscal, obraId: string): Centavos =>
  somarPor(
    nota.rateios.filter((rateio) => rateio.obraId === obraId),
    (rateio) => rateio.valor,
  )

export interface DecisaoDigitada {
  destinacao: DestinacaoDaCompra | ''
  obraId: string
  /** Categoria do fornecedor a cadastrar; vazio se não há o que cadastrar. */
  segmento: SegmentoFornecedor | ''
}

/** A obra é obrigatória só quando a compra é para uma obra (RN-30). `exigirSegmento`: o emitente ainda não é fornecedor. */
export function conferirDecisao(
  { destinacao, obraId, segmento }: DecisaoDigitada, exigirSegmento: boolean,
): Conferencia<DecisaoDigitada, DestinoDaNota & { cadastrarFornecedor: SegmentoFornecedor | null }> {
  const erros: Erros<DecisaoDigitada> = {}
  if (exigirSegmento && !segmento) erros.segmento = 'Escolha a categoria para cadastrar o fornecedor.'
  if (!destinacao) erros.destinacao = 'Escolha para que foi a compra.'
  if (destinacao === 'obra' && !obraId) erros.obraId = 'Escolha a obra.'
  return { dados: { destinacao: destinacao || 'outra', obraId: obraId || null, cadastrarFornecedor: exigirSegmento && segmento ? segmento : null }, erros }
}

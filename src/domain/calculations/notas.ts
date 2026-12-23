import type { Centavos, NotaFiscal } from '../types'
import { somarPor } from './dinheiro'

export const notaValida = (nota: NotaFiscal) => nota.situacao === 'autorizada'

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

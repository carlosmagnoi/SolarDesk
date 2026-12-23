import type { Centavos, DataISO, OrigemTitulo, Periodo, TituloFinanceiro } from '../types'
import { noPeriodo } from './datas'
import { somar, somarPor, subtrair } from './dinheiro'

export type SituacaoTitulo = 'quitado' | 'vencido' | 'a_vencer'

/** Chave de unicidade do título (RN-13). */
export const chaveDoTitulo = (titulo: TituloFinanceiro) =>
  [titulo.tipo, titulo.origem.tipo, titulo.origem.id, titulo.parcela].join(':')

/** Saldo do título considerando só as baixas até a data de referência. */
export const saldoEmAberto = (titulo: TituloFinanceiro, referencia: DataISO): Centavos =>
  subtrair(
    titulo.valor,
    somarPor(
      titulo.baixas.filter((baixa) => baixa.data <= referencia),
      (baixa) => baixa.valor,
    ),
  )

export function situacaoDoTitulo(titulo: TituloFinanceiro, referencia: DataISO): SituacaoTitulo {
  if (saldoEmAberto(titulo, referencia) <= 0) return 'quitado'
  return titulo.vencimento < referencia ? 'vencido' : 'a_vencer'
}

export interface PosicaoEmAberto {
  total: Centavos
  vencido: Centavos
  quantidade: number
}

export function posicaoEmAberto(
  titulos: TituloFinanceiro[],
  tipo: TituloFinanceiro['tipo'],
  referencia: DataISO,
): PosicaoEmAberto {
  const abertos = titulos.filter(
    (titulo) => titulo.tipo === tipo && situacaoDoTitulo(titulo, referencia) !== 'quitado',
  )
  const saldo = (titulo: TituloFinanceiro) => saldoEmAberto(titulo, referencia)
  return {
    total: somarPor(abertos, saldo),
    vencido: somarPor(
      abertos.filter((titulo) => situacaoDoTitulo(titulo, referencia) === 'vencido'),
      saldo,
    ),
    quantidade: abertos.length,
  }
}

/** Soma das baixas no período, pela data em que o dinheiro se moveu (RN-08). */
export function totalBaixado(
  titulos: TituloFinanceiro[],
  tipo: TituloFinanceiro['tipo'],
  periodo: Periodo,
  origem?: OrigemTitulo,
): Centavos {
  return somar(
    titulos
      .filter((titulo) => titulo.tipo === tipo && (!origem || titulo.origem.tipo === origem))
      .flatMap((titulo) => titulo.baixas)
      .filter((baixa) => noPeriodo(baixa.data, periodo))
      .map((baixa) => baixa.valor),
  )
}

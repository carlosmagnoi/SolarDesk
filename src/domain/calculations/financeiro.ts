import type {
  Centavos, ChamadoPosObra, DataISO, Despesa, NotaFiscal, OrigemTitulo, Periodo, TituloFinanceiro,
} from '../types'
import { noPeriodo } from './datas'
import { ratear, somar, somarPor, subtrair, ZERO } from './dinheiro'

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

export interface OrigensDosTitulos {
  notas: NotaFiscal[]
  despesas: Despesa[]
  chamados: ChamadoPosObra[]
}

/**
 * Parte de cada título que cabe à obra (RN-17). A nota segue seu rateio; despesa direta e
 * chamado pertencem a uma única obra. Folha e tributo são da empresa e não entram.
 */
export function titulosDaObra(titulos: TituloFinanceiro[], obraId: string, origens: OrigensDosTitulos): TituloFinanceiro[] {
  const rateios = new Map(origens.notas.map((nota) => [nota.id, nota.rateios]))
  const inteiros = new Set([
    ...origens.despesas.filter((despesa) => despesa.obraId === obraId).map((despesa) => `despesa:${despesa.id}`),
    ...origens.chamados
      .filter((chamado) => chamado.obraId === obraId)
      .flatMap((chamado) => chamado.custos.map((custo) => `chamado:${custo.id}`)),
  ])

  return titulos.flatMap((titulo) => {
    const { tipo, id } = titulo.origem
    if (inteiros.has(`${tipo}:${id}`)) return [titulo]
    const destinos = tipo === 'nota_fiscal' ? rateios.get(id) : undefined
    if (!destinos?.some((destino) => destino.obraId === obraId)) return []

    const pesos = destinos.map((destino) => destino.valor)
    const parte = (valor: Centavos) =>
      somar(ratear(valor, pesos).filter((_, indice) => destinos[indice]?.obraId === obraId))
    // As baixas são rateadas pelo acumulado: título quitado na empresa fica quitado também na obra.
    let acumulado = ZERO
    const baixas = titulo.baixas.map((baixa) => {
      const anterior = parte(acumulado)
      acumulado = somar([acumulado, baixa.valor])
      return { ...baixa, valor: subtrair(parte(acumulado), anterior) }
    })
    return [{ ...titulo, valor: parte(titulo.valor), baixas }]
  })
}

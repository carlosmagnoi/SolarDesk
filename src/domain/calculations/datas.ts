import type { Competencia, DataISO, Periodo } from '../types'

export const competenciaDe = (data: DataISO): Competencia => data.slice(0, 7)

export const noPeriodo = (data: DataISO, { inicio, fim }: Periodo) => data >= inicio && data <= fim

export function somarDias(data: DataISO, dias: number): DataISO {
  const instante = new Date(`${data}T00:00:00Z`)
  instante.setUTCDate(instante.getUTCDate() + dias)
  return instante.toISOString().slice(0, 10)
}

export const diasEntre = (de: DataISO, ate: DataISO) =>
  Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000)

export function somarMeses(competencia: Competencia, meses: number): Competencia {
  const [ano, mes] = competencia.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(ano, mes - 1 + meses, 1)).toISOString().slice(0, 7)
}

export function periodoDaCompetencia(competencia: Competencia): Periodo {
  return {
    inicio: `${competencia}-01`,
    fim: somarDias(`${somarMeses(competencia, 1)}-01`, -1),
  }
}

/** Últimos `meses` meses, contando o mês da referência e terminando nela. */
export function ultimosMeses(referencia: DataISO, meses: number): Periodo {
  return { inicio: `${somarMeses(competenciaDe(referencia), 1 - meses)}-01`, fim: referencia }
}

export function competenciasDoPeriodo({ inicio, fim }: Periodo): Competencia[] {
  const ultima = competenciaDe(fim)
  const lista: Competencia[] = []
  for (let atual = competenciaDe(inicio); atual <= ultima; atual = somarMeses(atual, 1)) lista.push(atual)
  return lista
}

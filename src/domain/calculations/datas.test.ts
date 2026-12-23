import { expect, it } from 'vitest'
import { competenciasDoPeriodo, noPeriodo, periodoDaCompetencia, somarDias, somarMeses, ultimosMeses } from './datas'

it('atravessa a virada de ano e meses de tamanhos diferentes', () => {
  expect(somarDias('2025-12-31', 1)).toBe('2026-01-01')
  expect(somarMeses('2026-01', -1)).toBe('2025-12')
  expect(periodoDaCompetencia('2028-02')).toEqual({ inicio: '2028-02-01', fim: '2028-02-29' })
})

it('conta o mês de referência entre os últimos meses', () => {
  const periodo = ultimosMeses('2026-02-15', 3)
  expect(periodo).toEqual({ inicio: '2025-12-01', fim: '2026-02-15' })
  expect(competenciasDoPeriodo(periodo)).toEqual(['2025-12', '2026-01', '2026-02'])
})

it('inclui as duas pontas do período', () => {
  const periodo = { inicio: '2026-01-01', fim: '2026-01-31' }
  expect(['2025-12-31', '2026-01-01', '2026-01-31', '2026-02-01'].map((data) => noPeriodo(data, periodo))).toEqual([
    false, true, true, false,
  ])
})

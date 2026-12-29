import { expect, it } from 'vitest'
import { formatarData, formatarMesCurto, formatarMoeda, formatarPercentual, formatarPotencia } from './formatar'

const normal = (texto: string) => texto.replace(/\s/g, ' ')

it('formata em português do Brasil', () => {
  expect(normal(formatarMoeda(123_456_789))).toBe('R$ 1.234.567,89')
  expect(normal(formatarMoeda(-5))).toBe('-R$ 0,05')
  expect(normal(formatarMoeda(-0))).toBe('R$ 0,00')
  expect(formatarPercentual(901)).toBe('9,0%')
  expect(formatarPotencia(56_160)).toBe('56,16 kWp')
})

it('mostra ausência em vez de zero e não desloca datas pelo fuso', () => {
  expect(formatarPercentual(null)).toBe('—')
  expect(formatarData(null)).toBe('—')
  expect(formatarData('2026-01-01')).toBe('01/01/2026')
  expect(formatarMesCurto('2026-01')).toBe('jan/26')
})

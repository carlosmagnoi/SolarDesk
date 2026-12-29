import { expect, it } from 'vitest'
import { formatarData, formatarDecimal, formatarMesCurto, formatarMoeda, formatarPercentual, formatarPotencia } from './formatar'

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

it('RN-31: decimal em texto mantém todas as casas', () => {
  expect(formatarDecimal('1234567.3333333333')).toBe('1.234.567,3333333333')
  expect(formatarDecimal('3.0000')).toBe('3')
  expect(formatarDecimal('4.5000000000', 2)).toBe('4,50')
  expect(formatarDecimal('0.0001')).toBe('0,0001')
})

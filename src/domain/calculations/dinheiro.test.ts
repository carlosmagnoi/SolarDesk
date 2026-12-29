import { describe, expect, it } from 'vitest'
import casos from '../../../contratos/dinheiro.json'
import { aplicarPercentual, centavos, milesimos, pontosBase, ratear, razao, somar, valorDaQuantidade } from './dinheiro'

describe('RN-10: precisão monetária', () => {
  it('soma sem o erro de ponto flutuante', () => {
    expect(somar([centavos(10), centavos(20)])).toBe(30)
  })

  it('recusa frações de centavo e valores fora do intervalo seguro', () => {
    expect(() => centavos(10.5)).toThrow(RangeError)
    expect(() => centavos(Number.NaN)).toThrow(RangeError)
    expect(() => centavos(2 ** 53)).toThrow(RangeError)
  })

  it('arredonda meio centavo para longe do zero', () => {
    expect(aplicarPercentual(centavos(50), pontosBase(100))).toBe(1)
    expect(aplicarPercentual(centavos(-50), pontosBase(100))).toBe(-1)
    expect(aplicarPercentual(centavos(49), pontosBase(100))).toBe(0)
  })

  it('mantém exatidão quando o produto passa do inteiro seguro', () => {
    expect(valorDaQuantidade(milesimos(9_000_000_000), centavos(900_000_001))).toBe(8_100_000_009_000_000)
  })

  it('não define razão sem total positivo', () => {
    expect(razao(centavos(10), centavos(0))).toBeNull()
    expect(razao(centavos(-25), centavos(100))).toBe(-2500)
  })
})

describe('RN-04: rateio', () => {
  it('entrega o centavo que sobra ao primeiro em caso de empate', () => {
    expect(ratear(centavos(100), [1, 1, 1])).toEqual([34, 33, 33])
  })

  it('dá a sobra à maior fração', () => {
    expect(ratear(centavos(10), [1, 5])).toEqual([2, 8])
  })

  it('conserva o total para muitos valores e pesos', () => {
    for (let total = -500; total <= 500; total += 7) {
      for (const pesos of [[1, 2, 3], [7, 11, 13, 17], [0, 1, 0, 6], [999_999_999, 1]]) {
        expect(somar(ratear(centavos(total), pesos))).toBe(total)
      }
    }
  })

  it('recusa pesos inválidos', () => {
    expect(() => ratear(centavos(10), [])).toThrow(RangeError)
    expect(() => ratear(centavos(10), [0, 0])).toThrow(RangeError)
    expect(() => ratear(centavos(10), [1, -1])).toThrow(RangeError)
  })
})

/** Os mesmos casos rodam em backend/tests/test_dinheiro.py. */
describe('RN-04 e RN-10: mesmos resultados do Python', () => {
  it.each(casos.valorDaQuantidade)('quantidade: %o', ({ quantidade, unitario, esperado }) => {
    expect(valorDaQuantidade(milesimos(quantidade), centavos(unitario))).toBe(esperado)
  })
  it.each(casos.aplicarPercentual)('percentual: %o', ({ valor, percentual, esperado }) => {
    expect(aplicarPercentual(centavos(valor), pontosBase(percentual))).toBe(esperado)
  })
  it.each(casos.razao)('razão: %o', ({ parte, total, esperado }) => {
    expect(razao(centavos(parte), centavos(total))).toBe(esperado)
  })
  it.each(casos.ratear)('rateio: %o', ({ total, pesos, esperado }) => {
    expect(ratear(centavos(total), pesos)).toEqual(esperado)
  })
})

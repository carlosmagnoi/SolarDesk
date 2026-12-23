import type { Centavos, Milesimos, PontosBase } from '../types'

function inteiroSeguro(valor: number, nome: string): number {
  if (!Number.isSafeInteger(valor)) throw new RangeError(`${nome} deve ser um inteiro seguro: ${valor}`)
  return valor
}

export const centavos = (valor: number) => inteiroSeguro(valor, 'Centavos') as Centavos
export const milesimos = (valor: number) => inteiroSeguro(valor, 'Milésimos') as Milesimos
export const pontosBase = (valor: number) => inteiroSeguro(valor, 'Pontos-base') as PontosBase

export const ZERO = centavos(0)

/** a × b ÷ divisor, arredondado uma única vez; meio se afasta do zero (RN-10). */
function multiplicarDividir(a: number, b: number, divisor: number): number {
  if (divisor === 0) throw new RangeError('Divisão por zero')
  let numerador = BigInt(a) * BigInt(b)
  let denominador = BigInt(divisor)
  if (denominador < 0n) {
    numerador = -numerador
    denominador = -denominador
  }
  const negativo = numerador < 0n
  const absoluto = negativo ? -numerador : numerador
  const arredondado = (absoluto * 2n + denominador) / (denominador * 2n)
  return Number(negativo ? -arredondado : arredondado)
}

export function somar(valores: Iterable<Centavos>): Centavos {
  let total = 0
  for (const valor of valores) total += valor
  return centavos(total)
}

export function somarPor<T>(itens: Iterable<T>, valor: (item: T) => Centavos): Centavos {
  let total = 0
  for (const item of itens) total += valor(item)
  return centavos(total)
}

export const subtrair = (de: Centavos, ...valores: Centavos[]) => centavos(de - somar(valores))
export const negar = (valor: Centavos) => centavos(0 - valor)
export const naoNegativo = (valor: Centavos) => centavos(Math.max(0, valor))

export const valorDaQuantidade = (quantidade: Milesimos, unitario: Centavos) =>
  centavos(multiplicarDividir(quantidade, unitario, 1000))

export const aplicarPercentual = (valor: Centavos, percentual: PontosBase) =>
  centavos(multiplicarDividir(valor, percentual, 10_000))

/** Parte ÷ total. Sem total positivo a razão é indefinida. */
export function razao(parte: Centavos, total: Centavos): PontosBase | null {
  return total > 0 ? pontosBase(multiplicarDividir(parte, 10_000, total)) : null
}

/** Divide sem perder nem criar centavos, pelo método dos maiores restos (RN-04). */
export function ratear(total: Centavos, pesos: readonly number[]): Centavos[] {
  if (pesos.some((peso) => !Number.isSafeInteger(peso) || peso < 0)) {
    throw new RangeError('Pesos devem ser inteiros não negativos')
  }
  const somaPesos = pesos.reduce((soma, peso) => soma + BigInt(peso), 0n)
  if (somaPesos === 0n) throw new RangeError('A soma dos pesos deve ser positiva')

  const sinal = total < 0 ? -1 : 1
  const absoluto = BigInt(Math.abs(total))
  const partes = pesos.map((peso, indice) => {
    const produto = absoluto * BigInt(peso)
    return { indice, valor: Number(produto / somaPesos), resto: produto % somaPesos }
  })
  const sobra = Math.abs(total) - partes.reduce((soma, parte) => soma + parte.valor, 0)
  const porResto = [...partes].sort((a, b) =>
    a.resto === b.resto ? a.indice - b.indice : a.resto > b.resto ? -1 : 1,
  )
  for (const parte of porResto.slice(0, sobra)) parte.valor += 1
  return partes.map((parte) => centavos(parte.valor === 0 ? 0 : parte.valor * sinal))
}

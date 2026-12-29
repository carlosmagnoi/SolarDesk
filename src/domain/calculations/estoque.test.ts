import { expect, it } from 'vitest'
import type { MovimentoEstoque } from '../types'
import { centavos, milesimos } from './dinheiro'
import { consumoDaObra } from './estoque'

const movimento = (id: string, tipo: MovimentoEstoque['tipo'], quantidade: number, custo: number, obraId: string | null = 'o1'): MovimentoEstoque => ({
  id, empresaId: 'e', materialId: 'm1', tipo, data: '2026-01-10', quantidade: milesimos(quantidade * 1000), custoUnitario: centavos(custo), obraId, pedidoId: null, notaFiscalId: null,
})

it('RN-03: consumo da obra é saída menos devolução; compra e outras obras ficam de fora', () => {
  const movimentos = [
    movimento('1', 'entrada', 50, 100, null), movimento('2', 'saida_obra', 10, 100), movimento('3', 'devolucao_obra', 2, 100),
    movimento('4', 'saida_obra', 5, 100, 'o2'),
  ]
  expect(consumoDaObra('o1', movimentos)).toEqual([{ materialId: 'm1', quantidade: 8000, valor: 800 }])
  expect(consumoDaObra('sem-movimento', movimentos)).toEqual([])
})

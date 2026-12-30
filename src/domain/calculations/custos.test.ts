import { describe, expect, it } from 'vitest'
import type { ItemOrcamento, MovimentoEstoque, PedidoCompra } from '../types'
import { calcularCustosDaObra, consolidarCustos, type FontesDeCusto } from './custos'
import { centavos, milesimos } from './dinheiro'

const movimento = (id: string, tipo: MovimentoEstoque['tipo'], quantidade: number): MovimentoEstoque => ({
  id, empresaId: 'e', materialId: 'm', tipo, data: '2026-01-10', quantidade: milesimos(quantidade * 1000),
  custoUnitario: centavos(1000), obraId: tipo === 'entrada' ? null : 'o1', pedidoId: tipo === 'entrada' ? null : 'p1',
  notaFiscalId: null,
})
const fontes = (parcial: Partial<FontesDeCusto>): FontesDeCusto => ({
  movimentos: [], apontamentos: [], despesas: [], chamados: [], ...parcial,
})
const pedido = (status: PedidoCompra['status']): PedidoCompra => ({
  id: 'p1', empresaId: 'e', numero: '1', fornecedorId: 'f', obraId: 'o1', categoria: 'materiais',
  data: '2026-01-01', valor: centavos(10_000), status,
})
const orcamento: ItemOrcamento[] = [
  { id: 'i', empresaId: 'e', obraId: 'o1', categoria: 'materiais', valorPrevisto: centavos(9_000) },
]

describe('RN-03: compra não é consumo', () => {
  it('não gera custo na entrada do estoque', () => {
    expect(consolidarCustos(fontes({ movimentos: [movimento('a', 'entrada', 10)] }))).toEqual([])
  })

  it('gera custo na saída e desconta a devolução', () => {
    const lancamentos = consolidarCustos(
      fontes({ movimentos: [movimento('a', 'saida_obra', 5), movimento('b', 'devolucao_obra', 2)] }),
    )
    expect(lancamentos.map((item) => item.valor)).toEqual([5_000, -2_000])
  })
})

describe('RN-13: duplicidade', () => {
  it('recusa o mesmo documento duas vezes', () => {
    const repetido = movimento('a', 'saida_obra', 1)
    expect(() => consolidarCustos(fontes({ movimentos: [repetido, repetido] }))).toThrow('duplicado')
  })
})

describe('RN-01: despesas', () => {
  const despesa = { empresaId: 'e', descricao: '', data: '2026-01-01', valor: centavos(100), pedidoId: null }

  it('deixa a despesa operacional fora das obras', () => {
    const lancamentos = consolidarCustos(
      fontes({ despesas: [{ ...despesa, id: 'd', categoria: 'administrativa', obraId: null }] }),
    )
    expect(lancamentos).toEqual([])
  })

  it('recusa despesa de obra com categoria operacional', () => {
    expect(() =>
      consolidarCustos(fontes({ despesas: [{ ...despesa, id: 'd', categoria: 'comercial', obraId: 'o1' }] })),
    ).toThrow('categoria operacional')
  })
})

describe('RN-05: pós-obra', () => {
  it('lança o custo na obra original', () => {
    const [lancamento] = consolidarCustos(
      fontes({
        chamados: [{
          id: 'c', empresaId: 'e', obraId: 'o1', tipo: 'garantia', descricao: '', abertura: '2026-05-01', status: 'aberto',
          custos: [{ id: 'c1', descricao: '', data: '2026-05-02', valor: centavos(700) }],
        }],
      }),
    )
    expect(lancamento).toMatchObject({ obraId: 'o1', categoria: 'pos_obra', valor: 700 })
  })
})

describe('RN-02: estágios de custo', () => {
  const calcular = (status: PedidoCompra['status'], consumido: number) =>
    calcularCustosDaObra('o1', {
      orcamento, pedidos: [pedido(status)],
      lancamentos: consumido ? consolidarCustos(fontes({ movimentos: [movimento('a', 'saida_obra', consumido)] })) : [],
    })

  it('transfere do comprometido para o realizado sem contar duas vezes', () => {
    expect(calcular('aprovado', 0)).toMatchObject({ realizado: 0, comprometido: 10_000, assumido: 10_000 })
    expect(calcular('aprovado', 4)).toMatchObject({ realizado: 4_000, comprometido: 6_000, assumido: 10_000 })
  })

  it('não deixa o compromisso negativo quando o consumo passa do pedido', () => {
    expect(calcular('aprovado', 12)).toMatchObject({ realizado: 12_000, comprometido: 0 })
  })

  it('ignora pedidos em rascunho e cancelados', () => {
    for (const status of ['rascunho', 'cancelado'] as const) {
      expect(calcular(status, 0)).toMatchObject({ comprometido: 0, aguardandoCusto: 0, assumido: 0 })
    }
  })

  it('encerrar tira do comprometido, mas o valor continua na obra até virar custo', () => {
    expect(calcular('encerrado', 0)).toMatchObject({ comprometido: 0, aguardandoCusto: 10_000, realizado: 0, assumido: 10_000, acimaDoOrcamento: true })
    // O que já virou custo não conta de novo.
    expect(calcular('encerrado', 4)).toMatchObject({ aguardandoCusto: 6_000, realizado: 4_000, assumido: 10_000 })
    expect(calcular('encerrado', 12)).toMatchObject({ aguardandoCusto: 0, realizado: 12_000, assumido: 12_000 })
  })

  it('avisa antes do gasto quando o assumido passa do previsto', () => {
    expect(calcular('aprovado', 0)).toMatchObject({ acimaDoOrcamento: true, saldo: -1_000 })
    expect(calcular('cancelado', 9).acimaDoOrcamento).toBe(false)
  })
})

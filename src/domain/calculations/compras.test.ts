import { describe, expect, it } from 'vitest'
import type { FichaPedido, StatusPedido } from '../types'
import {
  campoDoItem, conferirNotas, conferirPedido, digitarPedido, itemVazio, mudancasPossiveis, type PedidoDigitado, previsaoVencida, totaisDigitados, totaisDoPedido,
} from './compras'
import { calcularCustosDaObra } from './custos'
import { centavos } from './dinheiro'

const digitado = (mudancas: Partial<PedidoDigitado> = {}): PedidoDigitado => ({
  fornecedorId: 'f1', destinacao: 'obra', obraId: 'o1', categoria: 'materiais', dataPedido: '2026-03-01', previsaoEntrega: '', condicoesPagamento: ' 28 dias ', observacoes: '',
  valorFrete: '150', valorOutras: '', valorDesconto: '10,50', itens: [{ ...itemVazio('a'), descricao: ' Cabo ', unidade: 'm', quantidade: '100,5', valorUnitario: '6,55' }], ...mudancas,
})

describe('RN-34: total do pedido', () => {
  it('soma itens, frete e outras cobranças, tira o desconto e arredonda cada item uma vez', () => {
    const { dados, erros } = conferirPedido(digitado())
    expect(erros).toEqual({})
    expect(dados).toMatchObject({ obraId: 'o1', previsaoEntrega: null, condicoesPagamento: '28 dias', valorFrete: 15_000, valorOutras: 0, valorDesconto: 1_050 })
    expect(dados.itens).toEqual([{ materialId: null, descricao: 'Cabo', unidade: 'm', quantidade: 100_500, valorUnitario: 655 }])
    // 100,5 × 6,55 = 658,275
    expect(totaisDoPedido(dados)).toEqual({ valorItens: 65_828, valorTotal: 79_778 })
    expect(totaisDigitados(digitado())).toEqual({ valorItens: 65_828, valorTotal: 79_778, completo: true })
  })

  it('durante a digitação, o que falta fica fora e o total diz que é parcial', () => {
    const itens = [...digitado().itens, itemVazio('b')]
    expect(totaisDigitados(digitado({ itens }))).toEqual({ valorItens: 65_828, valorTotal: 79_778, completo: false })
    expect(totaisDigitados(digitado({ valorFrete: 'x' })).completo).toBe(false)
  })

  it('a ficha gravada volta ao formulário sem perder nada', () => {
    const { dados } = conferirPedido(digitado({ previsaoEntrega: '2026-03-10' }))
    expect(conferirPedido(digitarPedido(dados)).dados).toEqual(dados)
  })

  it('aponta cada campo que falta, inclusive o de cada item', () => {
    const vazio = digitado({ fornecedorId: '', destinacao: '', categoria: '', dataPedido: '', itens: [itemVazio('a')] })
    expect(Object.keys(conferirPedido({ ...vazio, itens: [{ ...itemVazio('a'), unidade: '' }] }).erros).sort()).toEqual(
      ['categoria', 'dataPedido', 'destinacao', 'fornecedorId', ...(['descricao', 'quantidade', 'unidade', 'valorUnitario'] as const).map((campo) => campoDoItem('a', campo))].sort())
    expect(conferirPedido(digitado({ obraId: '' })).erros).toEqual({ obraId: 'Escolha a obra.' })
    expect(conferirPedido(digitado({ previsaoEntrega: '2026-02-28' })).erros).toHaveProperty('previsaoEntrega')
    expect(conferirPedido(digitado({ itens: [] })).erros).toHaveProperty('itens')
    expect(conferirPedido(digitado({ valorDesconto: '9.999,00' })).erros).toHaveProperty('valorDesconto')
  })

  it('a obra só acompanha a compra destinada a ela', () => {
    expect(conferirPedido(digitado({ destinacao: 'estoque' })).dados.obraId).toBeNull()
  })

  it.each(['0', '-1', 'x', '1,2345', '1.000.001'])('recusa a quantidade %s', (quantidade) => {
    expect(conferirPedido(digitado({ itens: [{ ...digitado().itens[0]!, quantidade }] })).erros).toHaveProperty([campoDoItem('a', 'quantidade')])
  })
})

describe('RN-33: situação do pedido', () => {
  const acoes = (status: StatusPedido, aprovar: boolean, temNotas = false, editar = true) =>
    mudancasPossiveis(status, { editar, aprovar }, temNotas).map(({ mudanca }) => mudanca)

  it('a direção aprova e desfaz; quem compra só cancela o rascunho e encerra', () => {
    expect([acoes('rascunho', true), acoes('aprovado', true), acoes('encerrado', true), acoes('cancelado', true)])
      .toEqual([['aprovar', 'cancelar'], ['encerrar', 'devolver', 'cancelar'], ['reabrir'], []])
    expect([acoes('rascunho', false), acoes('aprovado', false), acoes('encerrado', false)]).toEqual([['cancelar'], ['encerrar'], []])
    expect(acoes('rascunho', false, false, false)).toEqual([])
  })

  it('com nota vinculada, o pedido só pode ser encerrado', () => {
    expect(acoes('aprovado', true, true)).toEqual(['encerrar'])
  })

  it('a previsão só vence enquanto o pedido está aprovado', () => {
    expect(previsaoVencida({ status: 'aprovado', previsaoEntrega: '2026-03-01' }, '2026-03-02')).toBe(true)
    expect(previsaoVencida({ status: 'aprovado', previsaoEntrega: '2026-03-02' }, '2026-03-02')).toBe(false)
    expect(previsaoVencida({ status: 'encerrado', previsaoEntrega: '2026-03-01' }, '2026-03-02')).toBe(false)
    expect(previsaoVencida({ status: 'aprovado', previsaoEntrega: null }, '2026-03-02')).toBe(false)
  })
})

it('RN-35: compara o total das notas com o do pedido', () => {
  const nota = (valor: number) => ({ valorTotal: centavos(valor) })
  expect(conferirNotas(centavos(100), [])).toEqual({ faturado: 0, diferenca: 100, situacao: 'sem_notas' })
  expect(conferirNotas(centavos(100), [nota(60)])).toEqual({ faturado: 60, diferenca: 40, situacao: 'parcial' })
  expect(conferirNotas(centavos(100), [nota(60), nota(40)])).toEqual({ faturado: 100, diferenca: 0, situacao: 'igual' })
  expect(conferirNotas(centavos(100), [nota(101)])).toEqual({ faturado: 101, diferenca: -1, situacao: 'acima' })
})

it('RN-02 e RN-29: pedido compromete só a própria obra e, sem orçamento por itens, não acusa estouro', () => {
  const pedido = (id: string, obraId: string | null, status: StatusPedido) =>
    ({ id, empresaId: 'e', numero: id, fornecedorId: 'f', obraId, categoria: 'materiais' as FichaPedido['categoria'], data: '2026-01-01', valor: centavos(10), status })
  const pedidos = [pedido('a', 'o', 'aprovado'), pedido('b', null, 'aprovado'), pedido('c', 'outra', 'aprovado'), pedido('d', 'o', 'rascunho'), pedido('f', 'o', 'encerrado')]
  expect(calcularCustosDaObra('o', { orcamento: [], pedidos, lancamentos: [] })).toMatchObject({ comprometido: 10, realizado: 0, acimaDoOrcamento: false })
})

import { describe, expect, it, vi } from 'vitest'
import { centavos, milesimos } from '@/domain/calculations/dinheiro'
import type { FichaPedido } from '@/domain/types'
import { MENSAGENS } from '@/modules/acesso/mensagens'
import { RECUSAS_DO_PEDIDO } from '../erros'
import { criarCliente } from './cliente'
import { criarPedidosSupabase } from './pedidos'

const EMPRESA = 'emp-1'
const ID = '00000000-0000-4000-8000-000000000001'
const repositorio = () => criarPedidosSupabase(async () => criarCliente({ url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' }), EMPRESA)
const ficha: FichaPedido = {
  fornecedorId: 'f1', destinacao: 'estoque', obraId: null, categoria: 'materiais', dataPedido: '2026-03-01', previsaoEntrega: null, condicoesPagamento: '', observacoes: 'Urgente',
  valorFrete: centavos(10), valorOutras: centavos(0), valorDesconto: centavos(5), itens: [{ materialId: 'm1', descricao: 'Cabo', unidade: 'm', quantidade: milesimos(1500), valorUnitario: centavos(333) }],
}

function simularApi(corpo: unknown, status = 200) {
  const pedidos: { url: URL; corpo: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (endereco: string | URL, opcoes: RequestInit = {}) => {
    pedidos.push({ url: new URL(endereco), corpo: opcoes.body ? JSON.parse(opcoes.body as string) as unknown : null })
    return new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json', 'content-range': '0-0/1' } })
  }))
  return pedidos
}

describe('leitura', () => {
  it('monta o pedido com itens, notas e histórico em uma só leitura da empresa', async () => {
    const pedidos = simularApi([{
      id: ID, numero: 'PC-2026-001', status: 'aprovado', versao: 3, destinacao: 'estoque', categoria: 'materiais', data_pedido: '2026-03-01', previsao_entrega: null,
      condicoes_pagamento: null, observacoes: 'Urgente', valor_itens: 500, valor_frete: 10, valor_outras: 0, valor_desconto: 5, valor_total: 505,
      fornecedores: { id: 'f1', nome: 'Um' }, obras: null,
      pedidos_compra_itens: [{ material_id: 'm1', descricao: 'Cabo', unidade: 'm', quantidade: 1500, valor_unitario: 333 }],
      pedidos_compra_historico: [
        { id: 'h2', evento: 'status', de: 'rascunho', para: 'aprovado', detalhe: null, valor_total: 505, autor: 'P', criado_em: 'x' },
        { id: 'h1', evento: 'nota_vinculada', de: null, para: null, detalhe: '9001', valor_total: 505, autor: 'P', criado_em: 'x' },
      ],
      notas_fiscais: [{ id: 'n1', numero: '9001', emissao: '2026-03-02', valor_total: 505, ambiente: 'producao', destinacao: 'estoque', obra_id: null }],
    }])
    expect(await repositorio().obter(ID)).toEqual({
      id: ID, numero: 'PC-2026-001', status: 'aprovado', versao: 3, ficha, fornecedor: { id: 'f1', nome: 'Um' }, obra: null, valorItens: 500, valorTotal: 505,
      notas: [{ id: 'n1', numero: '9001', emissao: '2026-03-02', valorTotal: 505, ambiente: 'producao', destinacao: 'estoque', obraId: null }],
      historico: [
        { id: 'h2', tipo: 'status', de: 'rascunho', para: 'aprovado', motivo: '', valorTotal: 505, autor: 'P', em: 'x' },
        { id: 'h1', tipo: 'nota_vinculada', nota: '9001', valorTotal: 505, autor: 'P', em: 'x' },
      ],
    })
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]?.url.searchParams.get('empresa_id')).toBe(`eq.${EMPRESA}`)
    expect(await repositorio().obter('novo')).toBeNull()
    expect(pedidos).toHaveLength(1)
  })

  it('a lista filtra por situação e fornecedor e ignora identificador inválido', async () => {
    const pedidos = simularApi([])
    await repositorio().pagina({ termo: 'PC 12%', filtros: { status: 'aprovado', fornecedorId: ID, obraId: 'x' }, pagina: 2, porPagina: 20 })
    const { searchParams } = pedidos[0]!.url
    expect([searchParams.get('empresa_id'), searchParams.get('status'), searchParams.get('fornecedor_id'), searchParams.get('obra_id'), searchParams.get('offset')])
      .toEqual([`eq.${EMPRESA}`, 'eq.aprovado', `eq.${ID}`, null, '20'])
    expect(searchParams.getAll('busca')).toEqual(['ilike.%pc%', 'ilike.%12\\%%'])
  })

  it('RN-35: só oferece notas de venda do fornecedor ainda sem pedido', async () => {
    const pedidos = simularApi([])
    await repositorio().notasParaVincular('f1')
    const { searchParams } = pedidos[0]!.url
    expect(['fornecedor_id', 'pedido_id', 'tipo_operacao', 'ambiente', 'finalidade'].map((nome) => searchParams.get(nome))).toEqual(['eq.f1', 'is.null', 'eq.saida', 'eq.producao', 'in.(1,2)'])
  })
})

describe('gravação', () => {
  it('RN-33: envia a versão vista e não envia total nem situação', async () => {
    const pedidos = simularApi(ID)
    expect(await repositorio().criar(ficha, 'envio-1')).toBe(ID)
    await repositorio().atualizar({ id: ID, versao: 4 }, ficha)
    await repositorio().mudar({ id: ID, versao: 5 }, 'cancelado', 'Desistência')
    await repositorio().vincularNota('n1', null)
    expect(pedidos[0]?.corpo).toEqual({
      p_empresa: EMPRESA, p_pedido: null, p_versao: null,
      p_ficha: {
        fornecedor_id: 'f1', destinacao: 'estoque', obra_id: null, categoria: 'materiais', data_pedido: '2026-03-01', previsao_entrega: null, condicoes_pagamento: null, observacoes: 'Urgente',
        valor_frete: 10, valor_outras: 0, valor_desconto: 5, envio: 'envio-1',
      },
      p_itens: [{ material_id: 'm1', descricao: 'Cabo', unidade: 'm', quantidade: 1500, valor_unitario: 333 }],
    })
    expect(pedidos.slice(1).map(({ corpo }) => corpo)).toMatchObject([
      { p_pedido: ID, p_versao: 4 }, { p_pedido: ID, p_versao: 5, p_status: 'cancelado', p_motivo: 'Desistência' }, { p_nota: 'n1', p_pedido: null }])
  })

  it.each(RECUSAS_DO_PEDIDO)('a recusa %s do banco chega com o seu motivo e tem mensagem', async (motivo) => {
    simularApi({ code: 'P0001', message: 'x', hint: motivo, details: null }, 400)
    await expect(repositorio().mudar({ id: ID, versao: 1 }, 'aprovado', '')).rejects.toMatchObject({ motivo })
    expect(MENSAGENS[motivo]).toBeTruthy()
  })
})

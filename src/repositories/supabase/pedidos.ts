import { palavrasDaBusca } from '@/domain/calculations/cadastros'
import type { CompraDoMaterial, EventoDoPedido, FichaPedido, NotaDoPedido, PedidoDetalhado, PedidoNaLista } from '@/domain/types'
import type { RepositorioDePedidos } from '../contratos'
import { comoTexto, criarChamadas, naPaginaExistente, RECUSAS, UUID } from './chamadas'
import type { ClienteSupabase } from './cliente'

const COMPRAS_POR_MATERIAL = 10
const NOTAS_PARA_ESCOLHER = 100

interface LinhaDaLista {
  id: string; numero: string; status: PedidoNaLista['status']; destinacao: PedidoNaLista['destinacao']; data_pedido: string; previsao_entrega: string | null
  valor_total: PedidoNaLista['valorTotal']; fornecedores: { nome: string }; obras: { codigo: string; nome: string } | null
}
interface LinhaNota {
  id: string; numero: string; emissao: string; valor_total: NotaDoPedido['valorTotal']
  ambiente: NotaDoPedido['ambiente']; destinacao: NotaDoPedido['destinacao']; obra_id: string | null
}
const COLUNAS_DA_NOTA = 'id, numero, emissao, valor_total, ambiente, destinacao, obra_id'
interface LinhaEvento {
  id: string; evento: EventoDoPedido['tipo']; de: string | null; para: string | null; detalhe: string | null; valor_total: EventoDoPedido['valorTotal']; autor: string; criado_em: string
}
interface LinhaPedido {
  id: string; numero: string; status: PedidoDetalhado['status']; versao: number
  destinacao: FichaPedido['destinacao']; categoria: FichaPedido['categoria']; data_pedido: string; previsao_entrega: string | null
  condicoes_pagamento: string | null; observacoes: string | null
  valor_itens: PedidoDetalhado['valorItens']; valor_frete: FichaPedido['valorFrete']; valor_outras: FichaPedido['valorOutras']; valor_desconto: FichaPedido['valorDesconto']
  valor_total: PedidoDetalhado['valorTotal']
  fornecedores: { id: string; nome: string }; obras: { id: string; codigo: string; nome: string } | null
  pedidos_compra_itens: {
    material_id: string | null; descricao: string; unidade: string
    quantidade: FichaPedido['itens'][number]['quantidade']; valor_unitario: FichaPedido['itens'][number]['valorUnitario']
  }[]
  pedidos_compra_historico: LinhaEvento[]
  notas_fiscais: LinhaNota[]
}
interface LinhaCompra {
  id: string; quantidade: CompraDoMaterial['quantidade']; unidade: string; valor_unitario: CompraDoMaterial['valorUnitario']
  pedidos_compra: { id: string; numero: string; data_pedido: string; fornecedores: { nome: string } }
}

const COLUNAS_DO_PEDIDO = `id, numero, status, versao, destinacao, categoria, data_pedido, previsao_entrega, condicoes_pagamento, observacoes,
  valor_itens, valor_frete, valor_outras, valor_desconto, valor_total, fornecedores (id, nome), obras (id, codigo, nome),
  pedidos_compra_itens (material_id, descricao, unidade, quantidade, valor_unitario),
  pedidos_compra_historico (id, evento, de, para, detalhe, valor_total, autor, criado_em),
  notas_fiscais (${COLUNAS_DA_NOTA})`.replace(/\s+/g, ' ')

const lerNota = ({ valor_total, obra_id, ...nota }: LinhaNota): NotaDoPedido => ({ ...nota, valorTotal: valor_total, obraId: obra_id })
function lerEvento({ id, evento, de, para, detalhe, valor_total, autor, criado_em }: LinhaEvento): EventoDoPedido {
  const base = { id, em: criado_em, autor, valorTotal: valor_total }
  return (evento === 'criacao' ? { ...base, tipo: evento }
    : evento === 'status' ? { ...base, tipo: evento, de, para, motivo: detalhe ?? '' }
      : { ...base, tipo: evento, nota: detalhe ?? '' }) as EventoDoPedido
}

/** Pedidos de compra. A gravação é toda por função do banco, que confere perfil, situação e versão (RN-33). */
export function criarPedidosSupabase(obterCliente: () => Promise<ClienteSupabase>, empresaId: string): RepositorioDePedidos {
  const { executar, executarContando } = criarChamadas(obterCliente)
  const salvar = (ficha: FichaPedido, existente: { id: string; versao: number } | null, envio?: string) => executar<string>((cliente, sinal) => cliente.rpc('salvar_pedido', {
    p_empresa: empresaId, p_pedido: existente?.id ?? null, p_versao: existente?.versao ?? null,
    p_ficha: {
      fornecedor_id: ficha.fornecedorId, destinacao: ficha.destinacao, obra_id: ficha.obraId, categoria: ficha.categoria,
      data_pedido: ficha.dataPedido, previsao_entrega: ficha.previsaoEntrega,
      condicoes_pagamento: ficha.condicoesPagamento || null, observacoes: ficha.observacoes || null,
      valor_frete: ficha.valorFrete, valor_outras: ficha.valorOutras, valor_desconto: ficha.valorDesconto,
      ...(envio && { envio }),
    },
    p_itens: ficha.itens.map(({ materialId, valorUnitario, ...item }) => ({ ...item, material_id: materialId, valor_unitario: valorUnitario })),
  }).abortSignal(sinal), RECUSAS)

  return {
    pagina: ({ termo, filtros: { status, fornecedorId, obraId }, pagina, porPagina }) => naPaginaExistente(pagina, async (atual) => {
      const { linhas, total } = await executarContando<LinhaDaLista>((cliente, sinal) => {
        let consulta = cliente.from('pedidos_compra')
          .select('id, numero, status, destinacao, data_pedido, previsao_entrega, valor_total, fornecedores (nome), obras (codigo, nome)', { count: 'exact' })
          .eq('empresa_id', empresaId)
        if (status) consulta = consulta.eq('status', status)
        if (UUID.test(fornecedorId)) consulta = consulta.eq('fornecedor_id', fornecedorId)
        if (UUID.test(obraId)) consulta = consulta.eq('obra_id', obraId)
        for (const palavra of palavrasDaBusca(termo)) consulta = consulta.ilike('busca', comoTexto(palavra))
        return consulta.order('data_pedido', { ascending: false }).order('criado_em', { ascending: false }).order('id')
          .range((atual - 1) * porPagina, atual * porPagina - 1).abortSignal(sinal)
      })
      return {
        itens: linhas.map(({ data_pedido, previsao_entrega, valor_total, fornecedores, obras, ...linha }) => ({
          ...linha, dataPedido: data_pedido, previsaoEntrega: previsao_entrega, valorTotal: valor_total, fornecedor: fornecedores.nome, obra: obras,
        })),
        total, pagina: atual,
      }
    }),

    async obter(id) {
      if (!UUID.test(id)) return null
      // Em uma só leitura: itens, total e versão são sempre do mesmo momento.
      const [linha] = await executar<LinhaPedido[]>((cliente, sinal) => cliente.from('pedidos_compra')
        .select(COLUNAS_DO_PEDIDO).eq('empresa_id', empresaId).eq('id', id)
        .order('numero', { referencedTable: 'pedidos_compra_itens' })
        .order('criado_em', { referencedTable: 'pedidos_compra_historico', ascending: false })
        .order('emissao', { referencedTable: 'notas_fiscais' })
        .abortSignal(sinal))
      if (!linha) return null
      return {
        id, numero: linha.numero, status: linha.status, versao: linha.versao, fornecedor: linha.fornecedores, obra: linha.obras,
        valorItens: linha.valor_itens, valorTotal: linha.valor_total,
        ficha: {
          fornecedorId: linha.fornecedores.id, destinacao: linha.destinacao, obraId: linha.obras?.id ?? null, categoria: linha.categoria,
          dataPedido: linha.data_pedido, previsaoEntrega: linha.previsao_entrega, condicoesPagamento: linha.condicoes_pagamento ?? '', observacoes: linha.observacoes ?? '',
          valorFrete: linha.valor_frete, valorOutras: linha.valor_outras, valorDesconto: linha.valor_desconto,
          itens: linha.pedidos_compra_itens.map(({ material_id, valor_unitario, ...item }) => ({ ...item, materialId: material_id, valorUnitario: valor_unitario })),
        },
        notas: linha.notas_fiscais.map(lerNota), historico: linha.pedidos_compra_historico.map(lerEvento),
      }
    },

    criar: (ficha, envio) => salvar(ficha, null, envio),
    atualizar: async (existente, ficha) => { await salvar(ficha, existente) },

    async mudar({ id, versao }, status, motivo) {
      await executar((cliente, sinal) => cliente.rpc('mudar_pedido', {
        p_empresa: empresaId, p_pedido: id, p_versao: versao, p_status: status, p_motivo: motivo || null,
      }).abortSignal(sinal), RECUSAS)
    },

    async vincularNota(notaId, pedidoId) {
      await executar((cliente, sinal) => cliente.rpc('vincular_nota_ao_pedido', { p_empresa: empresaId, p_nota: notaId, p_pedido: pedidoId }).abortSignal(sinal), RECUSAS)
    },

    async notasParaVincular(fornecedorId) {
      // As mesmas condições da função do banco (RN-35).
      return (await executar<LinhaNota[]>((cliente, sinal) => cliente.from('notas_fiscais').select(COLUNAS_DA_NOTA)
        .eq('empresa_id', empresaId).eq('fornecedor_id', fornecedorId).is('pedido_id', null).eq('tipo_operacao', 'saida').eq('ambiente', 'producao').in('finalidade', [1, 2])
        .order('emissao', { ascending: false }).order('id').limit(NOTAS_PARA_ESCOLHER).abortSignal(sinal))).map(lerNota)
    },

    async comprasDoMaterial(materialId) {
      const linhas = await executar<LinhaCompra[]>((cliente, sinal) => cliente.from('pedidos_compra_itens')
        .select('id, quantidade, unidade, valor_unitario, pedidos_compra!inner (id, numero, data_pedido, status, fornecedores (nome))')
        .eq('empresa_id', empresaId).eq('material_id', materialId).in('pedidos_compra.status', ['aprovado', 'encerrado'])
        .order('pedidos_compra(data_pedido)', { ascending: false }).order('criado_em', { ascending: false }).limit(COMPRAS_POR_MATERIAL).abortSignal(sinal))
      return linhas.map(({ id, quantidade, unidade, valor_unitario, pedidos_compra: { fornecedores, data_pedido, id: pedidoId, numero } }) => ({
        id, quantidade, unidade, valorUnitario: valor_unitario, fornecedor: fornecedores.nome, data: data_pedido, pedido: { id: pedidoId, numero },
      }))
    },
  }
}

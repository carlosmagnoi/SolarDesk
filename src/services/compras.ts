import type { ConsultaCadastro } from '@/domain/types'
import type { GestaoCadastros, RepositoriosCadastro } from '@/repositories/contratos'

const TODOS: ConsultaCadastro = { termo: '', situacao: 'todos', filtros: {}, ordem: 'nome', crescente: true, pagina: 1, porPagina: 1000 }

/** Pedidos de compra de uma empresa real. Não geram estoque, título nem custo realizado (RN-34). */
export function criarServicoCompras(gestao: Pick<GestaoCadastros, 'pedidos' | 'fornecedores' | 'materiais'>, obras: RepositoriosCadastro['obras']) {
  /** Traz também os inativos e as obras encerradas: um pedido antigo continua mostrando o que foi escolhido. */
  async function opcoesDeFiltro() {
    const [fornecedores, todas] = await Promise.all([gestao.fornecedores.pagina(TODOS), obras.listar()])
    return {
      fornecedores: fornecedores.itens.map(({ id, nome, ativo }) => ({ id, nome, ativo })),
      obras: todas.map(({ id, codigo, nome, arquivada, situacao }) => ({ id, codigo, nome, aberta: !arquivada && situacao !== 'cancelada' }))
        .sort((a, b) => b.codigo.localeCompare(a.codigo)),
    }
  }
  return {
    ...gestao.pedidos,
    opcoesDeFiltro,
    async opcoes() {
      const [filtro, materiais] = await Promise.all([opcoesDeFiltro(), gestao.materiais.pagina({ ...TODOS, situacao: 'ativos', ordem: 'descricao' })])
      return { ...filtro, materiais: materiais.itens.map(({ id, codigo, descricao, unidade }) => ({ id, codigo, descricao, unidade })) }
    },
  }
}

export type ServicoCompras = ReturnType<typeof criarServicoCompras>
export type OpcoesDoPedido = Awaited<ReturnType<ServicoCompras['opcoes']>>

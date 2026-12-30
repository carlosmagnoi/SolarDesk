import { codigoDaCategoria, normalizarBusca } from '@/domain/calculations/cadastros'
import type { ConsultaCadastro, FichaCategoria, Registro } from '@/domain/types'
import type { GestaoCadastros, LeitorDeNotas, RepositoriosCadastro } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'
import { criarServicoCompras } from './compras'
import { criarServicoNotas } from './notas'

const TODOS: ConsultaCadastro = { termo: '', situacao: 'todos', filtros: {}, ordem: 'nome', crescente: true, pagina: 1, porPagina: 1 }

/** Cadastros de uma empresa real. A demonstração não os tem: ela não grava nada. */
export function criarServicoCadastros(empresaId: string, gestao: GestaoCadastros, leitura: RepositoriosCadastro, leitorDeNotas: LeitorDeNotas) {
  /** O nome identifica a categoria para as pessoas: duas iguais dividiriam o mesmo custo sem ninguém notar. */
  async function exigirNomeLivre(nome: string, exceto?: string) {
    const categorias = await leitura.categoriasCusto.listar()
    if (categorias.some((item) => item.id !== exceto && normalizarBusca(item.nome) === normalizarBusca(nome))) throw new ErroDeAcesso('cadastro_repetido')
    return categorias
  }
  return {
    ...gestao,
    notas: criarServicoNotas(empresaId, gestao.notas, leitorDeNotas, leitura.obras, gestao.fornecedores),
    compras: criarServicoCompras(gestao, leitura.obras),
    categorias: {
      ...gestao.categorias,
      async criar(ficha: FichaCategoria) {
        const existentes = await exigirNomeLivre(ficha.nome)
        return gestao.categorias.criar(ficha, codigoDaCategoria(ficha.nome, existentes.map((item) => item.codigo)))
      },
      async atualizar(id: string, ficha: FichaCategoria) {
        await exigirNomeLivre(ficha.nome, id)
        await gestao.categorias.atualizar(id, ficha)
      },
    },
    /** Fornecedores ativos para uma lista de escolha. */
    async opcoesDeFornecedor(): Promise<Registro<{ nome: string }>[]> {
      return (await gestao.fornecedores.pagina({ ...TODOS, situacao: 'ativos', porPagina: 1000 })).itens
    },
    /** Clientes e pessoas para o formulário da obra. Traz os inativos, para a ficha antiga continuar mostrando quem foi escolhido. */
    async opcoesDeObra() {
      const todos: ConsultaCadastro = { ...TODOS, porPagina: 1000 }
      const [clientes, pessoas] = await Promise.all([gestao.clientes.pagina(todos), gestao.funcionarios.pagina(todos)])
      return { clientes: clientes.itens, pessoas: pessoas.itens }
    },
    /** Quais cadastros já começaram, para os primeiros passos. */
    async iniciados() {
      const total = async ({ pagina }: { pagina: (consulta: ConsultaCadastro) => Promise<{ total: number }> }) => (await pagina(TODOS)).total > 0
      const [clientes, fornecedores, funcionarios, materiais] = await Promise.all([
        total(gestao.clientes), total(gestao.fornecedores), total(gestao.funcionarios), total(gestao.materiais),
      ])
      return { clientes, fornecedores, funcionarios, materiais }
    },
  }
}

export type ServicoCadastros = ReturnType<typeof criarServicoCadastros>

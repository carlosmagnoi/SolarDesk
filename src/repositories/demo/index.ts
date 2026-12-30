import { DATA_REFERENCIA, EMPRESA_ID, gerarDadosDemonstrativos } from '@/data/demo'
import type { Entidade } from '@/domain/types'
import type { AcessoEmpresas, FichasDeObra, RepositorioLeitura, Repositorios } from '../contratos'

function emMemoria<T extends Entidade>(itens: T[]): RepositorioLeitura<T> {
  return {
    listar: async () => structuredClone(itens),
    obterPorId: async (id) => structuredClone(itens.find((item) => item.id === id) ?? null),
  }
}

const fichasEmMemoria = ({ fichasDeObra, historicoDeObra }: ReturnType<typeof gerarDadosDemonstrativos>): FichasDeObra => ({
  obter: async (id) => structuredClone(fichasDeObra[id] ?? null),
  historico: async (id) => structuredClone(historicoDeObra[id] ?? []),
})

export function criarRepositoriosDemo(): Repositorios {
  const dados = gerarDadosDemonstrativos()
  return {
    dataReferencia: async () => DATA_REFERENCIA,
    clientes: emMemoria(dados.clientes),
    contratos: emMemoria(dados.contratos),
    obras: emMemoria(dados.obras),
    fichasDeObra: fichasEmMemoria(dados),
    orcamento: emMemoria(dados.orcamento),
    fornecedores: emMemoria(dados.fornecedores),
    pedidos: emMemoria(dados.pedidos),
    materiais: emMemoria(dados.materiais),
    movimentos: emMemoria(dados.movimentos),
    equipes: emMemoria(dados.equipes),
    apontamentos: emMemoria(dados.apontamentos),
    despesas: emMemoria(dados.despesas),
    notas: emMemoria(dados.notas),
    titulos: emMemoria(dados.titulos),
    apuracoes: emMemoria(dados.apuracoes),
    chamados: emMemoria(dados.chamados),
    garantias: emMemoria(dados.garantias),
  }
}

/** Mesmo contrato do acesso real, com uma única empresa fictícia. */
export function criarAcessoDemo(): AcessoEmpresas {
  const dados = gerarDadosDemonstrativos()
  return {
    vinculos: async () => [{ empresaId: EMPRESA_ID, empresaNome: 'Empresa demonstrativa', perfil: 'proprietario', logotipoEm: null }],
    gestao: () => {
      throw new Error('A demonstração não grava cadastros.')
    },
    cadastros: (empresaId) => {
      const daEmpresa = <T extends Entidade>(itens: T[]) => emMemoria(itens.filter((item) => item.empresaId === empresaId))
      return {
        clientes: daEmpresa(dados.clientes),
        fornecedores: daEmpresa(dados.fornecedores),
        materiais: daEmpresa(dados.materiais),
        funcionarios: daEmpresa(dados.funcionarios),
        categoriasCusto: daEmpresa(dados.categoriasCusto),
        obras: daEmpresa(dados.obras),
        pedidos: daEmpresa(dados.pedidos),
        fichasDeObra: fichasEmMemoria(dados),
      }
    },
  }
}

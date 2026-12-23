import type { Entidade } from '@/domain/types'
import type { RepositorioLeitura, Repositorios, RepositoriosCadastro } from '../contratos'

/** Módulo cuja tabela ainda não existe no banco: não há registros, e nada é inventado no lugar. */
const semRegistros = <T extends Entidade>(): RepositorioLeitura<T> => ({ listar: async () => [], obterPorId: async () => null })

/** Hoje, no fuso de quem usa. */
export function hoje(agora = new Date()) {
  const dois = (numero: number) => String(numero).padStart(2, '0')
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
}

/** Dados reais de uma empresa, no mesmo contrato da demonstração. */
export function criarRepositoriosEmpresa({ clientes, fornecedores, materiais, obras }: RepositoriosCadastro): Repositorios {
  return {
    dataReferencia: async () => hoje(),
    clientes, fornecedores, materiais, obras,
    contratos: semRegistros(),
    orcamento: semRegistros(),
    pedidos: semRegistros(),
    movimentos: semRegistros(),
    equipes: semRegistros(),
    apontamentos: semRegistros(),
    despesas: semRegistros(),
    notas: semRegistros(),
    titulos: semRegistros(),
    apuracoes: semRegistros(),
    chamados: semRegistros(),
    garantias: semRegistros(),
  }
}

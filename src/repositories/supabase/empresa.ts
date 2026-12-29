import type { Entidade } from '@/domain/types'
import { hoje } from '@/lib/hoje'
import type { RepositorioLeitura, Repositorios, RepositoriosCadastro } from '../contratos'

/** Módulo cuja tabela ainda não existe no banco: não há registros, e nada é inventado no lugar. */
const semRegistros = <T extends Entidade>(): RepositorioLeitura<T> => ({ listar: async () => [], obterPorId: async () => null })

/** Dados reais de uma empresa, no mesmo contrato da demonstração. */
export function criarRepositoriosEmpresa({ clientes, fornecedores, materiais, obras, fichasDeObra }: RepositoriosCadastro): Repositorios {
  return {
    dataReferencia: async () => hoje(),
    clientes, fornecedores, materiais, obras, fichasDeObra,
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

import type { VinculoEmpresa } from '@/domain/types'
import type { AcessoEmpresas, RepositoriosCadastro } from '@/repositories/contratos'

/**
 * Escolha da empresa de trabalho. Será ligado à interface junto com a autenticação; recebe o acesso
 * demonstrativo ou o do Supabase, sem saber qual.
 */
export function criarServicoEmpresas(acesso: AcessoEmpresas) {
  const listar = async (): Promise<VinculoEmpresa[]> =>
    (await acesso.vinculos()).sort((a, b) => a.empresaNome.localeCompare(b.empresaNome, 'pt-BR'))

  return {
    listar,
    /** Abre os cadastros de uma empresa da pessoa. Falha se ela não tiver vínculo, em vez de mostrar tudo vazio. */
    async abrir(empresaId: string): Promise<{ vinculo: VinculoEmpresa; cadastros: RepositoriosCadastro }> {
      const vinculo = (await listar()).find((item) => item.empresaId === empresaId)
      if (!vinculo) throw new Error('Você não tem acesso a esta empresa.')
      return { vinculo, cadastros: acesso.cadastros(empresaId) }
    },
  }
}

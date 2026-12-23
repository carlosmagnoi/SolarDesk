import { normalizarEmail, normalizarEmpresa } from '@/domain/calculations/acesso'
import type { DadosEmpresa, PerfilAcesso, VinculoEmpresa } from '@/domain/types'
import type { AcessoEmpresas, AdministracaoEmpresas, RepositoriosCadastro } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'

const TIPOS_DE_LOGOTIPO = ['image/png', 'image/jpeg', 'image/webp']
const LIMITE_DO_LOGOTIPO = 1024 * 1024

/** Empresas da pessoa: escolha, cadastro, convites e equipe. */
export function criarServicoEmpresas(acesso: AcessoEmpresas, administracao: AdministracaoEmpresas) {
  const listar = async (): Promise<VinculoEmpresa[]> =>
    (await acesso.vinculos()).sort((a, b) => a.empresaNome.localeCompare(b.empresaNome, 'pt-BR'))

  return {
    ...administracao,
    listar,
    /** Abre os cadastros de uma empresa da pessoa. Falha se ela não tiver vínculo, em vez de mostrar tudo vazio. */
    async abrir(empresaId: string): Promise<{ vinculo: VinculoEmpresa; cadastros: RepositoriosCadastro }> {
      const vinculo = (await listar()).find((item) => item.empresaId === empresaId)
      if (!vinculo) throw new Error('Você não tem acesso a esta empresa.')
      return { vinculo, cadastros: acesso.cadastros(empresaId) }
    },
    async entrada() {
      const [vinculos, convites] = await Promise.all([listar(), administracao.convitesRecebidos()])
      return { vinculos, convites }
    },
    criar: (dados: DadosEmpresa) => administracao.criar(normalizarEmpresa(dados)),
    atualizar: (empresaId: string, dados: DadosEmpresa) => administracao.atualizar(empresaId, normalizarEmpresa(dados)),

    async enviarLogotipo(empresaId: string, arquivo: Blob) {
      if (!TIPOS_DE_LOGOTIPO.includes(arquivo.type) || arquivo.size > LIMITE_DO_LOGOTIPO) throw new ErroDeAcesso('arquivo_recusado')
      await administracao.enviarLogotipo(empresaId, arquivo)
    },

    async equipe(empresaId: string) {
      const [membros, convites] = await Promise.all([administracao.membros(empresaId), administracao.convitesPendentes(empresaId)])
      const agora = Date.now()
      return { membros, convites: convites.map((convite) => ({ ...convite, vencido: Date.parse(convite.expiraEm) <= agora })) }
    },
    async convidar(empresaId: string, email: string, perfil: PerfilAcesso) {
      const destino = normalizarEmail(email)
      if ((await administracao.membros(empresaId)).some((membro) => membro.email.toLowerCase() === destino)) {
        throw new ErroDeAcesso('ja_participa')
      }
      await administracao.convidar(empresaId, destino, perfil)
    },

    /** O que já foi feito e o que falta para a empresa começar. A equipe só interessa a quem pode convidar. */
    async primeirosPassos(empresaId: string, direcao: boolean) {
      const [dados, membros, convites, obras] = await Promise.all([
        administracao.obter(empresaId),
        direcao ? administracao.membros(empresaId) : [],
        direcao ? administracao.convitesPendentes(empresaId) : [],
        acesso.cadastros(empresaId).obras.listar(),
      ])
      return {
        dadosCompletos: dados !== null && Object.entries(dados).every(([campo, valor]) => campo === 'nomeFantasia' || valor !== ''),
        equipeConvidada: membros.length + convites.length > 1,
        temObras: obras.length > 0,
      }
    },
  }
}

export type ServicoEmpresas = ReturnType<typeof criarServicoEmpresas>
export type Equipe = Awaited<ReturnType<ServicoEmpresas['equipe']>>

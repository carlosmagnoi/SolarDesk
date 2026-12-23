import type { PostgrestError } from '@supabase/supabase-js'
import type { ConviteRecebido, DadosEmpresa, Membro, PerfilAcesso } from '@/domain/types'
import type { AdministracaoEmpresas } from '../contratos'
import { ErroDeAcesso, type MotivoRecusa } from '../erros'
import type { ConexaoSupabase } from './conexao'
import { erroDaResposta, erroDeRede, LIMITE_MS } from './falhas'

/** Motivos que as funções do banco informam em HINT. */
const MOTIVOS_DO_BANCO: readonly string[] = [
  'email_nao_confirmado', 'dados_invalidos', 'empresa_repetida', 'limite_de_empresas', 'convite_invalido', 'ja_participa',
] satisfies MotivoRecusa[]

const DUPLICADO = '23505'
const RESTRICAO = '23514'
const SEM_PERMISSAO = '42501'

interface Resposta<T> {
  data: T | null
  error: PostgrestError | null
  status: number
}

const COLUNAS_EMPRESA = 'nome, razao_social, documento, telefone, email, cep, endereco, cidade, uf, regime_tributario'
type LinhaEmpresa = Record<
  'razao_social' | 'documento' | 'telefone' | 'email' | 'cep' | 'endereco' | 'cidade' | 'uf', string | null
> & { nome: string; regime_tributario: DadosEmpresa['regimeTributario'] | null }

const paraDados = (linha: LinhaEmpresa): DadosEmpresa => ({
  razaoSocial: linha.razao_social ?? '',
  nomeFantasia: linha.nome === linha.razao_social ? '' : linha.nome,
  cnpj: linha.documento ?? '', telefone: linha.telefone ?? '', email: linha.email ?? '', cep: linha.cep ?? '',
  endereco: linha.endereco ?? '', cidade: linha.cidade ?? '', uf: linha.uf ?? '', regimeTributario: linha.regime_tributario ?? '',
})

const BALDE = 'logotipos'
const caminhoDoLogotipo = (empresaId: string) => `${empresaId}/logotipo`
const VALIDADE_DO_ENDERECO_S = 3600

export function criarAdministracaoSupabase({ obterCliente }: ConexaoSupabase): AdministracaoEmpresas {
  type Cliente = Awaited<ReturnType<typeof obterCliente>>

  /** Executa uma chamada com limite de tempo e traduz a falha. `porCodigo` dá sentido a erros do PostgreSQL. */
  async function executar<T>(
    chamar: (cliente: Cliente, sinal: AbortSignal) => PromiseLike<Resposta<unknown>>,
    porCodigo: Record<string, MotivoRecusa> = {},
  ): Promise<T> {
    const cliente = await obterCliente()
    const sinal = AbortSignal.timeout(LIMITE_MS)
    const { data, error, status } = await chamar(cliente, sinal)
    if (status === 0) throw erroDeRede(sinal)
    if (!error) return data as T
    if (error.hint && MOTIVOS_DO_BANCO.includes(error.hint)) throw new ErroDeAcesso(error.hint as MotivoRecusa)
    const motivo = porCodigo[error.code] ?? (error.code === SEM_PERMISSAO ? 'nao_permitido' : undefined)
    throw motivo ? new ErroDeAcesso(motivo) : erroDaResposta(status, error.code)
  }

  /** O RLS não dá erro ao recusar uma alteração: apenas não encontra a linha. */
  async function alterarUma(...parametros: Parameters<typeof executar>) {
    const alteradas = await executar<unknown[]>(...parametros)
    if (alteradas.length === 0) throw new ErroDeAcesso('nao_permitido')
  }

  const marcarLogotipo = (empresaId: string, quando: string | null) =>
    alterarUma((cliente, sinal) => cliente.from('empresas').update({ logotipo_em: quando }).eq('id', empresaId).select('id').abortSignal(sinal))

  return {
    criar: (dados) =>
      executar<string>((cliente, sinal) => cliente.rpc('cadastrar_empresa', {
        p_razao_social: dados.razaoSocial, p_nome_fantasia: dados.nomeFantasia, p_documento: dados.cnpj, p_telefone: dados.telefone,
        p_email: dados.email, p_cep: dados.cep, p_endereco: dados.endereco, p_cidade: dados.cidade, p_uf: dados.uf,
        p_regime_tributario: dados.regimeTributario,
      }).abortSignal(sinal), { [RESTRICAO]: 'dados_invalidos' }),

    async obter(empresaId) {
      const [linha] = await executar<LinhaEmpresa[]>((cliente, sinal) =>
        cliente.from('empresas').select(COLUNAS_EMPRESA).eq('id', empresaId).abortSignal(sinal))
      return linha ? paraDados(linha) : null
    },

    atualizar: (empresaId, dados) =>
      alterarUma((cliente, sinal) => cliente.from('empresas').update({
        nome: dados.nomeFantasia || dados.razaoSocial, razao_social: dados.razaoSocial, documento: dados.cnpj,
        telefone: dados.telefone || null, email: dados.email || null, cep: dados.cep || null, endereco: dados.endereco || null,
        cidade: dados.cidade, uf: dados.uf, regime_tributario: dados.regimeTributario || null,
      }).eq('id', empresaId).select('id').abortSignal(sinal), { [RESTRICAO]: 'dados_invalidos' }),

    async enderecoDoLogotipo(empresaId) {
      const { data, error } = await (await obterCliente()).storage.from(BALDE).createSignedUrl(caminhoDoLogotipo(empresaId), VALIDADE_DO_ENDERECO_S)
      if (error) throw new ErroDeAcesso('logotipo_indisponivel')
      return data.signedUrl
    },

    async enviarLogotipo(empresaId, arquivo) {
      const { error } = await (await obterCliente()).storage.from(BALDE)
        .upload(caminhoDoLogotipo(empresaId), arquivo, { contentType: arquivo.type, upsert: true })
      if (error) throw new ErroDeAcesso('logotipo_indisponivel')
      await marcarLogotipo(empresaId, new Date().toISOString())
    },

    async removerLogotipo(empresaId) {
      const { error } = await (await obterCliente()).storage.from(BALDE).remove([caminhoDoLogotipo(empresaId)])
      if (error) throw new ErroDeAcesso('logotipo_indisponivel')
      await marcarLogotipo(empresaId, null)
    },

    async convitesRecebidos() {
      const linhas = await executar<{ id: string; empresa_nome: string; perfil: PerfilAcesso; expira_em: string }[]>(
        (cliente, sinal) => cliente.rpc('meus_convites').abortSignal(sinal))
      return linhas.map((linha): ConviteRecebido => ({
        id: linha.id, empresaNome: linha.empresa_nome, perfil: linha.perfil, expiraEm: linha.expira_em,
      }))
    },

    aceitarConvite: (conviteId) =>
      executar<string>((cliente, sinal) => cliente.rpc('aceitar_convite', { p_convite: conviteId }).abortSignal(sinal), { [DUPLICADO]: 'ja_participa' }),

    async convitesPendentes(empresaId) {
      const linhas = await executar<{ id: string; email: string; perfil: PerfilAcesso; expira_em: string }[]>((cliente, sinal) =>
        cliente.from('convites').select('id, email, perfil, expira_em').eq('empresa_id', empresaId).is('aceito_em', null)
          .order('criado_em').abortSignal(sinal))
      return linhas.map((linha) => ({ id: linha.id, empresaId, email: linha.email, perfil: linha.perfil, expiraEm: linha.expira_em }))
    },

    async convidar(empresaId, email, perfil) {
      await executar((cliente, sinal) =>
        cliente.from('convites').insert({ empresa_id: empresaId, email, perfil }).abortSignal(sinal),
      { [DUPLICADO]: 'convite_repetido', [RESTRICAO]: 'email_invalido' })
    },

    cancelarConvite: (conviteId) =>
      alterarUma((cliente, sinal) => cliente.from('convites').delete().eq('id', conviteId).select('id').abortSignal(sinal)),

    async membros(empresaId) {
      const linhas = await executar<(Omit<Membro, 'usuarioId'> & { usuario_id: string })[]>(
        (cliente, sinal) => cliente.rpc('membros_da_empresa', { p_empresa: empresaId }).abortSignal(sinal))
      return linhas.map(({ usuario_id, ...linha }) => ({ ...linha, usuarioId: usuario_id }))
    },

    alterarMembro: (membroId, mudanca) =>
      alterarUma((cliente, sinal) => cliente.from('membros_empresa').update(mudanca).eq('id', membroId).select('id').abortSignal(sinal),
        { [RESTRICAO]: 'sem_proprietario' }),
  }
}

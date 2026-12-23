import type { AuthError, User } from '@supabase/supabase-js'
import type { Usuario } from '@/domain/types'
import type { Autenticacao } from '../contratos'
import { ErroDeAcesso, ErroDeConexao, type MotivoRecusa } from '../erros'
import type { ConexaoSupabase } from './conexao'

const MOTIVOS: Record<string, MotivoRecusa> = {
  invalid_credentials: 'credenciais_invalidas',
  email_not_confirmed: 'email_nao_confirmado',
  weak_password: 'senha_fraca',
  same_password: 'senha_repetida',
  over_request_rate_limit: 'muitas_tentativas',
  over_email_send_rate_limit: 'limite_de_emails',
  email_address_not_authorized: 'email_nao_autorizado',
  email_address_invalid: 'email_invalido',
  validation_failed: 'dados_invalidos',
  signup_disabled: 'cadastro_desativado',
  email_provider_disabled: 'cadastro_desativado',
  otp_expired: 'link_invalido',
  flow_state_not_found: 'link_invalido',
  flow_state_expired: 'link_invalido',
  bad_code_verifier: 'outro_navegador',
  session_not_found: 'sessao_encerrada',
  session_expired: 'sessao_encerrada',
  refresh_token_not_found: 'sessao_encerrada',
  refresh_token_already_used: 'sessao_encerrada',
  reauthentication_needed: 'sessao_antiga',
}
/** Erros criados pela biblioteca, sem código do servidor. */
const MOTIVOS_POR_NOME: Record<string, MotivoRecusa> = {
  AuthSessionMissingError: 'sessao_encerrada',
  AuthPKCECodeVerifierMissingError: 'outro_navegador',
}

export function traduzirErroDeAutenticacao(erro: AuthError): Error {
  const motivo = (erro.code ? MOTIVOS[erro.code] : undefined) ?? MOTIVOS_POR_NOME[erro.name]
  if (motivo) return new ErroDeAcesso(motivo)
  const status = erro.status ?? 0
  const detalhe = erro.code ? `HTTP ${status}, ${erro.code}` : `HTTP ${status}`
  if (status === 0) return new ErroDeConexao('sem_rede')
  if (status === 429) return new ErroDeAcesso('muitas_tentativas')
  return new ErroDeConexao(status >= 500 ? 'servico_indisponivel' : 'resposta_inesperada', detalhe)
}

function conferir({ error }: { error: AuthError | null }) {
  if (error) throw traduzirErroDeAutenticacao(error)
}

/** O nome vem de metadados que a própria pessoa edita: serve para exibir, nunca para autorizar. */
function paraUsuario({ id, email, user_metadata: { nome } }: User): Usuario {
  return { id, email: email ?? '', nome: typeof nome === 'string' ? nome : '' }
}

/** Páginas que recebem os links dos e-mails. Precisam estar liberadas em Authentication > URL Configuration. */
export interface EnderecosDeRetorno {
  confirmacao: string
  novaSenha: string
}

export function criarAutenticacaoSupabase({ obterCliente }: ConexaoSupabase, retornos: EnderecosDeRetorno): Autenticacao {
  return {
    observar(aoMudar, aoFalhar) {
      let ativo = true
      let cancelar = () => {}
      obterCliente().then((cliente) => {
        if (!ativo) return
        // O primeiro aviso traz a sessão guardada no navegador, se houver.
        const { data } = cliente.auth.onAuthStateChange((_evento, sessao) => {
          if (ativo) aoMudar(sessao ? paraUsuario(sessao.user) : null)
        })
        cancelar = () => data.subscription.unsubscribe()
      }).catch((erro: unknown) => {
        if (ativo) aoFalhar(erro)
      })
      return () => {
        ativo = false
        cancelar()
      }
    },

    async entrar(email, password) {
      conferir(await (await obterCliente()).auth.signInWithPassword({ email, password }))
    },

    async cadastrar({ nome, email, senha }) {
      const { auth } = await obterCliente()
      const resposta = await auth.signUp({ email, password: senha, options: { data: { nome }, emailRedirectTo: retornos.confirmacao } })
      // Com a confirmação de e-mail desligada no projeto, o Supabase conta que o endereço já existe. Aqui, não.
      if (resposta.error?.code === 'user_already_exists') return
      conferir(resposta)
    },

    async reenviarConfirmacao(email) {
      const { auth } = await obterCliente()
      conferir(await auth.resend({ type: 'signup', email, options: { emailRedirectTo: retornos.confirmacao } }))
    },

    async pedirNovaSenha(email) {
      conferir(await (await obterCliente()).auth.resetPasswordForEmail(email, { redirectTo: retornos.novaSenha }))
    },

    async usarLink(link) {
      const { auth } = await obterCliente()
      conferir('codigo' in link ? await auth.exchangeCodeForSession(link.codigo) : await auth.verifyOtp({ token_hash: link.token, type: link.tipo }))
    },

    async definirSenha(password) {
      const { auth } = await obterCliente()
      conferir(await auth.updateUser({ password }))
      // Quem tinha a senha antiga perde o acesso nos outros aparelhos. A troca já valeu mesmo se isto falhar.
      await auth.signOut({ scope: 'others' })
    },

    async sair() {
      conferir(await (await obterCliente()).auth.signOut({ scope: 'local' }))
    },
  }
}

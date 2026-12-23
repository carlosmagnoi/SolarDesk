import type { FonteRemota } from '../contratos'
import { ErroDeConexao } from '../erros'
import type { ClienteSupabase } from './cliente'
import { type ConfiguracaoSupabase, lerConfiguracao, type VariaveisSupabase } from './configuracao'

const LIMITE_MS = 10_000
/** Não existe de propósito: a resposta "tabela inexistente" só é dada depois de a API consultar o banco. */
const TABELA_INEXISTENTE = 'solardesk_diagnostico'
const CODIGO_TABELA_INEXISTENTE = 'PGRST205'

function erroDaResposta(status: number, codigo?: string): ErroDeConexao {
  const detalhe = codigo ? `HTTP ${status}, ${codigo}` : `HTTP ${status}`
  if (status === 401 || status === 403) return new ErroDeConexao('chave_recusada', detalhe)
  if (status >= 500) return new ErroDeConexao('servico_indisponivel', detalhe)
  return new ErroDeConexao('resposta_inesperada', detalhe)
}

const erroDeRede = (sinal: AbortSignal) => new ErroDeConexao(sinal.aborted ? 'tempo_esgotado' : 'sem_rede')

export function criarFonteSupabase(variaveis: VariaveisSupabase, limiteMs = LIMITE_MS): FonteRemota {
  let configuracao: ConfiguracaoSupabase | undefined
  const configurar = () => (configuracao ??= lerConfiguracao(variaveis))

  // A biblioteca só é baixada no primeiro uso: a demonstração não depende dela.
  let cliente: Promise<ClienteSupabase> | undefined
  const obterCliente = () => {
    const atual = configurar()
    cliente ??= import('./cliente').then(
      ({ criarCliente }) => criarCliente(atual),
      () => {
        cliente = undefined
        throw new ErroDeConexao('sem_rede')
      },
    )
    return cliente
  }

  return {
    endereco: () => configurar().url,

    async verificarAcesso() {
      const { url, chave } = configurar()
      const sinal = AbortSignal.timeout(limiteMs)
      const resposta = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: chave }, signal: sinal, cache: 'no-store' }).catch(() => {
        throw erroDeRede(sinal)
      })
      if (!resposta.ok) throw erroDaResposta(resposta.status)
      // Confere o conteúdo: um proxy ou portal de rede também pode responder 200.
      const corpo: unknown = await resposta.json().catch(() => {
        if (sinal.aborted) throw erroDeRede(sinal)
        return null
      })
      if (typeof corpo !== 'object' || corpo === null || !('external' in corpo)) {
        throw new ErroDeConexao('resposta_inesperada', `HTTP ${resposta.status}`)
      }
    },

    async verificarDados() {
      const supabase = await obterCliente()
      const sinal = AbortSignal.timeout(limiteMs)
      const { error, status } = await supabase.from(TABELA_INEXISTENTE).select('*').limit(1).abortSignal(sinal)
      if (error?.code === CODIGO_TABELA_INEXISTENTE) return
      if (status === 0) throw erroDeRede(sinal)
      // Qualquer outra resposta, inclusive de sucesso, não veio do que foi perguntado.
      throw erroDaResposta(status, error?.code)
    },
  }
}

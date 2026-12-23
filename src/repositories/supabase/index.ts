import type { FonteRemota } from '../contratos'
import { ErroDeConexao } from '../erros'
import type { ConexaoSupabase } from './conexao'
import { erroDaResposta, erroDeRede, LIMITE_MS } from './falhas'

/** Não existe de propósito: a resposta "tabela inexistente" só é dada depois de a API consultar o banco. */
const TABELA_INEXISTENTE = 'solardesk_diagnostico'
const CODIGO_TABELA_INEXISTENTE = 'PGRST205'

export function criarFonteSupabase({ configurar, obterCliente }: ConexaoSupabase, limiteMs = LIMITE_MS): FonteRemota {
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

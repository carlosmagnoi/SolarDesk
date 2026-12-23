import { ErroDeConexao } from '../erros'

export const LIMITE_MS = 10_000

/** PostgreSQL: papel sem permissão. A API responde 401 ou 403, mas a chave foi aceita. */
const SEM_PERMISSAO = '42501'

export function erroDaResposta(status: number, codigo?: string): ErroDeConexao {
  const detalhe = codigo ? `HTTP ${status}, ${codigo}` : `HTTP ${status}`
  if (codigo === SEM_PERMISSAO) return new ErroDeConexao('sem_permissao', detalhe)
  if (status === 401 || status === 403) return new ErroDeConexao('chave_recusada', detalhe)
  if (status >= 500) return new ErroDeConexao('servico_indisponivel', detalhe)
  return new ErroDeConexao('resposta_inesperada', detalhe)
}

export const erroDeRede = (sinal: AbortSignal) => new ErroDeConexao(sinal.aborted ? 'tempo_esgotado' : 'sem_rede')

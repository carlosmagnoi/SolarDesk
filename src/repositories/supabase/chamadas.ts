import type { PostgrestError } from '@supabase/supabase-js'
import { ErroDeAcesso, ErroDeConexao, type MotivoRecusa, RECUSAS_DO_PEDIDO } from '../erros'
import type { ClienteSupabase } from './cliente'
import { erroDaResposta, erroDeRede, LIMITE_MS } from './falhas'

/** Motivos que as funções do banco informam em HINT. */
const MOTIVOS_DO_BANCO: readonly string[] = [
  'email_nao_confirmado', 'dados_invalidos', 'empresa_repetida', 'limite_de_empresas', 'convite_invalido', 'ja_participa',
  ...RECUSAS_DO_PEDIDO,
] satisfies MotivoRecusa[]

export const DUPLICADO = '23505'
export const RESTRICAO = '23514'
export const CHAVE_ESTRANGEIRA = '23503'
const SEM_PERMISSAO = '42501'
/** Sentido das recusas do banco ao gravar um registro. */
export const RECUSAS = { [DUPLICADO]: 'cadastro_repetido', [RESTRICAO]: 'dados_invalidos', [CHAVE_ESTRANGEIRA]: 'registro_indisponivel' } as const

/** Identificador em outro formato nem chega ao banco, que recusaria o pedido em vez de dizer que não existe. */
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** `%`, `_` e `\` têm sentido próprio no LIKE; `*` a API troca por `%`. */
export const comoTexto = (palavra: string) => `%${palavra.replace(/\*/g, '').replace(/[\\%_]/g, '\\$&')}%`

/** A página pedida começa depois do último registro. */
const PAGINA_INEXISTENTE = 'HTTP 416'
/** Se a lista encolheu e a página não existe mais, volta à primeira. */
export async function naPaginaExistente<T>(pagina: number, ler: (pagina: number) => Promise<T>): Promise<T> {
  try {
    return await ler(pagina)
  } catch (erro) {
    if (pagina > 1 && erro instanceof ErroDeConexao && erro.detalhe?.startsWith(PAGINA_INEXISTENTE)) return ler(1)
    throw erro
  }
}

interface Resposta {
  data: unknown
  error: PostgrestError | null
  status: number
  count?: number | null
}
type Chamar = (cliente: ClienteSupabase, sinal: AbortSignal) => PromiseLike<Resposta>
type PorCodigo = Record<string, MotivoRecusa>

/** Chamadas à API com limite de tempo e falhas traduzidas. */
export function criarChamadas(obterCliente: () => Promise<ClienteSupabase>) {
  /** `porCodigo` dá sentido a erros do PostgreSQL. */
  async function chamarApi(chamar: Chamar, porCodigo: PorCodigo): Promise<Resposta> {
    const cliente = await obterCliente()
    const sinal = AbortSignal.timeout(LIMITE_MS)
    const resposta = await chamar(cliente, sinal)
    const { error, status } = resposta
    if (status === 0) throw erroDeRede(sinal)
    if (!error) return resposta
    if (error.hint && MOTIVOS_DO_BANCO.includes(error.hint)) throw new ErroDeAcesso(error.hint as MotivoRecusa)
    const motivo = porCodigo[error.code] ?? (error.code === SEM_PERMISSAO ? 'nao_permitido' : undefined)
    throw motivo ? new ErroDeAcesso(motivo) : erroDaResposta(status, error.code)
  }

  async function executar<T>(chamar: Chamar, porCodigo: PorCodigo = {}): Promise<T> {
    return (await chamarApi(chamar, porCodigo)).data as T
  }

  /** Com o total de registros que atendem ao filtro, além dos devolvidos. */
  async function executarContando<T>(chamar: Chamar): Promise<{ linhas: T[]; total: number }> {
    const { data, count } = await chamarApi(chamar, {})
    const linhas = data as T[]
    return { linhas, total: count ?? linhas.length }
  }

  /** O RLS não dá erro ao recusar uma alteração: apenas não encontra a linha. */
  async function alterarUma(chamar: Chamar, porCodigo: PorCodigo = {}) {
    const alteradas = await executar<unknown[]>(chamar, porCodigo)
    if (alteradas.length === 0) throw new ErroDeAcesso('nao_permitido')
  }

  return { executar, executarContando, alterarUma }
}

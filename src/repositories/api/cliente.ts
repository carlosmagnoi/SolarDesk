import { ErroDeAcesso, ErroDeConexao, type MotivoRecusa, RECUSAS_DA_IMPORTACAO } from '../erros'
import { lerEnderecoDaApi } from './configuracao'

const VERSAO = '/api/v1'
/** Na hospedagem gratuita, a API adormece sem uso e leva cerca de um minuto para acordar. */
const LIMITE_MS = 90_000

/** Códigos da API que têm explicação própria na tela. Os demais são falha técnica. */
const RECUSAS: Partial<Record<string, MotivoRecusa>> = {
  ...Object.fromEntries(RECUSAS_DA_IMPORTACAO.map((codigo) => [codigo, codigo])),
  registro_indisponivel: 'registro_indisponivel', dados_recusados: 'dados_invalidos',
}

export interface OpcoesClienteApi {
  /** Valor de VITE_API_URL. */
  endereco: string | undefined
  /** Token da sessão atual. Rejeita se não houver sessão. */
  obterToken: () => Promise<string>
  limiteMs?: number
}

export interface ClienteApi {
  /** Lança `ErroDeConexao` se VITE_API_URL não puder ser usada. */
  endereco(): string
  /** `caminho` depois de /api/v1. Leva a sessão da pessoa, a menos que `publico`. */
  obter(caminho: string, opcoes?: { publico?: boolean }): Promise<unknown>
  /** POST com corpo JSON, sempre com a sessão. */
  enviar(caminho: string, corpo: unknown): Promise<unknown>
}

function textoDe(valor: unknown, campo: string): string | null {
  const conteudo = typeof valor === 'object' && valor !== null ? (valor as Record<string, unknown>)[campo] : null
  return typeof conteudo === 'string' ? conteudo : null
}

/** Traduz o formato único de erro da API (`{ erro: { codigo, id_requisicao } }`). */
async function erroDaResposta(resposta: Response): Promise<Error> {
  if (resposta.status === 401) return new ErroDeAcesso('sessao_encerrada')
  if (resposta.status === 403) return new ErroDeAcesso('nao_permitido')
  const corpo: unknown = await resposta.json().catch(() => null)
  const erro = typeof corpo === 'object' && corpo !== null && 'erro' in corpo ? corpo.erro : null
  const recusa = RECUSAS[textoDe(erro, 'codigo') ?? '']
  if (recusa) return new ErroDeAcesso(recusa)
  const pedido = textoDe(erro, 'id_requisicao')
  // O número do pedido localiza a falha no log do servidor.
  const detalhe = [`HTTP ${resposta.status}`, textoDe(erro, 'codigo'), pedido && `pedido ${pedido}`].filter(Boolean).join(', ')
  return new ErroDeConexao(resposta.status >= 500 ? 'servico_indisponivel' : 'resposta_inesperada', detalhe)
}

/** Único lugar que chama a API em Python. Um módulo novo usa este cliente em um repositório próprio desta pasta. */
export function criarClienteApi({ endereco, obterToken, limiteMs = LIMITE_MS }: OpcoesClienteApi): ClienteApi {
  const origem = () => lerEnderecoDaApi(endereco)
  async function chamar(caminho: string, publico: boolean, corpo?: unknown): Promise<unknown> {
    const url = `${origem()}${VERSAO}${caminho}`
    const cabecalhos: Record<string, string> = publico ? {} : { Authorization: `Bearer ${await obterToken()}` }
    const envio: RequestInit = corpo === undefined ? {} : { method: 'POST', body: JSON.stringify(corpo) }
    if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json'
    const sinal = AbortSignal.timeout(limiteMs)
    const falhaDeRede = () => new ErroDeConexao(sinal.aborted ? 'tempo_esgotado' : 'sem_rede')
    // `omit`: a API não usa cookies. `error`: o token não segue para outro endereço.
    const resposta = await fetch(url, { ...envio, headers: cabecalhos, signal: sinal, cache: 'no-store', credentials: 'omit', redirect: 'error' })
      .catch(() => { throw falhaDeRede() })
    if (!resposta.ok) throw await erroDaResposta(resposta)
    return resposta.json().catch(() => {
      throw sinal.aborted ? falhaDeRede() : new ErroDeConexao('resposta_inesperada', `HTTP ${resposta.status}`)
    }) as Promise<unknown>
  }
  return {
    endereco: origem,
    obter: (caminho, { publico = false } = {}) => chamar(caminho, publico),
    enviar: (caminho, corpo) => chamar(caminho, false, corpo),
  }
}

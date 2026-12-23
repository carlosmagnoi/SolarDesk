// vite.config.ts também usa este arquivo: sem o alias "@" e com a extensão nos imports.
import { ErroDeConexao } from '../erros.ts'

export interface VariaveisSupabase {
  url: string | undefined
  chave: string | undefined
}

export interface ConfiguracaoSupabase {
  /** Origem do projeto, sem barra final. */
  url: string
  chave: string
}

/** Papel declarado em uma chave legada (JWT), ou null se o texto não for uma. */
function papelDaChaveLegada(chave: string): string | null {
  const [cabecalho, conteudo] = chave.split('.')
  if (!cabecalho?.startsWith('eyJ') || !conteudo) return null
  try {
    const dados: unknown = JSON.parse(atob(conteudo.replaceAll('-', '+').replaceAll('_', '/')))
    return typeof dados === 'object' && dados !== null && 'role' in dados ? String(dados.role) : null
  } catch {
    return null
  }
}

/** Chaves que ignoram o Row Level Security e nunca podem chegar ao navegador. */
export function ehChavePrivilegiada(valor: string): boolean {
  const chave = valor.trim()
  return chave.startsWith('sb_secret_') || papelDaChaveLegada(chave) === 'service_role'
}

const ehLocal = (endereco: URL) => ['localhost', '127.0.0.1'].includes(endereco.hostname)

/** Valida as variáveis de ambiente antes de qualquer acesso à rede. */
export function lerConfiguracao(variaveis: VariaveisSupabase): ConfiguracaoSupabase {
  const url = variaveis.url?.trim()
  const chave = variaveis.chave?.trim()
  // Antes de tudo: uma chave exposta é grave mesmo com o restante incompleto.
  if (chave && ehChavePrivilegiada(chave)) throw new ErroDeConexao('chave_privilegiada')
  if (!url || !chave) throw new ErroDeConexao('nao_configurado')

  if (!URL.canParse(url)) throw new ErroDeConexao('url_invalida')
  const endereco = new URL(url)
  const segura = endereco.protocol === 'https:' || (endereco.protocol === 'http:' && ehLocal(endereco))
  if (!segura || endereco.pathname !== '/' || endereco.search || endereco.hash || endereco.username) {
    throw new ErroDeConexao('url_invalida')
  }
  if (!chave.startsWith('sb_publishable_') && papelDaChaveLegada(chave) !== 'anon') {
    throw new ErroDeConexao('chave_invalida')
  }
  return { url: endereco.origin, chave }
}

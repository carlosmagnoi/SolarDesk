import { ErroDeConexao } from '../erros'

const LOCAIS = ['localhost', '127.0.0.1']

/** Valida VITE_API_URL e devolve só a origem. Fora do computador de quem desenvolve, a sessão só viaja por https. */
export function lerEnderecoDaApi(valor: string | undefined): string {
  const texto = valor?.trim()
  if (!texto) throw new ErroDeConexao('nao_configurado')
  if (!URL.canParse(texto)) throw new ErroDeConexao('url_invalida')
  const { protocol, hostname, pathname, search, hash, username, origin } = new URL(texto)
  const segura = protocol === 'https:' || (protocol === 'http:' && LOCAIS.includes(hostname))
  if (!segura || pathname !== '/' || search || hash || username) throw new ErroDeConexao('url_invalida')
  return origin
}

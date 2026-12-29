import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErroDeAcesso, ErroDeConexao } from '../erros'
import { criarFonteApi } from '.'
import { criarClienteApi } from './cliente'
import { lerEnderecoDaApi } from './configuracao'

const ENDERECO = 'https://api.exemplo.test'
const obterToken = async () => 'token-ficticio'
const cliente = (alterar = {}) => criarClienteApi({ endereco: ENDERECO, obterToken, ...alterar })

function responder(corpo: unknown, status = 200) {
  const chamar = vi.fn<typeof fetch>(async () => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status }))
  vi.stubGlobal('fetch', chamar)
  return chamar
}

afterEach(() => vi.unstubAllGlobals())

describe('VITE_API_URL', () => {
  it('aceita https e o próprio computador', () => {
    expect(lerEnderecoDaApi(' https://api.exemplo.test/ ')).toBe(ENDERECO)
    expect(lerEnderecoDaApi('http://localhost:8000')).toBe('http://localhost:8000')
  })

  it.each(['http://api.exemplo.test', 'https://api.exemplo.test/api/v1', 'https://pessoa@api.exemplo.test', 'api.exemplo.test'])(
    'recusa %s', (valor) => expect(() => lerEnderecoDaApi(valor)).toThrow(new ErroDeConexao('url_invalida')),
  )

  it('vazia é "não configurada", e nada é chamado', async () => {
    const chamar = responder({})
    await expect(cliente({ endereco: '' }).obter('/eu')).rejects.toThrow(new ErroDeConexao('nao_configurado'))
    expect(chamar).not.toHaveBeenCalled()
  })
})

describe('cliente da API', () => {
  it('leva a sessão da pessoa, sem cookies e sem seguir redirecionamento', async () => {
    const chamar = responder({ ok: true })
    expect(await cliente().obter('/eu')).toEqual({ ok: true })
    expect(chamar).toHaveBeenCalledWith(`${ENDERECO}/api/v1/eu`, expect.objectContaining({
      headers: { Authorization: 'Bearer token-ficticio' }, credentials: 'omit', redirect: 'error',
    }))
  })

  it('chamada pública não envia nem procura a sessão', async () => {
    const chamar = responder({})
    const obter = vi.fn(obterToken)
    await cliente({ obterToken: obter }).obter('/saude', { publico: true })
    expect(obter).not.toHaveBeenCalled()
    expect(chamar.mock.calls[0]?.[1]?.headers).toEqual({})
  })

  it('sem sessão, não chama a API', async () => {
    const chamar = responder({})
    const semSessao = async () => { throw new ErroDeAcesso('sessao_encerrada') }
    await expect(cliente({ obterToken: semSessao }).obter('/eu')).rejects.toThrow(new ErroDeAcesso('sessao_encerrada'))
    expect(chamar).not.toHaveBeenCalled()
  })

  it.each([
    [401, new ErroDeAcesso('sessao_encerrada')],
    [403, new ErroDeAcesso('nao_permitido')],
    [422, new ErroDeConexao('resposta_inesperada', 'HTTP 422, algum_codigo, pedido abc')],
    [503, new ErroDeConexao('servico_indisponivel', 'HTTP 503, algum_codigo, pedido abc')],
  ])('traduz o erro %i', async (status, esperado) => {
    responder({ erro: { codigo: 'algum_codigo', id_requisicao: 'abc' } }, status)
    await expect(cliente().obter('/eu')).rejects.toThrow(esperado)
  })

  it('erro da hospedagem, fora do formato da API', async () => {
    responder('<html>', 502)
    await expect(cliente().obter('/eu')).rejects.toThrow(new ErroDeConexao('servico_indisponivel', 'HTTP 502'))
  })

  it('sem rede, sem JSON e com demora', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    await expect(cliente().obter('/eu')).rejects.toThrow(new ErroDeConexao('sem_rede'))
    responder('<html>')
    await expect(cliente().obter('/eu')).rejects.toThrow(new ErroDeConexao('resposta_inesperada', 'HTTP 200'))
    vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolver, rejeitar) => { signal.addEventListener('abort', () => rejeitar(signal.reason as Error)) }))
    await expect(cliente({ limiteMs: 5 }).obter('/eu')).rejects.toThrow(new ErroDeConexao('tempo_esgotado'))
  })
})

describe('verificações', () => {
  it('confere o conteúdo, e não só o 200', async () => {
    const fonte = criarFonteApi(cliente())
    responder({ situacao: 'funcionando' })
    await expect(fonte.verificarFuncionamento()).resolves.toBeUndefined()
    responder({ situacao: 'outra' })
    await expect(fonte.verificarFuncionamento()).rejects.toThrow(ErroDeConexao)
  })

  it('não aceita resposta sobre outra empresa', async () => {
    const fonte = criarFonteApi(cliente())
    responder({ empresa_id: 'empresa-1' })
    await expect(fonte.verificarAcesso('empresa-1')).resolves.toBeUndefined()
    await expect(fonte.verificarAcesso('empresa-2')).rejects.toThrow(ErroDeConexao)
  })
})

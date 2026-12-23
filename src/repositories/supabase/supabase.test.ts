import { describe, expect, it, vi } from 'vitest'
import { ErroDeConexao, type MotivoFalha } from '../erros'
import { criarFonteSupabase } from '.'
import { criarConexaoSupabase } from './conexao'
import { ehChavePrivilegiada, lerConfiguracao } from './configuracao'

const url = 'https://exemplo.supabase.co'
const chave = 'sb_publishable_exemplo'
const legada = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role }))}.assinatura`

function motivoDe(acao: () => unknown): MotivoFalha | null {
  try {
    acao()
    return null
  } catch (erro) {
    return (erro as ErroDeConexao).motivo
  }
}

describe('configuração', () => {
  it('aceita a chave publicável, a anon legada e o ambiente local', () => {
    expect(lerConfiguracao({ url: ` ${url}/ `, chave: ` ${chave} ` })).toEqual({ url, chave })
    expect(lerConfiguracao({ url, chave: legada('anon') }).chave).toBe(legada('anon'))
    expect(lerConfiguracao({ url: 'http://localhost:54321', chave }).url).toBe('http://localhost:54321')
  })

  it.each<[string | undefined, string | undefined, MotivoFalha]>([
    [undefined, undefined, 'nao_configurado'],
    ['', chave, 'nao_configurado'],
    [url, ' ', 'nao_configurado'],
    ['exemplo.supabase.co', chave, 'url_invalida'],
    ['http://exemplo.supabase.co', chave, 'url_invalida'],
    [`${url}/rest/v1/`, chave, 'url_invalida'],
    [url, 'qualquer-coisa', 'chave_invalida'],
    [url, legada('authenticated'), 'chave_invalida'],
    [url, 'sb_secret_exemplo', 'chave_privilegiada'],
    [undefined, legada('service_role'), 'chave_privilegiada'],
  ])('url %s com chave %s: %s', (urlInformada, chaveInformada, motivo) => {
    expect(motivoDe(() => lerConfiguracao({ url: urlInformada, chave: chaveInformada }))).toBe(motivo)
  })

  it('reconhece só chaves privilegiadas', () => {
    expect(ehChavePrivilegiada(' sb_secret_exemplo')).toBe(true)
    expect(ehChavePrivilegiada(legada('service_role'))).toBe(true)
    expect(ehChavePrivilegiada(chave)).toBe(false)
    expect(ehChavePrivilegiada('eyJ.texto-que-nao-e-json')).toBe(false)
  })
})

describe('comunicação', () => {
  const responder = (status: number, corpo: unknown) => {
    const rede = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', rede)
    return rede
  }
  const fonte = (limiteMs?: number) => criarFonteSupabase(criarConexaoSupabase({ url, chave }), limiteMs)

  it('não acessa a rede sem configuração', async () => {
    const rede = responder(200, {})
    const semConfiguracao = criarFonteSupabase(criarConexaoSupabase({ url: undefined, chave: undefined }))
    await expect(semConfiguracao.verificarAcesso()).rejects.toMatchObject({ motivo: 'nao_configurado' })
    await expect(semConfiguracao.verificarDados()).rejects.toMatchObject({ motivo: 'nao_configurado' })
    expect(rede).not.toHaveBeenCalled()
  })

  it('confirma o acesso com a chave no cabeçalho', async () => {
    const rede = responder(200, { external: {} })
    await expect(fonte().verificarAcesso()).resolves.toBeUndefined()
    expect(rede).toHaveBeenCalledWith(`${url}/auth/v1/settings`, expect.objectContaining({ headers: { apikey: chave } }))
  })

  it('confirma o banco quando a API diz que a tabela não existe', async () => {
    const rede = responder(404, { code: 'PGRST205', message: 'Could not find the table' })
    await expect(fonte().verificarDados()).resolves.toBeUndefined()
    expect(rede).toHaveBeenCalledOnce()
  })

  it.each<[number, unknown, MotivoFalha]>([
    [401, { message: 'Invalid API key' }, 'chave_recusada'],
    [503, { code: 'PGRST002', message: 'sem banco' }, 'servico_indisponivel'],
    [540, { message: 'pausado' }, 'servico_indisponivel'],
    [404, { message: 'outra coisa' }, 'resposta_inesperada'],
    [200, [], 'resposta_inesperada'],
  ])('HTTP %i com %o: não considera conectado', async (status, corpo, motivo) => {
    responder(status, corpo)
    await expect(fonte().verificarAcesso()).rejects.toMatchObject({ motivo })
    await expect(fonte().verificarDados()).rejects.toMatchObject({ motivo })
  })

  it('distingue falta de rede de demora', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(fonte().verificarAcesso()).rejects.toMatchObject({ motivo: 'sem_rede' })
    await expect(fonte().verificarDados()).rejects.toMatchObject({ motivo: 'sem_rede' })

    vi.stubGlobal('fetch', vi.fn((_: unknown, opcoes: RequestInit) => new Promise((_resolver, rejeitar) => {
      const { signal } = opcoes
      if (signal?.aborted) rejeitar(signal.reason)
      signal?.addEventListener('abort', () => rejeitar(signal.reason))
    })))
    await expect(fonte(20).verificarAcesso()).rejects.toMatchObject({ motivo: 'tempo_esgotado' })
    await expect(fonte(20).verificarDados()).rejects.toMatchObject({ motivo: 'tempo_esgotado' })
  })
})

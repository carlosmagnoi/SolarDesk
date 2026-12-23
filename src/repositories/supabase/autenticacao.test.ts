import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { ErroDeAcesso, ErroDeConexao } from '../erros'
import { criarAdministracaoSupabase } from './administracao'
import { criarAutenticacaoSupabase, traduzirErroDeAutenticacao } from './autenticacao'
import type { ClienteSupabase } from './cliente'
import type { ConexaoSupabase } from './conexao'

const conexao = (cliente: object): ConexaoSupabase => ({
  configurar: () => ({ url: 'https://exemplo.test', chave: 'sb_publishable_x' }),
  obterCliente: async () => cliente as ClienteSupabase,
})
const retornos = { confirmacao: 'https://exemplo.test/auth/confirmar', novaSenha: 'https://exemplo.test/auth/nova-senha' }

describe('erros de autenticação', () => {
  it.each([
    [new AuthApiError('', 400, 'invalid_credentials'), new ErroDeAcesso('credenciais_invalidas')],
    [new AuthApiError('', 429, undefined), new ErroDeAcesso('muitas_tentativas')],
    [new AuthSessionMissingError(), new ErroDeAcesso('sessao_encerrada')],
    [new AuthRetryableFetchError('', 0), new ErroDeConexao('sem_rede')],
    [new AuthRetryableFetchError('', 503), new ErroDeConexao('servico_indisponivel')],
    [new AuthApiError('', 400, 'codigo_novo'), new ErroDeConexao('resposta_inesperada')],
  ])('%s', (erro, esperado) => {
    const traduzido = traduzirErroDeAutenticacao(erro)
    expect(traduzido).toBeInstanceOf(esperado.constructor)
    expect(traduzido).toHaveProperty('motivo', esperado.motivo)
  })

  it('o cadastro não revela que o e-mail já tem conta', async () => {
    const signUp = vi.fn(async () => ({ error: new AuthApiError('', 422, 'user_already_exists') }))
    await criarAutenticacaoSupabase(conexao({ auth: { signUp } }), retornos).cadastrar({ nome: 'Pessoa', email: 'a@exemplo.test', senha: '12345678' })
    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ options: { data: { nome: 'Pessoa' }, emailRedirectTo: retornos.confirmacao } }))
  })
})

describe('administração de empresas', () => {
  /** Toda chamada encadeada devolve o próprio objeto; ao esperar, entrega a resposta. */
  const responder = (resposta: object) => {
    const consulta: object = new Proxy({}, {
      get: (_, nome) => (nome === 'then' ? (resolver: (valor: object) => void) => resolver(resposta) : () => consulta),
    })
    return criarAdministracaoSupabase(conexao({ from: () => consulta, rpc: () => consulta }))
  }
  const erro = (code: string, hint?: string) => ({ data: null, status: 400, error: { code, hint } })

  it('RN-20 e RN-21: traduz o motivo informado pelo banco', async () => {
    await expect(responder(erro('P0001', 'convite_invalido')).aceitarConvite('c')).rejects.toMatchObject({ motivo: 'convite_invalido' })
    await expect(responder(erro('23505')).convidar('a', 'b@exemplo.test', 'comercial')).rejects.toMatchObject({ motivo: 'convite_repetido' })
    await expect(responder(erro('42501')).convidar('a', 'b@exemplo.test', 'comercial')).rejects.toMatchObject({ motivo: 'nao_permitido' })
  })

  it('alteração que o RLS ignorou em silêncio vira recusa', async () => {
    await expect(responder({ data: [], error: null, status: 200 }).alterarMembro('m', { ativo: false })).rejects.toMatchObject({ motivo: 'nao_permitido' })
  })
})

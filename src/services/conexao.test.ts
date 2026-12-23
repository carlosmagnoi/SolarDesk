import { describe, expect, it } from 'vitest'
import { ErroDeConexao } from '@/repositories/erros'
import { fonteRemotaFalsa } from '@/test/fonteRemota'
import { criarServicoConexao } from './conexao'

const falhar = async () => { throw new ErroDeConexao('servico_indisponivel', 'HTTP 503') }

describe('diagnóstico de conexão', () => {
  it('só declara conectado quando as duas verificações respondem', async () => {
    const situacao = async (fonte = fonteRemotaFalsa()) => (await criarServicoConexao(fonte).diagnosticar()).situacao
    expect(await situacao()).toBe('conectado')
    expect(await situacao(fonteRemotaFalsa({ verificarDados: falhar }))).toBe('parcial')
    expect(await situacao(fonteRemotaFalsa({ verificarAcesso: falhar, verificarDados: falhar }))).toBe('falha')
  })

  it('devolve falhas como resultado, inclusive as desconhecidas', async () => {
    const fonte = fonteRemotaFalsa({ verificarAcesso: falhar, verificarDados: async () => { throw new Error('outra') } })
    expect(await criarServicoConexao(fonte).diagnosticar()).toMatchObject({
      acesso: { ok: false, motivo: 'servico_indisponivel', detalhe: 'HTTP 503' },
      dados: { ok: false, motivo: 'resposta_inesperada', detalhe: null },
    })
  })
})

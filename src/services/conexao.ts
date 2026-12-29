import type { FonteRemota } from '@/repositories/contratos'
import { ErroDeAcesso, ErroDeConexao, type MotivoFalha } from '@/repositories/erros'

export type { MotivoFalha }

export type ResultadoVerificacao = { ok: true; duracaoMs: number } | { ok: false; motivo: MotivoFalha; detalhe: string | null }

export type DiagnosticoConexao =
  | { situacao: 'configuracao_invalida'; motivo: MotivoFalha }
  | { situacao: 'conectado' | 'parcial' | 'falha'; endereco: string; acesso: ResultadoVerificacao; dados: ResultadoVerificacao }

export function comoErro(erro: unknown): ErroDeConexao {
  if (erro instanceof ErroDeConexao) return erro
  return erro instanceof ErroDeAcesso ? new ErroDeConexao('sem_permissao', erro.motivo) : new ErroDeConexao('resposta_inesperada')
}

export async function medir(verificar: () => Promise<void>): Promise<ResultadoVerificacao> {
  const inicio = performance.now()
  try {
    await verificar()
    return { ok: true, duracaoMs: Math.round(performance.now() - inicio) }
  } catch (erro) {
    const { motivo, detalhe } = comoErro(erro)
    return { ok: false, motivo, detalhe }
  }
}

export function criarServicoConexao(fonte: FonteRemota) {
  return {
    /** Faz chamadas reais ao banco remoto. Falhas viram resultado; nunca rejeita. */
    async diagnosticar(): Promise<DiagnosticoConexao> {
      let endereco: string
      try {
        endereco = fonte.endereco()
      } catch (erro) {
        return { situacao: 'configuracao_invalida', motivo: comoErro(erro).motivo }
      }
      const [acesso, dados] = await Promise.all([medir(fonte.verificarAcesso), medir(fonte.verificarDados)])
      const situacao = acesso.ok && dados.ok ? 'conectado' : acesso.ok || dados.ok ? 'parcial' : 'falha'
      return { situacao, endereco, acesso, dados }
    },
  }
}

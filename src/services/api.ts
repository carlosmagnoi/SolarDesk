import type { FonteApi } from '@/repositories/contratos'
import { comoErro, medir, type MotivoFalha, type ResultadoVerificacao } from './conexao'

export type DiagnosticoApi =
  | { situacao: 'configuracao_invalida'; motivo: MotivoFalha }
  /** `acesso` é null fora de uma empresa real: na demonstração não há sessão a conferir. */
  | { situacao: 'conectado' | 'parcial' | 'falha'; endereco: string; funcionamento: ResultadoVerificacao; acesso: ResultadoVerificacao | null }

export function criarServicoApi(fonte: FonteApi, empresaId: string | null) {
  return {
    /** Faz chamadas reais à API em Python. Falhas viram resultado; nunca rejeita. */
    async diagnosticar(): Promise<DiagnosticoApi> {
      let endereco: string
      try {
        endereco = fonte.endereco()
      } catch (erro) {
        return { situacao: 'configuracao_invalida', motivo: comoErro(erro).motivo }
      }
      // Em sequência: a primeira chamada pode ter de esperar a API acordar.
      const funcionamento = await medir(() => fonte.verificarFuncionamento())
      if (!funcionamento.ok) return { situacao: 'falha', endereco, funcionamento, acesso: null }
      const acesso = empresaId === null ? null : await medir(() => fonte.verificarAcesso(empresaId))
      return { situacao: acesso === null || acesso.ok ? 'conectado' : 'parcial', endereco, funcionamento, acesso }
    },
  }
}

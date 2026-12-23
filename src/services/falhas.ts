import { ErroDeAcesso, ErroDeConexao, type MotivoFalha, type MotivoRecusa } from '@/repositories/erros'

export type { MotivoFalha, MotivoRecusa }
export type Falha = MotivoRecusa | MotivoFalha

/** Motivo de uma falha, para a interface escolher o texto. */
export const motivoDaFalha = (erro: unknown): Falha =>
  erro instanceof ErroDeAcesso || erro instanceof ErroDeConexao ? erro.motivo : 'resposta_inesperada'

/** Por que a fonte remota não pôde ser usada. O texto exibido fica na interface. */
export type MotivoFalha =
  | 'nao_configurado' | 'url_invalida' | 'chave_invalida' | 'chave_privilegiada'
  | 'sem_rede' | 'tempo_esgotado' | 'chave_recusada' | 'sem_permissao' | 'servico_indisponivel' | 'resposta_inesperada'

/** Única forma de falha que sai de `repositories/supabase`. */
export class ErroDeConexao extends Error {
  readonly motivo: MotivoFalha
  /** Código técnico para suporte, como "HTTP 503". Nunca contém a chave. */
  readonly detalhe: string | null

  constructor(motivo: MotivoFalha, detalhe: string | null = null) {
    super(detalhe ? `${motivo} (${detalhe})` : motivo)
    this.name = 'ErroDeConexao'
    this.motivo = motivo
    this.detalhe = detalhe
  }
}

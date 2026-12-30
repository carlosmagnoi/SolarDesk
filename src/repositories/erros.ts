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

/** Por que um pedido de acesso foi recusado, com o serviço funcionando. */
export type MotivoRecusa =
  // Conta
  | 'credenciais_invalidas' | 'email_nao_confirmado' | 'senha_fraca' | 'senha_repetida' | 'muitas_tentativas'
  | 'limite_de_emails' | 'email_nao_autorizado' | 'email_invalido' | 'cadastro_desativado'
  | 'link_invalido' | 'outro_navegador' | 'sessao_encerrada' | 'sessao_antiga'
  // Empresas e equipe
  | 'dados_invalidos' | 'empresa_repetida' | 'limite_de_empresas' | 'convite_invalido' | 'convite_repetido'
  | 'ja_participa' | 'sem_proprietario' | 'nao_permitido' | 'arquivo_recusado' | 'logotipo_indisponivel'
  // Cadastros
  | 'cadastro_repetido' | 'registro_indisponivel'
  // Pedidos de compra
  | RecusaDoPedido
  // Importação de notas, com os mesmos códigos da API
  | RecusaDaImportacao

/** Informadas pelas funções do banco. */
export const RECUSAS_DO_PEDIDO = [
  'pedido_alterado', 'mudanca_invalida', 'fornecedor_inativo', 'pedido_com_notas', 'pedido_sem_valor', 'obra_encerrada', 'nota_ja_vinculada', 'nota_incompativel',
  // Também nas obras (RN-36).
  'envio_alterado',
] as const
export type RecusaDoPedido = (typeof RECUSAS_DO_PEDIDO)[number]

export const RECUSAS_DA_IMPORTACAO = [
  'arquivo_grande', 'xml_invalido', 'xml_inseguro', 'nao_e_nfe', 'modelo_nao_aceito', 'versao_nao_aceita', 'nota_incompleta',
  'chave_de_acesso_invalida', 'nota_nao_autorizada', 'nota_propria', 'fornecedor_ausente',
] as const
export type RecusaDaImportacao = (typeof RECUSAS_DA_IMPORTACAO)[number]

export class ErroDeAcesso extends Error {
  readonly motivo: MotivoRecusa

  constructor(motivo: MotivoRecusa) {
    super(motivo)
    this.name = 'ErroDeAcesso'
    this.motivo = motivo
  }
}

import type { Entidade } from './base'

export type PerfilAcesso =
  | 'proprietario' | 'administrador' | 'financeiro' | 'comercial'
  | 'gestor_obras' | 'almoxarife' | 'instalador' | 'contador'

/** Pessoa autenticada. */
export interface Usuario {
  id: string
  email: string
  nome: string
}

/** Empresa que a pessoa autenticada pode abrir. Só orienta a interface: quem autoriza é o banco (RN-18). */
export interface VinculoEmpresa {
  empresaId: string
  empresaNome: string
  perfil: PerfilAcesso
  /** Quando o logotipo foi enviado; null se não há. */
  logotipoEm: string | null
}

export type RegimeTributario = 'mei' | 'simples_nacional' | 'lucro_presumido' | 'lucro_real'

/** Cadastro da empresa. Texto vazio significa não informado. */
export interface DadosEmpresa {
  razaoSocial: string
  nomeFantasia: string
  cnpj: string
  telefone: string
  email: string
  cep: string
  endereco: string
  cidade: string
  uf: string
  regimeTributario: RegimeTributario | ''
}

export interface Membro {
  id: string
  usuarioId: string
  nome: string
  email: string
  perfil: PerfilAcesso
  ativo: boolean
}

/** Convite visto por quem administra a empresa. */
export interface Convite extends Entidade {
  email: string
  perfil: PerfilAcesso
  /** Instante ISO 8601. */
  expiraEm: string
}

/** Convite visto por quem foi convidado. */
export interface ConviteRecebido {
  id: string
  empresaNome: string
  perfil: PerfilAcesso
  expiraEm: string
}

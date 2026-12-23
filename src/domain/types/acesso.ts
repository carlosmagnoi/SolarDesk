export type PerfilAcesso =
  | 'proprietario' | 'administrador' | 'financeiro' | 'comercial'
  | 'gestor_obras' | 'almoxarife' | 'instalador' | 'contador'

/** Empresa que a pessoa autenticada pode abrir. Só orienta a interface: quem autoriza é o banco (RN-18). */
export interface VinculoEmpresa {
  empresaId: string
  empresaNome: string
  perfil: PerfilAcesso
}

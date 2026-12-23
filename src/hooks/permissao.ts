import { type AcaoCadastro, pode, type RecursoCadastro } from '@/domain/calculations/cadastros'
import { useAmbiente } from './ambiente'

/** O que o perfil da pessoa pode fazer na empresa aberta. Só orienta a tela: quem autoriza é o banco (RN-19). */
export function usePermissao() {
  const ambiente = useAmbiente()
  return (acao: AcaoCadastro, recurso: RecursoCadastro) => ambiente.tipo === 'empresa' && pode(ambiente.vinculo.perfil, acao, recurso)
}

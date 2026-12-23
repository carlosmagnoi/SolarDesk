import { createContext, use } from 'react'
import type { ServicoCadastros } from '@/services/cadastros'

export const CadastrosContext = createContext<ServicoCadastros | null>(null)

/** Cadastros da empresa aberta. Não existe na demonstração. */
export function useCadastros(): ServicoCadastros {
  const cadastros = use(CadastrosContext)
  if (!cadastros) throw new Error('useCadastros exige uma empresa aberta')
  return cadastros
}

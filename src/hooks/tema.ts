import { createContext, use } from 'react'

export type PreferenciaTema = 'claro' | 'escuro' | 'sistema'

export const CHAVE_TEMA = 'solardesk:tema'

export const TemaContext = createContext<{
  preferencia: PreferenciaTema
  escuro: boolean
  definir: (preferencia: PreferenciaTema) => void
} | null>(null)

export function useTema() {
  const tema = use(TemaContext)
  if (!tema) throw new Error('useTema exige TemaProvider')
  return tema
}

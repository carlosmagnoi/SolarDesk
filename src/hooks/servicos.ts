import { createContext, use } from 'react'
import type { Servicos } from '@/services'

export const ServicosContext = createContext<Servicos | null>(null)

export function useServicos(): Servicos {
  const servicos = use(ServicosContext)
  if (!servicos) throw new Error('useServicos exige ServicosContext')
  return servicos
}

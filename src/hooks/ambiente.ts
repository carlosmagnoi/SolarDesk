import { createContext, use } from 'react'
import type { VinculoEmpresa } from '@/domain/types'

/** Onde a pessoa está: na demonstração ou em uma empresa real. */
export type Ambiente =
  | { tipo: 'demo'; prefixo: string }
  | {
      tipo: 'empresa'
      prefixo: string
      vinculo: VinculoEmpresa
      vinculos: VinculoEmpresa[]
      /** Relê os vínculos depois de mudar o nome ou o logotipo. */
      recarregar: () => void
    }

export const AmbienteContext = createContext<Ambiente | null>(null)

export function useAmbiente(): Ambiente {
  const ambiente = use(AmbienteContext)
  if (!ambiente) throw new Error('useAmbiente exige AmbienteContext')
  return ambiente
}

/** Transforma a rota de um módulo no endereço dentro do ambiente atual: `/obras` vira `/demo/obras`. */
export function useEndereco() {
  const { prefixo } = useAmbiente()
  return (rota: string) => prefixo + (rota === '/' ? '' : rota.replace(/^\/\?/, '?'))
}

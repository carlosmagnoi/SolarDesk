import { createContext, use } from 'react'
import type { Servicos } from '@/services'
import type { ServicoConta } from '@/services/conta'
import type { ServicoEmpresas } from '@/services/empresas'

export interface Aplicacao {
  servicosDemo: Servicos
  conta: ServicoConta
  empresas: ServicoEmpresas
  /** Serviços sobre os dados reais de uma empresa. */
  servicosDaEmpresa: (empresaId: string) => Servicos
}

export const AplicacaoContext = createContext<Aplicacao | null>(null)

export function useAplicacao(): Aplicacao {
  const aplicacao = use(AplicacaoContext)
  if (!aplicacao) throw new Error('useAplicacao exige AplicacaoContext')
  return aplicacao
}

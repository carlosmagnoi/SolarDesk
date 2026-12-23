import { createContext, use } from 'react'
import type { Usuario } from '@/domain/types'
import type { Falha } from '@/services/falhas'

export type Sessao =
  | { status: 'carregando' }
  /** `encerrada`: havia uma sessão nesta visita e ela terminou sem a pessoa pedir. */
  | { status: 'visitante'; encerrada: boolean }
  | { status: 'autenticada'; usuario: Usuario }
  /** Sem configuração ou sem rede: não dá para saber se há sessão. */
  | { status: 'indisponivel'; motivo: Falha; tentarNovamente: () => void }

export const SessaoContext = createContext<{ sessao: Sessao; sair: () => Promise<void> } | null>(null)

export function useSessao() {
  const contexto = use(SessaoContext)
  if (!contexto) throw new Error('useSessao exige ProvedorSessao')
  return contexto
}

/** Só dentro de rotas protegidas. */
export function useUsuario(): Usuario {
  const { sessao } = useSessao()
  if (sessao.status !== 'autenticada') throw new Error('useUsuario exige sessão')
  return sessao.usuario
}

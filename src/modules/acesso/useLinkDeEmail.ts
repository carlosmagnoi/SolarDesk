import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAplicacao } from '@/hooks/aplicacao'
import type { LinkDeEmail } from '@/services/conta'
import { type Falha, motivoDaFalha } from '@/services/falhas'

export type EstadoDoLink =
  /** Página aberta sem link. */
  | { status: 'ausente' }
  /** O link traz um token que vale uma vez: só é usado quando a pessoa clica, e não por um leitor automático de e-mails. */
  | { status: 'aguardando_clique'; confirmar: () => void }
  | { status: 'verificando' }
  | { status: 'aceito' }
  | { status: 'recusado'; motivo: Falha }

function lerLink(busca: string, fragmento: string, tipo: 'email' | 'recovery'): LinkDeEmail | { erro: Falha } | null {
  const parametros = new URLSearchParams(busca)
  // O Supabase repete o erro no fragmento em alguns fluxos.
  const erro = parametros.get('error') ?? new URLSearchParams(fragmento.replace(/^#/, '')).get('error')
  if (erro) return { erro: 'link_invalido' }
  const codigo = parametros.get('code')
  if (codigo) return { codigo }
  const token = parametros.get('token_hash')
  return token ? { token, tipo } : null
}

/** Usa o link do e-mail uma única vez e o retira do endereço e do histórico. */
export function useLinkDeEmail(tipo: 'email' | 'recovery'): EstadoDoLink {
  const { conta } = useAplicacao()
  const { search, hash, pathname } = useLocation()
  const navegar = useNavigate()
  const [link] = useState(() => lerLink(search, hash, tipo))
  const usado = useRef(false)
  const [estado, setEstado] = useState<EstadoDoLink['status']>(() =>
    !link ? 'ausente' : 'erro' in link ? 'recusado' : 'token' in link ? 'aguardando_clique' : 'verificando',
  )
  const [motivo, setMotivo] = useState<Falha>('link_invalido')

  const usar = () => {
    if (usado.current || !link || 'erro' in link) return
    usado.current = true
    setEstado('verificando')
    conta.usarLink(link).then(
      () => setEstado('aceito'),
      (erro: unknown) => {
        setMotivo(motivoDaFalha(erro))
        setEstado('recusado')
      },
    )
  }
  const iniciar = useRef(usar)
  useEffect(() => {
    if (link) void navegar(pathname, { replace: true })
    if (link && 'codigo' in link) iniciar.current()
  }, [link, navegar, pathname])

  if (estado === 'recusado') return { status: estado, motivo }
  if (estado === 'aguardando_clique') return { status: estado, confirmar: usar }
  return { status: estado }
}

import { Navigate, Outlet, useLocation } from 'react-router'
import { useSessao } from '@/hooks/sessao'
import { SessaoPendente } from '@/modules/acesso/SessaoPendente'

/** Rotas protegidas. É só a porta da interface: quem protege os dados é o banco (RN-18). */
export function ExigirSessao() {
  const { sessao } = useSessao()
  const { pathname, search } = useLocation()
  if (sessao.status === 'visitante') {
    return <Navigate to="/entrar" replace state={{ de: pathname + search, encerrada: sessao.encerrada }} />
  }
  if (sessao.status !== 'autenticada') return <SessaoPendente sessao={sessao} />
  // Outra pessoa na mesma aba: remonta tudo, sem reaproveitar o que já foi lido.
  return <Outlet key={sessao.usuario.id} />
}

/** Entrar e cadastrar: quem já tem sessão segue para onde ia. */
export function SomenteVisitante() {
  const { sessao } = useSessao()
  const estado = useLocation().state as { de?: string } | null
  if (sessao.status === 'autenticada') return <Navigate to={estado?.de ?? '/'} replace />
  if (sessao.status !== 'visitante') return <SessaoPendente sessao={sessao} />
  return <Outlet />
}

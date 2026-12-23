import { Link, Outlet } from 'react-router'
import { Marca } from '@/components/ui/Marca'
import { useUsuario } from '@/hooks/sessao'
import { BotaoSair } from '@/modules/acesso/BotaoSair'

/** Páginas da pessoa autenticada antes de entrar em uma empresa. */
export function LayoutConta() {
  const { email } = useUsuario()
  return (
    <div className="min-h-dvh">
      <header className="menu-lateral bg-marca-escura text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-4 md:px-6">
          <Link to="/empresas" aria-label="SolarDesk, suas empresas"><Marca /></Link>
          <p className="ml-auto min-w-0 truncate text-white/80 max-sm:sr-only">{email}</p>
          <BotaoSair className="text-white/80 hover:bg-white/10 hover:text-white max-sm:ml-auto" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 py-8 md:p-6 md:py-10"><Outlet /></main>
    </div>
  )
}

import { Moon, Sun } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { Marca } from '@/components/ui/Marca'
import { useTema } from '@/hooks/tema'

/** Telas de entrada: marca à esquerda no computador e no topo no celular. */
export function LayoutAcesso() {
  const { escuro, definir } = useTema()
  const IconeTema = escuro ? Sun : Moon
  return (
    <div className="flex min-h-dvh flex-col bg-superficie lg:grid lg:grid-cols-[minmax(22rem,5fr)_7fr]">
      <aside className="menu-lateral relative flex flex-col overflow-hidden bg-marca-escura px-5 py-4 text-white lg:justify-between lg:p-10">
        <Link to="/entrar" aria-label="SolarDesk, página de entrada" className="self-start"><Marca /></Link>
        <p className="relative z-10 hidden max-w-[16ch] text-[2.5rem] leading-[1.1] font-semibold tracking-tight text-balance lg:block">
          Saiba quanto cada obra deixa de lucro.
        </p>
        {/* As barras da marca, ampliadas. */}
        <svg viewBox="0 0 18 18" aria-hidden className="pointer-events-none absolute -right-16 -bottom-px hidden w-[26rem] fill-white/5 lg:block">
          <path d="M0 18v-6h4.5v6zM6.75 18V7h4.5v11zM13.5 18V0H18v18z" />
        </svg>
      </aside>
      <div className="flex flex-1 flex-col">
        <div className="flex justify-end p-3 max-lg:absolute max-lg:top-0 max-lg:right-0 max-lg:p-2">
          <Botao
            variante="discreto" aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} onClick={() => definir(escuro ? 'claro' : 'escuro')}
            className="max-lg:text-white/80 max-lg:hover:bg-white/10 max-lg:hover:text-white"
          >
            <IconeTema aria-hidden className="size-5" />
          </Botao>
        </div>
        <main className="flex flex-1 justify-center px-5 py-10 lg:items-center lg:py-0"><Outlet /></main>
        <p className="p-5 text-center text-texto-suave lg:p-8">
          Quer conhecer antes? <Link to="/demo" className="font-medium text-acao underline-offset-4 hover:underline">Abrir a demonstração</Link>
        </p>
      </div>
    </div>
  )
}

import { Building2, Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Ambiente } from '@/hooks/ambiente'
import { useUsuario } from '@/hooks/sessao'
import { classes } from '@/lib/classes'
import { BotaoSair } from '@/modules/acesso/BotaoSair'
import { LogotipoEmpresa } from '@/modules/empresas/LogotipoEmpresa'
import { PERFIL_ACESSO } from '@/modules/rotulos'

const ITEM = 'flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5 hover:bg-superficie-2'

/** Empresa atual, troca de empresa e saída. */
export function MenuConta({ ambiente: { vinculo, vinculos } }: { ambiente: Extract<Ambiente, { tipo: 'empresa' }> }) {
  const usuario = useUsuario()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (evento: Event) => {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      setAberto(false)
      botao.current?.focus()
    }
    // focusin fecha o painel quando o Tab sai dele.
    document.addEventListener('pointerdown', fora)
    document.addEventListener('focusin', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('focusin', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <div ref={raiz} className="relative -mr-2">
      <button
        ref={botao} type="button" aria-expanded={aberto} aria-controls="menu-conta" onClick={() => setAberto(!aberto)}
        aria-label={`Empresa ${vinculo.empresaNome}. Abrir menu da conta`}
        className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-superficie-2"
      >
        <LogotipoEmpresa empresaId={vinculo.empresaId} nome={vinculo.empresaNome} versao={vinculo.logotipoEm} />
        <span className="max-w-48 truncate font-medium max-md:hidden">{vinculo.empresaNome}</span>
        <ChevronDown aria-hidden className={classes('size-4 text-texto-suave transition-transform', aberto && 'rotate-180')} />
      </button>
      {aberto && (
        <div id="menu-conta" className="absolute top-full right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-borda bg-superficie p-2 shadow-lg">
          <ul aria-label="Suas empresas" className="max-h-72 overflow-y-auto">
            {vinculos.map((item) => {
              const atual = item.empresaId === vinculo.empresaId
              return (
                <li key={item.empresaId}>
                  <Link to={`/empresa/${item.empresaId}`} aria-current={atual ? 'true' : undefined} className={ITEM} onClick={() => setAberto(false)}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.empresaNome}</span>
                      <span className="block text-xs text-texto-suave">{PERFIL_ACESSO[item.perfil].texto}</span>
                    </span>
                    {atual && <Check aria-hidden className="size-4 text-acao" />}
                  </Link>
                </li>
              )
            })}
          </ul>
          <Link to="/empresas" className={classes(ITEM, 'text-texto-suave')}>
            <Building2 aria-hidden className="size-4" /> Empresas e convites
          </Link>
          <div className="mt-2 border-t border-borda px-3 pt-3 pb-1">
            {usuario.nome && <p className="truncate font-medium">{usuario.nome}</p>}
            <p className="truncate text-xs text-texto-suave">{usuario.email}</p>
            <BotaoSair className="mt-1 -ml-3" />
          </div>
        </div>
      )}
    </div>
  )
}

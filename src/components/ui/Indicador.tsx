import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { classes } from '@/lib/classes'

export interface IndicadorProps {
  rotulo: string
  valor: string
  apoio?: ReactNode
  /** Rota do módulo que detalha o número. */
  para?: string
}

export function Indicador({ rotulo, valor, apoio, para }: IndicadorProps) {
  return (
    <div className="relative min-w-0 rounded-xl border border-borda bg-superficie p-4 transition-colors has-[a:hover]:border-acao">
      <dt className="text-texto-suave">
        {para ? (
          <Link to={para} className="after:absolute after:inset-0 after:rounded-xl">{rotulo}</Link>
        ) : (
          rotulo
        )}
      </dt>
      <dd className="mt-1">
        <span className="block text-lg font-semibold tracking-tight sm:text-xl">{valor}</span>
        {apoio && <span className="mt-1 block text-xs text-texto-suave">{apoio}</span>}
      </dd>
    </div>
  )
}

export function GrupoIndicadores({ titulo, porLinha = 4, children }: { titulo?: string; porLinha?: 3 | 4; children: ReactNode }) {
  return (
    <section>
      {titulo && <h2 className="mb-3 text-base font-semibold">{titulo}</h2>}
      <dl className={classes('grid grid-cols-2 gap-3', porLinha === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>{children}</dl>
    </section>
  )
}

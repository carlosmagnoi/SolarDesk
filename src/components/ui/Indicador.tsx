import { Children, type ReactNode } from 'react'
import { classes } from '@/lib/classes'
import { LinkInterno } from './LinkInterno'

export interface IndicadorProps {
  rotulo: string
  valor: string
  apoio?: ReactNode
  /** Rota do módulo que detalha o número. */
  para?: string
  /** Só para valor que pede ação; o texto de apoio deve explicar o motivo. */
  tom?: 'normal' | 'critico'
}

export function Indicador({ rotulo, valor, apoio, para, tom = 'normal' }: IndicadorProps) {
  return (
    <div className={classes('relative min-w-0 bg-superficie p-4 transition-colors sm:px-5', para && 'hover:bg-superficie-2')}>
      <dt className="text-texto-suave">
        {para ? (
          <LinkInterno to={para} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-acao">{rotulo}</LinkInterno>
        ) : (
          rotulo
        )}
      </dt>
      <dd className="mt-1">
        <span className={classes('block text-lg font-semibold tracking-tight sm:text-xl', tom === 'critico' && 'text-critico')}>{valor}</span>
        {apoio && <span className="mt-1 block text-xs text-texto-suave">{apoio}</span>}
      </dd>
    </div>
  )
}

const COLUNAS: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 6: 'lg:grid-cols-3' }

/** Uma só superfície dividida por linhas finas, em vez de um cartão por número. */
export function GrupoIndicadores({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <section>
      {titulo && <h2 className="mb-3 text-base font-semibold">{titulo}</h2>}
      <dl
        className={classes(
          'grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-borda bg-borda max-lg:[&>:last-child:nth-child(odd)]:col-span-2',
          COLUNAS[Children.count(children)] ?? 'lg:grid-cols-4',
        )}
      >
        {children}
      </dl>
    </section>
  )
}

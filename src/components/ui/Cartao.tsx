import { type ReactNode, useId } from 'react'
import { classes } from '@/lib/classes'

interface CartaoProps {
  titulo?: string
  descricao?: string
  acoes?: ReactNode
  children: ReactNode
  className?: string
}

export function Cartao({ titulo, descricao, acoes, children, className }: CartaoProps) {
  const id = useId()
  return (
    <section
      aria-labelledby={titulo ? id : undefined}
      className={classes('min-w-0 rounded-xl border border-borda bg-superficie p-4 md:p-5', className)}
    >
      {titulo && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={id} className="text-base font-semibold">{titulo}</h2>
            {descricao && <p className="mt-0.5 text-texto-suave">{descricao}</p>}
          </div>
          {acoes}
        </header>
      )}
      {children}
    </section>
  )
}

import { ChevronDown } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { classes } from '@/lib/classes'

interface ExpansivelProps {
  titulo: string
  descricao?: string
  /** Só é montado ao abrir: o que está fechado não busca nem desenha nada. */
  children: ReactNode
}

/** Informação secundária, a um toque de distância. */
export function Expansivel({ titulo, descricao, children }: ExpansivelProps) {
  const [aberto, setAberto] = useState(false)
  const id = useId()
  return (
    <section>
      <h2>
        <button
          type="button" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-borda bg-superficie px-4 py-2.5 text-left transition-colors hover:bg-superficie-2"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">{titulo}</span>
            {descricao && <span className="block text-texto-suave">{descricao}</span>}
          </span>
          <ChevronDown aria-hidden className={classes('size-5 shrink-0 text-texto-suave transition-transform duration-200', aberto && 'rotate-180')} />
        </button>
      </h2>
      <div id={id} hidden={!aberto} className="mt-4 animate-surgir space-y-4">{aberto && children}</div>
    </section>
  )
}

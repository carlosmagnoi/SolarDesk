import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { useCelular } from '@/hooks/useCelular'
import { classes } from '@/lib/classes'
import { Botao } from './Botao'

interface PainelFiltrosProps {
  rotulo: string
  /** Quantos filtros estão em uso, para a pessoa saber mesmo com o painel fechado. */
  ativos: number
  /** Disposição dos campos no computador. */
  className?: string
  children: ReactNode
}

/** Filtros à vista no computador e recolhidos atrás de um botão no celular. */
export function PainelFiltros({ rotulo, ativos, className, children }: PainelFiltrosProps) {
  const celular = useCelular()
  const [aberto, setAberto] = useState(false)
  const id = useId()
  if (!celular) return <div role="group" aria-label={rotulo} className={classes('flex flex-wrap items-end gap-3', className)}>{children}</div>
  return (
    <div className="w-full">
      <Botao className="w-full" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}>
        <SlidersHorizontal aria-hidden className="size-5" />
        Filtros
        {ativos > 0 && <span className="rounded-full bg-acao px-2 text-xs leading-5 text-sobre-acao">{ativos}<span className="sr-only"> em uso</span></span>}
      </Botao>
      <div id={id} role="group" aria-label={rotulo} hidden={!aberto} className={classes('mt-3 animate-surgir grid gap-3 rounded-xl border border-borda bg-superficie-2 p-4', !aberto && 'hidden')}>{children}</div>
    </div>
  )
}

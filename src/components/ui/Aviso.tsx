import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { classes } from '@/lib/classes'

const TONS = {
  info: { icone: Info, estilo: 'bg-info-fundo text-info' },
  positivo: { icone: CircleCheck, estilo: 'bg-positivo-fundo text-positivo' },
  alerta: { icone: TriangleAlert, estilo: 'bg-alerta-fundo text-alerta' },
  critico: { icone: CircleAlert, estilo: 'bg-critico-fundo text-critico' },
}

interface AvisoProps {
  tom?: keyof typeof TONS
  titulo: string
  children?: ReactNode
  /** Resultado de uma ação: o leitor de tela anuncia assim que aparece. */
  anunciar?: boolean
}

export function Aviso({ tom = 'info', titulo, children, anunciar = false }: AvisoProps) {
  const { icone: Icone, estilo } = TONS[tom]
  return (
    <div role={anunciar ? (tom === 'critico' ? 'alert' : 'status') : 'note'} className={classes('flex gap-3 rounded-xl p-4 text-left', estilo)}>
      <Icone aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{titulo}</p>
        {children && <div className="mt-0.5 text-texto">{children}</div>}
      </div>
    </div>
  )
}

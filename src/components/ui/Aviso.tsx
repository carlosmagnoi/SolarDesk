import { Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { classes } from '@/lib/classes'

export function Aviso({ tom = 'info', titulo, children }: { tom?: 'info' | 'alerta'; titulo: string; children: ReactNode }) {
  const Icone = tom === 'alerta' ? TriangleAlert : Info
  return (
    <div
      role="note"
      className={classes('flex gap-3 rounded-xl p-4', tom === 'alerta' ? 'bg-alerta-fundo text-alerta' : 'bg-info-fundo text-info')}
    >
      <Icone aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="font-semibold">{titulo}</p>
        <div className="mt-0.5 text-texto">{children}</div>
      </div>
    </div>
  )
}

import type { ReactNode } from 'react'
import { classes } from '@/lib/classes'

const TONS = {
  neutro: 'bg-superficie-2 text-texto-suave ring-1 ring-inset ring-borda',
  positivo: 'bg-positivo-fundo text-positivo',
  alerta: 'bg-alerta-fundo text-alerta',
  critico: 'bg-critico-fundo text-critico',
  info: 'bg-info-fundo text-info',
}
export type TomSelo = keyof typeof TONS

export function Selo({ tom = 'neutro', children }: { tom?: TomSelo; children: ReactNode }) {
  return (
    <span className={classes('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONS[tom])}>
      {children}
    </span>
  )
}

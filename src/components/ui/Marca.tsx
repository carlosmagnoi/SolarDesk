import { classes } from '@/lib/classes'

/** `clara`: sobre as superfícies da página, e não sobre o verde escuro. */
export function Marca({ compacta = false, clara = false }: { compacta?: boolean; clara?: boolean }) {
  return (
    <span className={classes('flex items-center gap-2.5', clara ? 'text-texto' : 'text-white')}>
      <svg viewBox="0 0 18 18" aria-hidden className={classes('size-6 shrink-0', clara ? 'fill-marca' : 'fill-marca-destaque')}>
        <path d="M0 18v-6h4.5v6zM6.75 18V7h4.5v11zM13.5 18V0H18v18z" />
      </svg>
      <span className={compacta ? 'sr-only' : 'text-lg font-semibold tracking-tight'}>SolarDesk</span>
    </span>
  )
}

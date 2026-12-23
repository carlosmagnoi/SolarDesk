export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-white">
      <svg viewBox="0 0 18 18" aria-hidden className="size-6 shrink-0 fill-marca-destaque">
        <path d="M0 18v-6h4.5v6zM6.75 18V7h4.5v11zM13.5 18V0H18v18z" />
      </svg>
      <span className={compacta ? 'sr-only' : 'text-lg font-semibold tracking-tight'}>SolarDesk</span>
    </span>
  )
}

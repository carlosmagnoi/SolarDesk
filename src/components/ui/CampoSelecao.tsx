import type { ComponentProps } from 'react'
import { classes } from '@/lib/classes'

/** Lista nativa com rótulo visível: funciona por teclado e abre o seletor do celular. */
export function CampoSelecao({ rotulo, className, ...props }: ComponentProps<'select'> & { rotulo: string }) {
  return (
    <label className={classes('block min-w-0 text-xs text-texto-suave', className)}>
      {rotulo}
      <select className="mt-1 block min-h-10 w-full truncate rounded-lg border border-borda bg-superficie px-3 text-sm text-texto transition-colors hover:border-texto-suave" {...props} />
    </label>
  )
}

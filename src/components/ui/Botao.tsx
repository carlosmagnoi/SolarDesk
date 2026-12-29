import type { ComponentProps } from 'react'
import { classes } from '@/lib/classes'

const VARIANTES = {
  primario: 'bg-acao text-sobre-acao hover:opacity-90',
  secundario: 'border border-borda bg-superficie text-texto hover:bg-superficie-2',
  discreto: 'text-texto-suave hover:bg-superficie-2 hover:text-texto',
}

export function Botao({
  variante = 'secundario',
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variante?: keyof typeof VARIANTES }) {
  return (
    <button
      type={type}
      className={classes(
        'inline-flex min-h-11 md:min-h-10 items-center justify-center gap-2 rounded-lg px-3 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  )
}

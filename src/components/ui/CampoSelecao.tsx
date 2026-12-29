import { type ComponentProps, useId } from 'react'
import { classes } from '@/lib/classes'

interface CampoSelecaoProps extends Omit<ComponentProps<'select'>, 'id'> {
  rotulo: string
  /** Mesmo tamanho de CampoTexto, para formulários. Sem ele, o rótulo é discreto, para filtros. */
  formulario?: boolean
  dica?: string
  erro?: string | undefined
}

/** Lista nativa com rótulo visível: funciona por teclado e abre o seletor do celular. */
export function CampoSelecao({ rotulo, formulario = false, dica, erro, className, ...props }: CampoSelecaoProps) {
  const id = useId()
  const apoio = erro ?? dica
  return (
    <div className={classes('min-w-0', className)}>
      <label htmlFor={id} className={formulario ? 'mb-1.5 block font-medium' : 'mb-1 block text-xs text-texto-suave'}>{rotulo}</label>
      <select
        id={id} aria-invalid={erro ? true : undefined} aria-describedby={apoio ? `${id}-apoio` : undefined}
        className={classes(
          'block w-full truncate rounded-lg border bg-superficie px-3 text-texto transition-colors',
          formulario ? 'min-h-11 text-base sm:text-sm' : 'min-h-11 text-base sm:text-sm md:min-h-10',
          erro ? 'border-critico' : 'border-borda hover:border-texto-suave',
        )}
        {...props}
      />
      {apoio && <p id={`${id}-apoio`} className={classes('mt-1.5 text-xs', erro ? 'text-critico' : 'text-texto-suave')}>{apoio}</p>}
    </div>
  )
}

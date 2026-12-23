import { type ComponentProps, useId } from 'react'
import { classes } from '@/lib/classes'

interface CampoAreaProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  rotulo: string
  dica?: string
  erro?: string | undefined
  opcional?: boolean
}

/** Texto de várias linhas, com o mesmo rótulo, dica e erro de `CampoTexto`. */
export function CampoArea({ rotulo, dica, erro, opcional, className, rows = 3, ...props }: CampoAreaProps) {
  const id = useId()
  const apoio = erro ?? dica
  return (
    <div className={classes('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {rotulo}{opcional && <span className="font-normal text-texto-suave"> (opcional)</span>}
      </label>
      <textarea
        id={id} rows={rows} aria-invalid={erro ? true : undefined} aria-describedby={apoio ? `${id}-apoio` : undefined}
        className={classes(
          'block w-full rounded-lg border bg-superficie px-3 py-2.5 text-base text-texto transition-colors placeholder:text-texto-suave sm:text-sm',
          erro ? 'border-critico' : 'border-borda hover:border-texto-suave',
        )}
        {...props}
      />
      {apoio && <p id={`${id}-apoio`} className={classes('mt-1.5 text-xs', erro ? 'text-critico' : 'text-texto-suave')}>{apoio}</p>}
    </div>
  )
}

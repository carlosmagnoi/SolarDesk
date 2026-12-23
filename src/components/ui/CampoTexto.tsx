import { Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { classes } from '@/lib/classes'

interface CampoTextoProps extends Omit<ComponentProps<'input'>, 'id'> {
  rotulo: string
  dica?: ReactNode
  erro?: string | undefined
  /** Acrescenta "(opcional)" ao rótulo. */
  opcional?: boolean
}

const ENTRADA =
  'block min-h-11 w-full rounded-lg border bg-superficie px-3 text-base text-texto transition-colors placeholder:text-texto-suave sm:text-sm'

/** Campo com rótulo visível, dica e erro ligados para leitores de tela. */
export function CampoTexto({ rotulo, dica, erro, opcional, className, type = 'text', ...props }: CampoTextoProps) {
  const id = useId()
  const [visivel, setVisivel] = useState(false)
  const senha = type === 'password'
  const Icone = visivel ? EyeOff : Eye
  const apoio = erro ?? dica
  return (
    <div className={classes('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {rotulo}{opcional && <span className="font-normal text-texto-suave"> (opcional)</span>}
      </label>
      <div className="relative">
        <input
          id={id} type={senha && visivel ? 'text' : type} aria-invalid={erro ? true : undefined} aria-describedby={apoio ? `${id}-apoio` : undefined}
          className={classes(ENTRADA, erro ? 'border-critico' : 'border-borda hover:border-texto-suave', senha && 'pr-11')}
          {...props}
        />
        {senha && (
          <button
            type="button" aria-label={visivel ? `Ocultar ${rotulo.toLowerCase()}` : `Mostrar ${rotulo.toLowerCase()}`} onClick={() => setVisivel(!visivel)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-texto-suave hover:text-texto"
          >
            <Icone aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {apoio && <p id={`${id}-apoio`} className={classes('mt-1.5 text-xs', erro ? 'text-critico' : 'text-texto-suave')}>{apoio}</p>}
    </div>
  )
}

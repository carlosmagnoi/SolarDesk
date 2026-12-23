import { LoaderCircle } from 'lucide-react'
import type { ComponentProps } from 'react'
import { classes } from '@/lib/classes'
import { Botao } from './Botao'

/** Botão de gravação. Usa aria-disabled, e não disabled, para o foco do teclado não se perder durante o envio. */
export function BotaoEnvio({ enviando, className, children, onClick, type = 'submit', ...props }: ComponentProps<typeof Botao> & { enviando: boolean }) {
  return (
    <Botao
      type={type} variante="primario" aria-disabled={enviando} className={classes('px-4 aria-disabled:cursor-wait aria-disabled:opacity-70', className)}
      onClick={(evento) => (enviando ? evento.preventDefault() : onClick?.(evento))} {...props}
    >
      {enviando && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </Botao>
  )
}

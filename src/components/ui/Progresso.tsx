import { classes } from '@/lib/classes'

const TONS = { normal: 'bg-acao', parado: 'bg-texto-suave', critico: 'bg-critico' }

interface ProgressoProps {
  /** O que está sendo medido, para leitores de tela. */
  rotulo: string
  /** Em pontos-base (100% = 10.000). A barra para no fim; o texto diz quanto passou. */
  valor: number
  /** Como o valor é lido, por extenso. */
  texto: string
  tom?: keyof typeof TONS
}

/** Barra fina. O texto visível fica por conta de quem usa: a cor e o comprimento nunca informam sozinhos. */
export function Progresso({ rotulo, valor, texto, tom = 'normal' }: ProgressoProps) {
  const limitado = Math.min(Math.max(valor, 0), 10_000)
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(limitado / 100)} aria-valuetext={texto} className="h-1.5 overflow-hidden rounded-full bg-borda">
      <div className={classes('h-full rounded-full transition-[width] duration-200', TONS[tom])} style={{ width: `${limitado / 100}%` }} />
    </div>
  )
}

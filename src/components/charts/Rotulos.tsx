import type { ReactNode } from 'react'

interface DicaProps<T> {
  active?: boolean
  payload?: readonly { payload?: unknown }[]
  titulo: (dado: T) => string
  linhas: (dado: T) => { rotulo: string; valor: string; cor?: string }[]
}

/** Dica única para todos os gráficos: lê a linha de dados e a formata. */
export function Dica<T>({ active, payload, titulo, linhas }: DicaProps<T>): ReactNode {
  const dado = payload?.[0]?.payload as T | undefined
  if (!active || !dado) return null
  return (
    <div className="rounded-lg border border-borda bg-superficie px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold">{titulo(dado)}</p>
      <dl className="space-y-0.5">
        {linhas(dado).map((linha) => (
          <div key={linha.rotulo} className="flex items-center gap-4">
            <dt className="flex items-center gap-1.5 text-texto-suave">
              {linha.cor && <span aria-hidden className="size-2 rounded-sm" style={{ background: linha.cor }} />}
              {linha.rotulo}
            </dt>
            <dd className="ml-auto font-medium tabular-nums">{linha.valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Rótulo de categoria encurtado; o nome completo está na dica e na tabela. */
export function RotuloCategoria({ x = 0, y = 0, payload, limite }: { x?: number | string; y?: number | string; payload?: { value: string }; limite: number }) {
  const texto = payload?.value ?? ''
  return (
    <text x={x} y={y} dy="0.35em" textAnchor="end" fontSize={12} fill="var(--texto-suave)">
      {texto.length > limite ? `${texto.slice(0, limite - 1).trimEnd()}…` : texto}
    </text>
  )
}

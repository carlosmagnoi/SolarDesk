import type { ReactNode } from 'react'

/** Pares de rótulo e valor de um registro. */
export function ListaDeDados({ linhas }: { linhas: [rotulo: string, valor: ReactNode][] }) {
  return (
    <dl className="divide-y divide-borda">
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-texto-suave">{rotulo}</dt>
          <dd className="min-w-0 text-right break-words tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

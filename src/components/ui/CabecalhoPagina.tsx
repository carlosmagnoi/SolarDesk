import type { ReactNode } from 'react'

export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: string; descricao: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
      <title>{`${titulo} · SolarDesk`}</title>
      <div className="min-w-0">
        <h1 className="text-xl md:text-2xl font-semibold tracking-tight">{titulo}</h1>
        <p className="mt-0.5 md:mt-1 max-w-[70ch] text-texto-suave">{descricao}</p>
      </div>
      {acoes}
    </div>
  )
}

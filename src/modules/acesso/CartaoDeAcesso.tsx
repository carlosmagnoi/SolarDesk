import { type ReactNode, useEffect, useRef } from 'react'

export const ESTILO_LINK = 'font-medium text-acao underline-offset-4 hover:underline'

/** Título, texto e conteúdo de cada etapa de acesso. A cada etapa o foco vai para o título, e o Tab seguinte leva ao primeiro campo. */
export function CartaoDeAcesso({ titulo, descricao, children, rodape }: { titulo: string; descricao?: ReactNode; children?: ReactNode; rodape?: ReactNode }) {
  const cabecalho = useRef<HTMLHeadingElement>(null)
  useEffect(() => cabecalho.current?.focus({ preventScroll: true }), [titulo])
  return (
    <div className="animate-surgir w-full max-w-sm">
      <title>{`${titulo} · SolarDesk`}</title>
      <h1 ref={cabecalho} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{titulo}</h1>
      {descricao && <div className="mt-2 text-texto-suave">{descricao}</div>}
      {children && <div className="mt-6 space-y-4">{children}</div>}
      {rodape && <div className="mt-6 border-t border-borda pt-6 text-texto-suave">{rodape}</div>}
    </div>
  )
}

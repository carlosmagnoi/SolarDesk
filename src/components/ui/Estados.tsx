import { CircleAlert, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import { Botao } from './Botao'

export function EstadoCarregando({ rotulo = 'Carregando dados' }: { rotulo?: string }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{rotulo}…</span>
      <div aria-hidden className="grid animate-pulse gap-4 md:grid-cols-3">
        <div className="h-28 rounded-xl bg-borda/60" />
        <div className="h-28 rounded-xl bg-borda/60" />
        <div className="h-28 rounded-xl bg-borda/60" />
        <div className="h-72 rounded-xl bg-borda/60 md:col-span-3" />
      </div>
    </div>
  )
}

export function EstadoErro({ aoTentarNovamente }: { aoTentarNovamente: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-borda bg-superficie px-6 py-12 text-center">
      <CircleAlert aria-hidden className="size-6 text-critico" />
      <div>
        <p className="font-semibold">Não foi possível carregar os dados</p>
        <p className="mt-1 text-texto-suave">Nenhuma informação foi alterada. Tente carregar de novo.</p>
      </div>
      <Botao onClick={aoTentarNovamente}>Tentar novamente</Botao>
    </div>
  )
}

export function EstadoVazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Inbox aria-hidden className="size-6 text-texto-suave" />
      <p className="font-semibold">{titulo}</p>
      {children && <div className="text-texto-suave">{children}</div>}
    </div>
  )
}

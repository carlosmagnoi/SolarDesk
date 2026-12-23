import { Botao } from '@/components/ui/Botao'

export function ErroDaAplicacao() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <title>Erro · SolarDesk</title>
      <div>
        <h1 className="text-2xl font-semibold">Esta página não pôde ser exibida</h1>
        <p className="mt-2 mb-6 text-texto-suave">Recarregue para tentar de novo. Nenhum dado foi alterado.</p>
        <Botao variante="primario" onClick={() => window.location.reload()}>Recarregar</Botao>
      </div>
    </main>
  )
}

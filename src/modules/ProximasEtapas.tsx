import { Cartao } from '@/components/ui/Cartao'
import type { Modulo } from './catalogo'

export function ProximasEtapas({ modulo }: { modulo: Modulo }) {
  if (!modulo.previsto) return null
  return (
    <Cartao titulo="Em desenvolvimento" descricao={`Ainda não disponível. Previsto para a fase ${modulo.previsto.fase} do projeto.`}>
      <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
        {modulo.previsto.itens.map((item) => (
          <li key={item} className="border-l-2 border-borda pl-3">{item}</li>
        ))}
      </ul>
    </Cartao>
  )
}

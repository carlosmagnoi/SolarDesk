import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Botao } from './Botao'

interface PaginacaoProps {
  pagina: number
  porPagina: number
  total: number
  aoMudar: (pagina: number) => void
}

export function Paginacao({ pagina, porPagina, total, aoMudar }: PaginacaoProps) {
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  const inicio = (pagina - 1) * porPagina
  return (
    <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-texto-suave tabular-nums">{total === 0 ? 'Nenhum registro' : `${inicio + 1} a ${Math.min(inicio + porPagina, total)} de ${total}`}</p>
      {paginas > 1 && (
        <div className="flex items-center gap-2">
          <Botao disabled={pagina <= 1} onClick={() => aoMudar(pagina - 1)}><ChevronLeft aria-hidden className="size-4" />Anterior</Botao>
          <Botao disabled={pagina >= paginas} onClick={() => aoMudar(pagina + 1)}>Próxima<ChevronRight aria-hidden className="size-4" /></Botao>
        </div>
      )}
    </nav>
  )
}

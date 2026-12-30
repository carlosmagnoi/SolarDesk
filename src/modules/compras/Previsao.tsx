import { Selo } from '@/components/ui/Selo'
import { previsaoVencida } from '@/domain/calculations/compras'
import type { PedidoNaLista } from '@/domain/types'
import { AUSENTE, formatarData } from '@/lib/formatar'
import { hoje } from '@/lib/hoje'

export function Previsao({ pedido }: { pedido: Pick<PedidoNaLista, 'status' | 'previsaoEntrega'> }) {
  if (!pedido.previsaoEntrega) return AUSENTE
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {formatarData(pedido.previsaoEntrega)}{previsaoVencida(pedido, hoje()) && <Selo tom="alerta">Previsão vencida</Selo>}
    </span>
  )
}

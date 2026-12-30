import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import type { PedidoNaLista } from '@/domain/types'
import { formatarData, formatarMoeda } from '@/lib/formatar'
import { DESTINACAO_DA_COMPRA, STATUS_PEDIDO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'
import { Previsao } from './Previsao'

export const ROTA_PEDIDOS = '/compras/pedidos'
export const LINK = 'inline-flex min-h-11 items-center font-medium text-acao underline-offset-4 hover:underline md:min-h-0'

export const COLUNA_PARA = { titulo: 'Para', celula: ({ obra, destinacao }: PedidoNaLista) => (obra ? `${obra.codigo} · ${obra.nome}` : DESTINACAO_DA_COMPRA[destinacao]) }
export const COLUNAS_FINAIS = [
  { titulo: 'Data', celula: (linha: PedidoNaLista) => formatarData(linha.dataPedido) },
  { titulo: 'Previsão de entrega', celula: (linha: PedidoNaLista) => <Previsao pedido={linha} /> },
  { titulo: 'Situação', celula: (linha: PedidoNaLista) => <SeloStatus rotulo={STATUS_PEDIDO[linha.status]} /> },
  { titulo: 'Total', celula: (linha: PedidoNaLista) => formatarMoeda(linha.valorTotal), numerica: true },
]
export const COLUNA_PEDIDO: Coluna<{ id: string; numero: string }> = {
  titulo: 'Pedido', celula: ({ id, numero }) => <LinkInterno to={`${ROTA_PEDIDOS}/${id}`} className="whitespace-nowrap text-acao underline-offset-4 hover:underline">{numero}</LinkInterno>,
}

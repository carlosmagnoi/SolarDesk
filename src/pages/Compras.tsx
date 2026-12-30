import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { AUSENTE, formatarData, formatarMoeda, formatarMoedaCompacta } from '@/lib/formatar'
import { ComprasDaEmpresa } from '@/modules/compras/ComprasDaEmpresa'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import { CATEGORIA_CUSTO, STATUS_PEDIDO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.compras()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Pedido', celula: ({ pedido }) => <span className="whitespace-nowrap">{pedido.numero}</span> },
  { titulo: 'Fornecedor', celula: ({ fornecedor }) => fornecedor.nome },
  { titulo: 'Obra', celula: ({ obra }) => obra && <LinkInterno className="whitespace-nowrap text-acao underline-offset-4 hover:underline" to={`/obras/${obra.id}`}>{obra.codigo}</LinkInterno> },
  { titulo: 'Categoria', celula: ({ pedido }) => CATEGORIA_CUSTO[pedido.categoria] },
  { titulo: 'Data', celula: ({ pedido }) => formatarData(pedido.data) },
  { titulo: 'Situação', celula: ({ pedido }) => <SeloStatus rotulo={STATUS_PEDIDO[pedido.status]} /> },
  { titulo: 'Valor', celula: ({ pedido }) => formatarMoeda(pedido.valor), numerica: true },
  { titulo: 'Realizado', celula: ({ realizado }) => formatarMoeda(realizado), numerica: true },
  { titulo: 'Comprometido', celula: ({ comprometido }) => (comprometido === null ? AUSENTE : formatarMoeda(comprometido)), numerica: true },
]

function Demonstracao() {
  return (
    <PaginaConsulta
      modulo="compras" buscar={buscar} tituloTabela="Pedidos de compra" colunas={colunas} chave={(linha) => linha.pedido.id}
      indicadores={(dados) => [
        { rotulo: 'Comprometido', valor: formatarMoedaCompacta(dados.comprometido), apoio: 'Aprovado e ainda não realizado' },
        { rotulo: 'Pedidos aprovados', valor: String(dados.aprovados) },
        { rotulo: 'Fornecedores', valor: String(dados.fornecedores) },
      ]}
    />
  )
}

export default function Compras() {
  return useAmbiente().tipo === 'demo' ? <Demonstracao /> : <ComprasDaEmpresa />
}

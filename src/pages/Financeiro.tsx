import type { Coluna } from '@/components/ui/Tabela'
import { formatarData, formatarMoeda, formatarMoedaCompacta } from '@/lib/formatar'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import { SITUACAO_TITULO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.financeiro()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Título', celula: ({ titulo }) => titulo.descricao },
  { titulo: 'Tipo', celula: ({ titulo }) => <span className="whitespace-nowrap">{titulo.tipo === 'pagar' ? 'A pagar' : 'A receber'}</span> },
  { titulo: 'Vencimento', celula: ({ titulo }) => formatarData(titulo.vencimento) },
  { titulo: 'Situação', celula: ({ situacao }) => <SeloStatus rotulo={SITUACAO_TITULO[situacao]} /> },
  { titulo: 'Valor', celula: ({ titulo }) => formatarMoeda(titulo.valor), numerica: true },
  { titulo: 'Em aberto', celula: ({ saldo }) => formatarMoeda(saldo), numerica: true },
]

export default function Financeiro() {
  return (
    <PaginaConsulta
      modulo="financeiro" buscar={buscar} tituloTabela="Títulos em aberto" colunas={colunas} chave={(linha) => linha.titulo.id}
      vazio="Nenhum título em aberto"
      indicadores={({ receber, pagar }) => [
        { rotulo: 'A receber', valor: formatarMoedaCompacta(receber.total), apoio: `${formatarMoedaCompacta(receber.vencido)} em atraso` },
        { rotulo: 'A pagar', valor: formatarMoedaCompacta(pagar.total), apoio: `${formatarMoedaCompacta(pagar.vencido)} em atraso` },
      ]}
    />
  )
}

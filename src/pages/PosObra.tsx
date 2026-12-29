import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import { formatarData, formatarMoeda } from '@/lib/formatar'
import { AbasDeObras } from '@/modules/obras/AbasDeObras'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import { STATUS_CHAMADO, TIPO_CHAMADO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.posObra()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Chamado', celula: ({ chamado }) => chamado.descricao },
  { titulo: 'Tipo', celula: ({ chamado }) => TIPO_CHAMADO[chamado.tipo] },
  { titulo: 'Obra original', celula: ({ obra }) => <LinkInterno className="text-acao underline-offset-4 hover:underline" to={`/obras/${obra.id}`}>{obra.nome}</LinkInterno> },
  { titulo: 'Abertura', celula: ({ chamado }) => formatarData(chamado.abertura) },
  { titulo: 'Situação', celula: ({ chamado }) => <SeloStatus rotulo={STATUS_CHAMADO[chamado.status]} /> },
  { titulo: 'Custo', celula: ({ custo }) => formatarMoeda(custo), numerica: true },
]

export default function PosObra() {
  return (
    <PaginaConsulta
      modulo="pos-obra" buscar={buscar} tituloTabela="Chamados" colunas={colunas} chave={(linha) => linha.chamado.id}
      abas={<AbasDeObras atual="pos-obra" />}
      indicadores={(dados) => [
        { rotulo: 'Custo de pós-obra', valor: formatarMoeda(dados.custo), apoio: 'Lançado nas obras originais' },
        { rotulo: 'Chamados em aberto', valor: String(dados.abertos), apoio: `de ${dados.linhas.length} registrados` },
      ]}
    />
  )
}

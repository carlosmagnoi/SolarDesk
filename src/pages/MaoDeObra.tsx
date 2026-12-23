import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import { formatarMoeda, formatarMoedaCompacta, formatarPotencia, formatarQuantidade } from '@/lib/formatar'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.maoDeObra()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Obra', celula: ({ obra }) => <LinkInterno className="text-acao underline-offset-4 hover:underline" to={`/obras/${obra.id}`}>{obra.nome}</LinkInterno> },
  { titulo: 'Equipe', celula: ({ equipes }) => <span className="whitespace-nowrap">{equipes}</span> },
  { titulo: 'Potência', celula: ({ obra }) => formatarPotencia(obra.potenciaWp), numerica: true },
  { titulo: 'Horas de equipe', celula: ({ horas }) => formatarQuantidade(horas), numerica: true },
  { titulo: 'Custo', celula: ({ custo }) => formatarMoeda(custo), numerica: true },
]

export default function MaoDeObra() {
  return (
    <PaginaConsulta
      modulo="mao-de-obra" buscar={buscar} tituloTabela="Horas por obra" colunas={colunas} chave={(linha) => linha.obra.id}
      indicadores={(dados) => [
        { rotulo: 'Horas de equipe', valor: formatarQuantidade(dados.horas) },
        { rotulo: 'Custo apropriado', valor: formatarMoedaCompacta(dados.custo) },
        { rotulo: 'Equipes', valor: String(dados.equipes) },
      ]}
    />
  )
}

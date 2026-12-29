import type { Coluna } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { formatarMesCurto, formatarMoeda, formatarMoedaCompacta } from '@/lib/formatar'
import { AbasFinanceiras } from '@/modules/financeiro/AbasFinanceiras'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.tributario()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Competência', celula: ({ apuracao }) => formatarMesCurto(apuracao.competencia) },
  { titulo: 'Incidência', celula: ({ apuracao }) => <span className="whitespace-nowrap">{apuracao.descricao}</span> },
  { titulo: 'Débitos', celula: ({ apuracao }) => formatarMoeda(apuracao.debitos), numerica: true },
  { titulo: 'Créditos usados', celula: ({ apuracao }) => formatarMoeda(apuracao.creditos), numerica: true },
  { titulo: 'Devido', celula: ({ apuracao }) => formatarMoeda(apuracao.devido), numerica: true },
  { titulo: 'Pago', celula: ({ pago }) => formatarMoeda(pago), numerica: true },
]

export default function Tributario() {
  const demo = useAmbiente().tipo === 'demo'
  return (
    <PaginaConsulta
      modulo="tributario" buscar={buscar} tituloTabela="Apurações por competência" colunas={colunas} chave={(linha) => linha.apuracao.id}
      abas={<AbasFinanceiras atual="tributos" />}
      indicadores={(dados) => [
        { rotulo: 'Destacado nas saídas', valor: formatarMoedaCompacta(dados.destacado) },
        { rotulo: 'Créditos usados', valor: formatarMoedaCompacta(dados.recuperado) },
        { rotulo: 'Devido', valor: formatarMoedaCompacta(dados.devido), apoio: demo ? 'Valores fictícios, sem validade fiscal' : 'Sem validade fiscal' },
        { rotulo: 'Pago', valor: formatarMoedaCompacta(dados.pago), apoio: 'Pela data do pagamento' },
      ]}
    />
  )
}

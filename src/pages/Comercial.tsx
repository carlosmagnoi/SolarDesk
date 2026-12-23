import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import { formatarData, formatarMoeda, formatarMoedaCompacta } from '@/lib/formatar'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import { STATUS_CONTRATO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.contratos()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Contrato', celula: ({ contrato }) => <span className="whitespace-nowrap">{contrato.numero}</span> },
  { titulo: 'Cliente', celula: ({ cliente }) => cliente.nome },
  { titulo: 'Obra', celula: ({ obra }) => <LinkInterno className="whitespace-nowrap text-acao underline-offset-4 hover:underline" to={`/obras/${obra.id}`}>{obra.codigo}</LinkInterno> },
  { titulo: 'Assinatura', celula: ({ contrato }) => formatarData(contrato.dataAssinatura) },
  { titulo: 'Situação', celula: ({ contrato }) => <SeloStatus rotulo={STATUS_CONTRATO[contrato.status]} /> },
  { titulo: 'Valor', celula: ({ contrato }) => formatarMoeda(contrato.valor), numerica: true },
]

export default function Comercial() {
  return (
    <PaginaConsulta
      modulo="comercial" buscar={buscar} tituloTabela="Contratos" colunas={colunas} chave={(linha) => linha.contrato.id}
      indicadores={(dados) => [
        { rotulo: 'Total contratado', valor: formatarMoedaCompacta(dados.valorTotal), apoio: `${dados.linhas.length} contratos` },
        { rotulo: 'Em contratos vigentes', valor: formatarMoedaCompacta(dados.valorVigente), apoio: `${dados.vigentes} contratos` },
      ]}
    />
  )
}

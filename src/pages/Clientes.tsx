import type { Coluna } from '@/components/ui/Tabela'
import { formatarMoeda } from '@/lib/formatar'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.clientes()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Cliente', celula: ({ cliente }) => cliente.nome },
  { titulo: 'Tipo', celula: ({ cliente }) => (cliente.tipo === 'pessoa_fisica' ? 'Pessoa física' : 'Pessoa jurídica') },
  { titulo: 'Cidade', celula: ({ cliente }) => `${cliente.cidade}, ${cliente.uf}` },
  { titulo: 'Contratos', celula: (linha) => linha.contratos, numerica: true },
  { titulo: 'Valor contratado', celula: (linha) => formatarMoeda(linha.valor), numerica: true },
]

export default function Clientes() {
  return (
    <PaginaConsulta
      modulo="clientes" buscar={buscar} tituloTabela="Carteira de clientes" colunas={colunas} chave={(linha) => linha.cliente.id}
      indicadores={(dados) => [
        { rotulo: 'Clientes', valor: String(dados.linhas.length) },
        { rotulo: 'Com mais de um contrato', valor: String(dados.recorrentes) },
      ]}
    />
  )
}

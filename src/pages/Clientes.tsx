import type { Coluna } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { formatarMoeda } from '@/lib/formatar'
import { ListaDeClientes } from '@/modules/cadastros/Clientes'
import { PaginaDeCadastro } from '@/modules/cadastros/PaginaDeCadastro'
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

function Demonstracao() {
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

export default function Clientes() {
  if (useAmbiente().tipo === 'demo') return <Demonstracao />
  return (
    <PaginaDeCadastro
      modulo="clientes" recurso="clientes" rota="/clientes" rotuloNovo="Novo cliente"
      descricao="Pessoas e empresas que contratam, com contatos e histórico de relacionamento."
    >
      <ListaDeClientes />
    </PaginaDeCadastro>
  )
}

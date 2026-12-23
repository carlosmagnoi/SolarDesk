import { LinkInterno } from '@/components/ui/LinkInterno'
import type { Coluna } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { formatarMoeda, formatarMoedaCompacta, formatarPotencia, formatarQuantidade } from '@/lib/formatar'
import { ListaDePessoas } from '@/modules/cadastros/MaoDeObra'
import { PaginaDeCadastro } from '@/modules/cadastros/PaginaDeCadastro'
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

function Demonstracao() {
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

export default function MaoDeObra() {
  if (useAmbiente().tipo === 'demo') return <Demonstracao />
  return (
    <PaginaDeCadastro
      modulo="mao-de-obra" recurso="funcionarios" rota="/mao-de-obra/pessoas" rotuloNovo="Nova pessoa"
      descricao="Funcionários próprios, autônomos e terceirizados. Equipes e horas por obra ainda não estão disponíveis."
    >
      <ListaDePessoas />
    </PaginaDeCadastro>
  )
}

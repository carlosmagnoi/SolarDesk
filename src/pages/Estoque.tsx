import { Selo } from '@/components/ui/Selo'
import type { Coluna } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { formatarMoeda, formatarMoedaCompacta, formatarQuantidade } from '@/lib/formatar'
import { ListaDeMateriais } from '@/modules/cadastros/Materiais'
import { PaginaDeCadastro } from '@/modules/cadastros/PaginaDeCadastro'
import { PaginaConsulta } from '@/modules/PaginaConsulta'
import { CLASSIFICACAO_MATERIAL } from '@/modules/rotulos'
import type { Servicos } from '@/services'

const buscar = (servicos: Servicos) => servicos.consultas.estoque()
type Linha = Awaited<ReturnType<typeof buscar>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Material', celula: ({ material }) => material.descricao },
  { titulo: 'Código', celula: ({ material }) => <span className="whitespace-nowrap">{material.codigo}</span> },
  { titulo: 'Classificação', celula: ({ material }) => CLASSIFICACAO_MATERIAL[material.classificacao] },
  { titulo: 'Comprado', celula: ({ posicao }) => formatarQuantidade(posicao.comprado), numerica: true },
  { titulo: 'Consumido', celula: ({ posicao }) => formatarQuantidade(posicao.consumido), numerica: true },
  { titulo: 'Saldo', celula: ({ material, posicao }) => `${formatarQuantidade(posicao.saldo)} ${material.unidade}`, numerica: true },
  { titulo: 'Mínimo', celula: ({ material }) => formatarQuantidade(material.estoqueMinimo), numerica: true },
  { titulo: 'Situação', celula: ({ baixo }) => (baixo ? <Selo tom="alerta">Estoque baixo</Selo> : <Selo tom="positivo">Regular</Selo>) },
  { titulo: 'Valor em estoque', celula: ({ posicao }) => formatarMoeda(posicao.valorEmEstoque), numerica: true },
]

function Demonstracao() {
  return (
    <PaginaConsulta
      modulo="estoque" buscar={buscar} tituloTabela="Posição por material" colunas={colunas} chave={(linha) => linha.material.id}
      indicadores={(dados) => [
        { rotulo: 'Comprado', valor: formatarMoedaCompacta(dados.comprado), apoio: 'Não é custo de obra' },
        { rotulo: 'Consumido pelas obras', valor: formatarMoedaCompacta(dados.consumido), apoio: 'Vira custo da obra' },
        { rotulo: 'Em estoque', valor: formatarMoedaCompacta(dados.emEstoque), apoio: 'Comprado menos consumido' },
        { rotulo: 'Abaixo do mínimo', valor: String(dados.abaixoDoMinimo), apoio: `de ${dados.linhas.length} materiais` },
      ]}
    />
  )
}

export default function Estoque() {
  if (useAmbiente().tipo === 'demo') return <Demonstracao />
  return (
    <PaginaDeCadastro
      modulo="estoque" recurso="materiais" rota="/estoque/materiais" rotuloNovo="Novo material"
      descricao="Catálogo do que a empresa compra e instala. O saldo virá das movimentações de estoque, ainda não disponíveis, e nunca será digitado."
    >
      <ListaDeMateriais />
    </PaginaDeCadastro>
  )
}

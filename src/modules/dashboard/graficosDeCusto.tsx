import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CartaoGrafico } from '@/components/charts/CartaoGrafico'
import { COR, CURSOR, EIXO, GRADE, LINHA_ZERO } from '@/components/charts/estilo'
import { Dica, RotuloCategoria } from '@/components/charts/Rotulos'
import { useMidia } from '@/hooks/useMidia'
import { formatarMoeda, formatarMoedaDeEixo, formatarPercentual } from '@/lib/formatar'
import type { CustosDaObra, EstagiosDeCusto } from '@/domain/calculations/custos'
import type { FatiaDeCusto, ObraNoPainel } from '@/services/painel'
import { CATEGORIA_CUSTO } from '../rotulos'

function useEixoCategoria() {
  const largo = useMidia('(min-width: 40rem)')
  // No celular o nome da obra não cabe sem ficar ambíguo; o código é curto e único.
  return largo
    ? { width: 196, limite: 32, campoDaObra: 'obra.nome' }
    : { width: 140, limite: 22, campoDaObra: 'obra.codigo' }
}

export function DistribuicaoCustos({ fatias }: { fatias: FatiaDeCusto[] }) {
  const { width, limite } = useEixoCategoria()
  return (
    <CartaoGrafico
      titulo="Distribuição de custos" descricao="Participação de cada grupo no total de custos e despesas do período, sem tributos"
      dados={fatias} chave={(fatia) => fatia.rotulo}
      colunas={[
        { titulo: 'Grupo', celula: (fatia) => fatia.rotulo },
        { titulo: 'Valor', celula: (fatia) => formatarMoeda(fatia.valor), numerica: true },
        { titulo: 'Participação', celula: (fatia) => formatarPercentual(fatia.participacao), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={fatias} layout="vertical" margin={{ top: 0, right: 52, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis {...EIXO} type="category" dataKey="rotulo" width={width} tick={(props) => <RotuloCategoria {...props} limite={limite} />} />
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<FatiaDeCusto>
                titulo={(fatia) => fatia.rotulo}
                linhas={(fatia) => [
                  { rotulo: 'Valor', valor: formatarMoeda(fatia.valor) },
                  { rotulo: 'Participação', valor: formatarPercentual(fatia.participacao) },
                ]}
              />
            }
          />
          <Bar dataKey="valor" fill={COR.secundaria} radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
            <LabelList dataKey="participacao" position="right" fill="var(--texto)" fontSize={12} formatter={(valor) => formatarPercentual(Number(valor))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

interface PropsObras {
  obras: ObraNoPainel[]
}
const nome = (item: ObraNoPainel) => item.obra.nome
const chaveObra = (item: ObraNoPainel) => item.obra.id
const alturaDasObras = (quantidade: number) => Math.max(200, quantidade * 34 + 40)

interface PropsLucratividade extends PropsObras {
  descricao?: string
  /** Obra do filtro: as demais ficam esmaecidas, para comparação. */
  destacada?: string | null
  aoEscolher?: (obraId: string) => void
}

export function LucratividadePorObra({
  obras, destacada = null, aoEscolher, descricao = 'Resultado acumulado de cada obra ativa no período, antes de despesas operacionais',
}: PropsLucratividade) {
  const { width, limite, campoDaObra } = useEixoCategoria()
  const dados = [...obras]
    .sort((a, b) => b.resultado.resultado - a.resultado.resultado)
    .map((item) => ({ ...item, lucro: Math.max(0, item.resultado.resultado), prejuizo: Math.min(0, item.resultado.resultado) }))
  const comum = {
    maxBarSize: 18,
    isAnimationActive: false,
    className: aoEscolher && 'cursor-pointer',
    onClick: aoEscolher && ((_: unknown, indice: number) => dados[indice] && aoEscolher(dados[indice].obra.id)),
  }
  const celulas = dados.map((item) => <Cell key={item.obra.id} fillOpacity={destacada && destacada !== item.obra.id ? 0.3 : 1} />)
  return (
    <CartaoGrafico
      titulo="Lucratividade por obra" descricao={descricao}
      legenda={[{ rotulo: 'Lucro', cor: COR.primaria }, { rotulo: 'Prejuízo', cor: COR.negativo }]}
      dados={dados} chave={chaveObra} altura={alturaDasObras(dados.length)}
      colunas={[
        { titulo: 'Obra', celula: nome },
        { titulo: 'Receita líquida', celula: (item) => formatarMoeda(item.resultado.receitaLiquida), numerica: true },
        { titulo: 'Resultado', celula: (item) => formatarMoeda(item.resultado.resultado), numerica: true },
        { titulo: 'Margem', celula: (item) => formatarPercentual(item.resultado.margem), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={dados} layout="vertical" stackOffset="sign" margin={{ top: 0, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRADE} horizontal={false} />
          <XAxis {...EIXO} type="number" tickFormatter={formatarMoedaDeEixo} interval="equidistantPreserveStart" />
          <YAxis {...EIXO} type="category" dataKey={campoDaObra} width={campoDaObra === 'obra.codigo' ? 92 : width} interval={0} tick={(props) => <RotuloCategoria {...props} limite={limite} />} />
          <ReferenceLine x={0} {...LINHA_ZERO} />
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<ObraNoPainel>
                titulo={nome}
                linhas={(item) => [
                  { rotulo: 'Receita líquida', valor: formatarMoeda(item.resultado.receitaLiquida) },
                  { rotulo: 'Resultado', valor: formatarMoeda(item.resultado.resultado) },
                  { rotulo: 'Margem', valor: formatarPercentual(item.resultado.margem) },
                ]}
              />
            }
          />
          <Bar dataKey="lucro" stackId="resultado" fill={COR.primaria} radius={[0, 4, 4, 0]} {...comum}>{celulas}</Bar>
          <Bar dataKey="prejuizo" stackId="resultado" fill={COR.negativo} radius={[0, 4, 4, 0]} {...comum}>{celulas}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

const LEGENDA_ORCAMENTO = [
  { rotulo: 'Previsto', cor: COR.previsto },
  { rotulo: 'Realizado', cor: COR.primaria },
  { rotulo: 'Comprometido', cor: COR.secundaria },
]
/** O pedido encerrado sem custo lançado só ocupa espaço no gráfico quando existe (RN-02). */
const legendaDoOrcamento = (custos: EstagiosDeCusto[]) =>
  custos.some(({ aguardandoCusto }) => aguardandoCusto > 0) ? [...LEGENDA_ORCAMENTO, { rotulo: 'Aguardando custo', cor: COR.terciaria }] : LEGENDA_ORCAMENTO
const linhasDoOrcamento = (custos: EstagiosDeCusto) => [
  { rotulo: 'Previsto', valor: formatarMoeda(custos.previsto), cor: COR.previsto },
  { rotulo: 'Realizado', valor: formatarMoeda(custos.realizado), cor: COR.primaria },
  { rotulo: 'Comprometido', valor: formatarMoeda(custos.comprometido), cor: COR.secundaria },
  ...(custos.aguardandoCusto > 0 ? [{ rotulo: 'Aguardando custo', valor: formatarMoeda(custos.aguardandoCusto), cor: COR.terciaria }] : []),
  { rotulo: custos.saldo < 0 ? 'Acima do orçamento' : 'Saldo do orçamento', valor: formatarMoeda(Math.abs(custos.saldo)) },
]

export function PrevistoVersusRealizado({ obras }: PropsObras) {
  const { width, limite, campoDaObra } = useEixoCategoria()
  return (
    <CartaoGrafico
      titulo="Orçamento previsto versus realizado" descricao="Custo acumulado de cada obra ativa no período"
      legenda={legendaDoOrcamento(obras.map(({ custos }) => custos))}
      dados={obras} chave={chaveObra} altura={alturaDasObras(obras.length)}
      colunas={[
        { titulo: 'Obra', celula: nome },
        { titulo: 'Previsto', celula: (item) => formatarMoeda(item.custos.previsto), numerica: true },
        { titulo: 'Realizado', celula: (item) => formatarMoeda(item.custos.realizado), numerica: true },
        { titulo: 'Comprometido', celula: (item) => formatarMoeda(item.custos.comprometido), numerica: true },
        { titulo: 'Aguardando custo', celula: (item) => formatarMoeda(item.custos.aguardandoCusto), numerica: true },
        { titulo: 'Acima do orçamento', celula: (item) => (item.custos.acimaDoOrcamento ? 'Sim' : 'Não') },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={obras} layout="vertical" barGap={2} margin={{ top: 0, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRADE} horizontal={false} />
          <XAxis {...EIXO} type="number" tickFormatter={formatarMoedaDeEixo} interval="equidistantPreserveStart" />
          <YAxis {...EIXO} type="category" dataKey={campoDaObra} width={campoDaObra === 'obra.codigo' ? 92 : width} interval={0} tick={(props) => <RotuloCategoria {...props} limite={limite} />} />
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<ObraNoPainel>
                titulo={nome}
                linhas={(item) => linhasDoOrcamento(item.custos)}
              />
            }
          />
          <Bar dataKey="custos.previsto" stackId="previsto" fill={COR.previsto} radius={[0, 4, 4, 0]} maxBarSize={9} isAnimationActive={false} />
          <Bar dataKey="custos.realizado" stackId="assumido" fill={COR.primaria} maxBarSize={9} isAnimationActive={false} />
          <Bar dataKey="custos.comprometido" stackId="assumido" fill={COR.secundaria} radius={[0, 4, 4, 0]} maxBarSize={9} isAnimationActive={false} />
          <Bar dataKey="custos.aguardandoCusto" stackId="assumido" fill={COR.terciaria} radius={[0, 4, 4, 0]} maxBarSize={9} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

type LinhaCategoria = CustosDaObra['porCategoria'][number]
const categoria = (linha: LinhaCategoria) => CATEGORIA_CUSTO[linha.categoria]

/** Com uma obra escolhida, o orçamento é aberto por categoria. */
export function PrevistoVersusRealizadoDaObra({ item }: { item: ObraNoPainel }) {
  const linhas = item.custos.porCategoria
  return (
    <CartaoGrafico
      titulo="Orçamento previsto versus realizado" descricao="Custo acumulado da obra escolhida, por categoria"
      legenda={legendaDoOrcamento(linhas)} dados={linhas} chave={(linha) => linha.categoria}
      colunas={[
        { titulo: 'Categoria', celula: categoria },
        { titulo: 'Previsto', celula: (linha) => formatarMoeda(linha.previsto), numerica: true },
        { titulo: 'Realizado', celula: (linha) => formatarMoeda(linha.realizado), numerica: true },
        { titulo: 'Comprometido', celula: (linha) => formatarMoeda(linha.comprometido), numerica: true },
        { titulo: 'Aguardando custo', celula: (linha) => formatarMoeda(linha.aguardandoCusto), numerica: true },
        { titulo: 'Saldo', celula: (linha) => formatarMoeda(linha.saldo), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={linhas} layout="vertical" barGap={2} margin={{ top: 0, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRADE} horizontal={false} />
          <XAxis {...EIXO} type="number" tickFormatter={formatarMoedaDeEixo} interval="equidistantPreserveStart" />
          <YAxis {...EIXO} type="category" dataKey={categoria} width={140} interval={0} tick={(props) => <RotuloCategoria {...props} limite={22} />} />
          <Tooltip cursor={CURSOR} content={<Dica<LinhaCategoria> titulo={categoria} linhas={linhasDoOrcamento} />} />
          <Bar dataKey="previsto" stackId="previsto" fill={COR.previsto} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
          <Bar dataKey="realizado" stackId="assumido" fill={COR.primaria} maxBarSize={12} isAnimationActive={false} />
          <Bar dataKey="comprometido" stackId="assumido" fill={COR.secundaria} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
          <Bar dataKey="aguardandoCusto" stackId="assumido" fill={COR.terciaria} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

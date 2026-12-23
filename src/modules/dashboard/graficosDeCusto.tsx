import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CartaoGrafico } from '@/components/charts/CartaoGrafico'
import { COR, CURSOR, EIXO, GRADE, LINHA_ZERO } from '@/components/charts/estilo'
import { Dica, RotuloCategoria } from '@/components/charts/Rotulos'
import { useMidia } from '@/hooks/useMidia'
import { formatarMoeda, formatarMoedaDeEixo, formatarPercentual } from '@/lib/formatar'
import type { FatiaDeCusto, ObraNoPainel } from '@/services/painel'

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
      titulo="Distribuição de custos" descricao="Participação de cada grupo no total de custos e despesas, sem tributos"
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

export function LucratividadePorObra({ obras }: PropsObras) {
  const { width, limite, campoDaObra } = useEixoCategoria()
  const dados = [...obras]
    .sort((a, b) => b.resultado.resultado - a.resultado.resultado)
    .map((item) => ({ ...item, lucro: Math.max(0, item.resultado.resultado), prejuizo: Math.min(0, item.resultado.resultado) }))
  return (
    <CartaoGrafico
      titulo="Lucratividade por obra" descricao="Resultado acumulado de cada obra ativa no período, antes de despesas operacionais"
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
          <Bar dataKey="lucro" stackId="resultado" fill={COR.primaria} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
          <Bar dataKey="prejuizo" stackId="resultado" fill={COR.negativo} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

export function PrevistoVersusRealizado({ obras }: PropsObras) {
  const { width, limite, campoDaObra } = useEixoCategoria()
  return (
    <CartaoGrafico
      titulo="Orçamento previsto versus realizado" descricao="Custo acumulado de cada obra ativa no período"
      legenda={[
        { rotulo: 'Previsto', cor: COR.previsto },
        { rotulo: 'Realizado', cor: COR.primaria },
        { rotulo: 'Comprometido', cor: COR.secundaria },
      ]}
      dados={obras} chave={chaveObra} altura={alturaDasObras(obras.length)}
      colunas={[
        { titulo: 'Obra', celula: nome },
        { titulo: 'Previsto', celula: (item) => formatarMoeda(item.custos.previsto), numerica: true },
        { titulo: 'Realizado', celula: (item) => formatarMoeda(item.custos.realizado), numerica: true },
        { titulo: 'Comprometido', celula: (item) => formatarMoeda(item.custos.comprometido), numerica: true },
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
                linhas={(item) => [
                  { rotulo: 'Previsto', valor: formatarMoeda(item.custos.previsto), cor: COR.previsto },
                  { rotulo: 'Realizado', valor: formatarMoeda(item.custos.realizado), cor: COR.primaria },
                  { rotulo: 'Comprometido', valor: formatarMoeda(item.custos.comprometido), cor: COR.secundaria },
                  { rotulo: item.custos.saldo < 0 ? 'Acima do orçamento' : 'Saldo do orçamento', valor: formatarMoeda(Math.abs(item.custos.saldo)) },
                ]}
              />
            }
          />
          <Bar dataKey="custos.previsto" stackId="previsto" fill={COR.previsto} radius={[0, 4, 4, 0]} maxBarSize={9} isAnimationActive={false} />
          <Bar dataKey="custos.realizado" stackId="assumido" fill={COR.primaria} maxBarSize={9} isAnimationActive={false} />
          <Bar dataKey="custos.comprometido" stackId="assumido" fill={COR.secundaria} radius={[0, 4, 4, 0]} maxBarSize={9} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

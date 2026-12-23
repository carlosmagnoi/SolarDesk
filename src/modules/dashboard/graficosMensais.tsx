import {
  Bar, BarChart, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CartaoGrafico } from '@/components/charts/CartaoGrafico'
import { COR, CURSOR, EIXO, GRADE, LINHA_ZERO } from '@/components/charts/estilo'
import { Dica } from '@/components/charts/Rotulos'
import {
  formatarMesCurto, formatarMesLongo, formatarMoeda, formatarMoedaDeEixo, formatarPercentual, formatarQuantidade,
} from '@/lib/formatar'
import type { MesDoPainel as Mes } from '@/services/painel'

interface Props {
  serie: Mes[]
}

const MARGEM = { top: 8, right: 8, bottom: 0, left: 0 }
const chave = (mes: Mes) => mes.competencia
const nomeDoMes = (mes: Mes) => formatarMesLongo(mes.competencia)
const colunaMes = { titulo: 'Mês', celula: nomeDoMes }
const eixoMes = <XAxis {...EIXO} dataKey="competencia" tickFormatter={formatarMesCurto} minTickGap={12} interval="equidistantPreserveStart" />
const eixoValor = <YAxis {...EIXO} width={72} tickFormatter={formatarMoedaDeEixo} />
const pontos = (cor: string) => ({
  strokeWidth: 2, isAnimationActive: false, stroke: cor,
  dot: { r: 4, fill: cor, stroke: COR.superficie, strokeWidth: 2 },
  activeDot: { r: 6, fill: cor, stroke: COR.superficie, strokeWidth: 2 },
})

export function EvolucaoFaturamentoResultado({ serie, daObra }: Props & { daObra: boolean }) {
  const nomeResultado = daObra ? 'Resultado da obra' : 'Resultado líquido'
  return (
    <CartaoGrafico
      titulo="Evolução do faturamento e resultado" descricao="Notas de saída válidas e o resultado de cada mês"
      legenda={[{ rotulo: 'Faturamento bruto', cor: COR.primaria }, { rotulo: nomeResultado, cor: COR.destaque }]}
      dados={serie} chave={chave}
      colunas={[
        colunaMes,
        { titulo: 'Faturamento bruto', celula: (mes) => formatarMoeda(mes.resultado.faturamentoBruto), numerica: true },
        { titulo: nomeResultado, celula: (mes) => formatarMoeda(mes.resultado.resultadoLiquido), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <ComposedChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          {eixoValor}
          <ReferenceLine y={0} {...LINHA_ZERO} />
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<Mes>
                titulo={nomeDoMes}
                linhas={(mes) => [
                  { rotulo: 'Faturamento bruto', valor: formatarMoeda(mes.resultado.faturamentoBruto), cor: COR.primaria },
                  { rotulo: nomeResultado, valor: formatarMoeda(mes.resultado.resultadoLiquido), cor: COR.destaque },
                ]}
              />
            }
          />
          <Bar dataKey="resultado.faturamentoBruto" fill={COR.primaria} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          <Line dataKey="resultado.resultadoLiquido" {...pontos(COR.destaque)} />
        </ComposedChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

const custosComTributos = (mes: Mes) => mes.resultado.receitaLiquida - mes.resultado.resultadoLiquido

export function ReceitasVersusCustos({ serie, daObra }: Props & { daObra: boolean }) {
  return (
    <CartaoGrafico
      titulo="Receitas versus custos"
      descricao={daObra ? 'Receita líquida comparada aos custos da obra' : 'Receita líquida comparada a custos, despesas e tributos sobre o resultado'}
      legenda={[{ rotulo: 'Receita líquida', cor: COR.primaria }, { rotulo: 'Custos e despesas', cor: COR.secundaria }]}
      dados={serie} chave={chave}
      colunas={[
        colunaMes,
        { titulo: 'Receita líquida', celula: (mes) => formatarMoeda(mes.resultado.receitaLiquida), numerica: true },
        { titulo: 'Custos e despesas', celula: (mes) => formatarMoeda(custosComTributos(mes)), numerica: true },
        { titulo: 'Diferença', celula: (mes) => formatarMoeda(mes.resultado.resultadoLiquido), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={serie} margin={MARGEM} barGap={2}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          {eixoValor}
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<Mes>
                titulo={nomeDoMes}
                linhas={(mes) => [
                  { rotulo: 'Receita líquida', valor: formatarMoeda(mes.resultado.receitaLiquida), cor: COR.primaria },
                  { rotulo: 'Custos e despesas', valor: formatarMoeda(custosComTributos(mes)), cor: COR.secundaria },
                  { rotulo: 'Diferença', valor: formatarMoeda(mes.resultado.resultadoLiquido) },
                ]}
              />
            }
          />
          <Bar dataKey="resultado.receitaLiquida" fill={COR.primaria} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <Bar dataKey={custosComTributos} fill={COR.secundaria} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

export function EvolucaoMargem({ serie, daObra }: Props & { daObra: boolean }) {
  // Na obra, custo e faturamento caem em meses diferentes; só o acumulado é legível.
  const linhas = (mes: Mes) => [
    { rotulo: 'Acumulada no período', valor: formatarPercentual(mes.margemAcumulada), cor: COR.primaria },
    ...(daObra ? [] : [{ rotulo: 'Do mês', valor: formatarPercentual(mes.resultado.margemLiquida), cor: COR.previsto }]),
  ]
  return (
    <CartaoGrafico
      titulo={daObra ? 'Evolução da margem da obra' : 'Evolução da margem líquida'}
      descricao="Resultado sobre a receita líquida, acumulado desde o início do período"
      legenda={[
        { rotulo: 'Acumulada no período', cor: COR.primaria },
        ...(daObra ? [] : [{ rotulo: 'Do mês', cor: COR.previsto }]),
      ]}
      dados={serie} chave={chave}
      colunas={[
        colunaMes,
        { titulo: 'Margem do mês', celula: (mes) => formatarPercentual(mes.resultado.margemLiquida), numerica: true },
        { titulo: 'Margem acumulada', celula: (mes) => formatarPercentual(mes.margemAcumulada), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <LineChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          <YAxis {...EIXO} width={64} tickFormatter={formatarPercentual} />
          <ReferenceLine y={0} ifOverflow="extendDomain" {...LINHA_ZERO} />
          <Tooltip cursor={{ stroke: 'var(--texto-suave)' }} content={<Dica<Mes> titulo={nomeDoMes} linhas={linhas} />} />
          {!daObra && <Line dataKey="resultado.margemLiquida" {...pontos(COR.previsto)} />}
          <Line dataKey="margemAcumulada" {...pontos(COR.primaria)} />
        </LineChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

const horasDe = (mes: Mes) => `${formatarQuantidade(mes.horas)} h`

export function CustosMaoDeObra({ serie }: Props) {
  return (
    <CartaoGrafico
      titulo="Custos de mão de obra" descricao="Horas de equipe apropriadas às obras, pelo custo da hora"
      dados={serie.some((mes) => mes.resultado.maoDeObra !== 0) ? serie : []} chave={chave} altura={220}
      colunas={[
        colunaMes,
        { titulo: 'Horas de equipe', celula: horasDe, numerica: true },
        { titulo: 'Custo', celula: (mes) => formatarMoeda(mes.resultado.maoDeObra), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          {eixoValor}
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<Mes>
                titulo={nomeDoMes}
                linhas={(mes) => [
                  { rotulo: 'Custo', valor: formatarMoeda(mes.resultado.maoDeObra) },
                  { rotulo: 'Horas de equipe', valor: horasDe(mes) },
                ]}
              />
            }
          />
          <Bar dataKey="resultado.maoDeObra" fill={COR.secundaria} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

const TIPOS_POS_OBRA = [
  { tipo: 'garantia', rotulo: 'Garantia', cor: COR.secundaria },
  { tipo: 'retrabalho', rotulo: 'Retrabalho', cor: COR.terciaria },
  { tipo: 'manutencao', rotulo: 'Manutenção', cor: COR.quaternaria },
] as const

export function CustosPosObra({ serie }: Props) {
  return (
    <CartaoGrafico
      titulo="Custos de pós-obra" descricao="Lançados na obra original, na data em que ocorreram"
      legenda={TIPOS_POS_OBRA.map(({ rotulo, cor }) => ({ rotulo, cor }))}
      dados={serie.some((mes) => mes.resultado.posObra !== 0) ? serie : []} chave={chave} altura={220}
      colunas={[
        colunaMes,
        ...TIPOS_POS_OBRA.map(({ tipo, rotulo }) => ({
          titulo: rotulo, celula: (mes: Mes) => formatarMoeda(mes.posObraPorTipo[tipo]), numerica: true,
        })),
        { titulo: 'Total', celula: (mes) => formatarMoeda(mes.resultado.posObra), numerica: true },
      ]}
    >
      <ResponsiveContainer>
        <BarChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          {eixoValor}
          <Tooltip
            cursor={CURSOR}
            content={
              <Dica<Mes>
                titulo={nomeDoMes}
                linhas={(mes) => [
                  ...TIPOS_POS_OBRA.map(({ tipo, rotulo, cor }) => ({ rotulo, cor, valor: formatarMoeda(mes.posObraPorTipo[tipo]) })),
                  { rotulo: 'Total', valor: formatarMoeda(mes.resultado.posObra) },
                ]}
              />
            }
          />
          {TIPOS_POS_OBRA.map(({ tipo, cor }) => (
            <Bar key={tipo} dataKey={`posObraPorTipo.${tipo}`} stackId="tipo" fill={cor} stroke={COR.superficie} strokeWidth={1} maxBarSize={24} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

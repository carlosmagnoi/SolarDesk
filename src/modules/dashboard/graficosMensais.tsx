import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CartaoGrafico } from '@/components/charts/CartaoGrafico'
import { COR, CURSOR, EIXO, GRADE, LINHA_ZERO } from '@/components/charts/estilo'
import { Dica } from '@/components/charts/Rotulos'
import { formatarMesCurto, formatarMesLongo, formatarMoeda, formatarMoedaDeEixo, formatarPercentual } from '@/lib/formatar'
import type { Painel } from '@/services/painel'

type Mes = Painel['serieMensal'][number]
interface Props {
  serie: Mes[]
}

const MARGEM = { top: 8, right: 8, bottom: 0, left: 0 }
const chave = (mes: Mes) => mes.competencia
const nomeDoMes = (mes: Mes) => formatarMesLongo(mes.competencia)
const colunaMes = { titulo: 'Mês', celula: nomeDoMes }
const eixoMes = <XAxis {...EIXO} dataKey="competencia" tickFormatter={formatarMesCurto} minTickGap={12} />
const eixoValor = <YAxis {...EIXO} width={72} tickFormatter={formatarMoedaDeEixo} />

export function EvolucaoFaturamento({ serie }: Props) {
  return (
    <CartaoGrafico
      titulo="Evolução do faturamento" descricao="Notas de saída válidas, por mês de emissão"
      dados={serie} chave={chave}
      colunas={[colunaMes, { titulo: 'Faturamento bruto', celula: (mes) => formatarMoeda(mes.resultado.faturamentoBruto), numerica: true }]}
    >
      <ResponsiveContainer>
        <BarChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          {eixoValor}
          <Tooltip cursor={CURSOR} content={<Dica<Mes> titulo={nomeDoMes} linhas={(mes) => [{ rotulo: 'Faturamento bruto', valor: formatarMoeda(mes.resultado.faturamentoBruto) }]} />} />
          <Bar dataKey="resultado.faturamentoBruto" fill={COR.primaria} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

const custosComTributos = (mes: Mes) => mes.resultado.receitaLiquida - mes.resultado.resultadoLiquido

export function ReceitasVersusCustos({ serie }: Props) {
  return (
    <CartaoGrafico
      titulo="Receitas versus custos" descricao="Receita líquida comparada a custos, despesas e tributos sobre o resultado"
      legenda={[{ rotulo: 'Receita líquida', cor: COR.primaria }, { rotulo: 'Custos e despesas', cor: COR.secundaria }]}
      dados={serie} chave={chave} altura={232}
      colunas={[
        colunaMes,
        { titulo: 'Receita líquida', celula: (mes) => formatarMoeda(mes.resultado.receitaLiquida), numerica: true },
        { titulo: 'Custos e despesas', celula: (mes) => formatarMoeda(custosComTributos(mes)), numerica: true },
        { titulo: 'Resultado', celula: (mes) => formatarMoeda(mes.resultado.resultadoLiquido), numerica: true },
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
                  { rotulo: 'Resultado', valor: formatarMoeda(mes.resultado.resultadoLiquido) },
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

export function EvolucaoMargem({ serie }: Props) {
  return (
    <CartaoGrafico
      titulo="Evolução da margem líquida" descricao="Resultado líquido sobre a receita líquida do mês"
      dados={serie} chave={chave}
      colunas={[colunaMes, { titulo: 'Margem líquida', celula: (mes) => formatarPercentual(mes.resultado.margemLiquida), numerica: true }]}
    >
      <ResponsiveContainer>
        <LineChart data={serie} margin={MARGEM}>
          <CartesianGrid {...GRADE} vertical={false} />
          {eixoMes}
          <YAxis {...EIXO} width={64} tickFormatter={formatarPercentual} />
          <ReferenceLine y={0} {...LINHA_ZERO} />
          <Tooltip cursor={{ stroke: 'var(--texto-suave)' }} content={<Dica<Mes> titulo={nomeDoMes} linhas={(mes) => [{ rotulo: 'Margem líquida', valor: formatarPercentual(mes.resultado.margemLiquida) }]} />} />
          <Line
            dataKey="resultado.margemLiquida" stroke={COR.primaria} strokeWidth={2} isAnimationActive={false}
            dot={{ r: 4, fill: COR.primaria, stroke: COR.superficie, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: COR.primaria, stroke: COR.superficie, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </CartaoGrafico>
  )
}

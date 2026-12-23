import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { AUSENTE, formatarData, formatarMoedaCompacta, formatarPercentual } from '@/lib/formatar'
import type { Painel } from '@/services/painel'
import { STATUS_OBRA } from '../rotulos'

const DA_EMPRESA = 'Da empresa, sem rateio por obra'
const moeda = formatarMoedaCompacta

export function Indicadores({ painel }: { painel: Painel }) {
  const { resultado, contasAReceber, contasAPagar, filtro: { obra } } = painel
  const posicao = `em ${formatarData(painel.referencia)}`
  return (
    <>
      <GrupoIndicadores titulo="Receita e custos no período">
        <Indicador rotulo="Faturamento bruto" valor={moeda(resultado.faturamentoBruto)} apoio={`${moeda(painel.recebimentos)} recebidos no período`} para="/notas-fiscais" />
        <Indicador rotulo="Receita líquida" valor={moeda(resultado.receitaLiquida)} apoio={`${moeda(resultado.tributosSobreReceita)} de impostos destacados`} para="/relatorios" />
        <Indicador rotulo="Custos diretos" valor={moeda(resultado.custosDiretos)} apoio={`${formatarPercentual(painel.custosDiretosSobreReceita)} da receita líquida`} para="/obras" />
        <Indicador rotulo="Despesas operacionais" valor={obra ? AUSENTE : moeda(resultado.despesasOperacionais)} apoio={obra ? DA_EMPRESA : 'Sem vínculo com obra'} para="/financeiro" />
      </GrupoIndicadores>

      <GrupoIndicadores titulo="Contas e impostos">
        <Indicador rotulo="Contas a receber" valor={moeda(contasAReceber.total)} apoio={`${moeda(contasAReceber.vencido)} em atraso ${posicao}`} para="/financeiro" />
        <Indicador
          rotulo="Contas a pagar" valor={moeda(contasAPagar.total)} para="/financeiro"
          apoio={obra ? `Sem folha e tributos, ${posicao}` : `${moeda(contasAPagar.vencido)} em atraso ${posicao}`}
        />
        <Indicador rotulo="Impostos devidos" valor={painel.impostosDevidos === null ? AUSENTE : moeda(painel.impostosDevidos)} apoio={obra ? DA_EMPRESA : 'Apurados por competência'} para="/tributario" />
        <Indicador rotulo="Impostos pagos" valor={painel.impostosPagos === null ? AUSENTE : moeda(painel.impostosPagos)} apoio={obra ? DA_EMPRESA : 'Pela data do pagamento'} para="/tributario" />
      </GrupoIndicadores>

      {obra ? (
        <GrupoIndicadores titulo="Obra escolhida">
          <Indicador rotulo="Situação" valor={STATUS_OBRA[obra.obra.status].texto} apoio={obra.obra.codigo} para={`/obras/${obra.obra.id}`} />
          <Indicador rotulo="Orçamento assumido" valor={formatarPercentual(painel.orcamentoAssumido)} apoio="Realizado e comprometido sobre o previsto" />
          <Indicador
            rotulo={obra.custos.acimaDoOrcamento ? 'Acima do orçamento' : 'Saldo do orçamento'} valor={moeda(Math.abs(obra.custos.saldo))}
            apoio={`de ${moeda(obra.custos.previsto)} previstos`} tom={obra.custos.acimaDoOrcamento ? 'critico' : 'normal'}
          />
          <Indicador rotulo="Custos de pós-obra" valor={moeda(resultado.posObra)} apoio="No período" para="/pos-obra" />
        </GrupoIndicadores>
      ) : (
        <GrupoIndicadores titulo="Obras">
          <Indicador rotulo="Em andamento" valor={String(painel.obrasEmAndamento)} apoio={`Obras ${posicao}`} para="/obras" />
          <Indicador rotulo="Concluídas" valor={String(painel.obrasConcluidas)} apoio="Obras no período" para="/obras" />
          <Indicador rotulo="Acima do orçamento" valor={String(painel.obrasAcimaDoOrcamento)} apoio={`de ${painel.obras.length} obras ativas no período`} para="/obras" tom={painel.obrasAcimaDoOrcamento > 0 ? 'critico' : 'normal'} />
          <Indicador rotulo="Custos de pós-obra" valor={moeda(resultado.posObra)} apoio="Garantia, retrabalho e manutenção" para="/pos-obra" />
        </GrupoIndicadores>
      )}
    </>
  )
}

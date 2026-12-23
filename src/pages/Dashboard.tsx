import { useCallback, useState } from 'react'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Consulta } from '@/components/ui/Consulta'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { GrupoOpcoes } from '@/components/ui/GrupoOpcoes'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarData, formatarMoedaCompacta } from '@/lib/formatar'
import { moduloPorId } from '@/modules/catalogo'
import { Demonstrativo } from '@/modules/dashboard/Demonstrativo'
import { DistribuicaoCustos, LucratividadePorObra, PrevistoVersusRealizado } from '@/modules/dashboard/graficosDeCusto'
import { EvolucaoFaturamento, EvolucaoMargem, ReceitasVersusCustos } from '@/modules/dashboard/graficosMensais'

const PERIODOS = [3, 6, 12].map((meses) => ({ valor: meses, rotulo: `${meses} meses` }))

export default function Dashboard() {
  const modulo = moduloPorId('dashboard')
  const servicos = useServicos()
  const [meses, setMeses] = useState(12)
  const estado = useConsulta(useCallback(() => servicos.painel.obter(meses), [servicos, meses]))
  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={modulo.titulo}
        descricao={
          estado.status === 'sucesso'
            ? `De ${formatarData(estado.dados.periodo.inicio)} a ${formatarData(estado.dados.periodo.fim)}, data de referência da demonstração.`
            : modulo.descricao
        }
        acoes={<GrupoOpcoes legenda="Período" opcoes={PERIODOS} valor={meses} aoMudar={setMeses} />}
      />
      <Consulta estado={estado}>
        {(painel) => {
          const { resultado } = painel
          return (
            <>
              <Demonstrativo resultado={resultado} />

              <GrupoIndicadores titulo="Faturamento e caixa">
                <Indicador rotulo="Faturamento bruto" valor={formatarMoedaCompacta(resultado.faturamentoBruto)} apoio={`${formatarMoedaCompacta(painel.recebimentos)} recebidos no período`} para="/notas-fiscais" />
                <Indicador rotulo="Receita líquida" valor={formatarMoedaCompacta(resultado.receitaLiquida)} apoio="Menos tributos sobre a receita" />
                <Indicador rotulo="Contas a receber" valor={formatarMoedaCompacta(painel.contasAReceber.total)} apoio={`${formatarMoedaCompacta(painel.contasAReceber.vencido)} em atraso`} para="/financeiro" />
                <Indicador rotulo="Contas a pagar" valor={formatarMoedaCompacta(painel.contasAPagar.total)} apoio={`${formatarMoedaCompacta(painel.contasAPagar.vencido)} em atraso`} para="/financeiro" />
              </GrupoIndicadores>

              <GrupoIndicadores titulo="Custos e tributos" porLinha={3}>
                <Indicador rotulo="Materiais" valor={formatarMoedaCompacta(resultado.materiais)} apoio="Consumidos pelas obras" para="/estoque" />
                <Indicador rotulo="Mão de obra" valor={formatarMoedaCompacta(resultado.maoDeObra)} apoio="Horas apropriadas" para="/mao-de-obra" />
                <Indicador rotulo="Despesas operacionais" valor={formatarMoedaCompacta(resultado.despesasOperacionais)} apoio="Sem vínculo com obra" />
                <Indicador rotulo="Pós-obra" valor={formatarMoedaCompacta(resultado.posObra)} apoio="Garantia e retrabalho" para="/pos-obra" />
                <Indicador rotulo="Impostos devidos" valor={formatarMoedaCompacta(painel.impostosDevidos)} apoio="Por competência" para="/tributario" />
                <Indicador rotulo="Impostos pagos" valor={formatarMoedaCompacta(painel.impostosPagos)} apoio="Por data de pagamento" para="/tributario" />
              </GrupoIndicadores>

              <GrupoIndicadores titulo="Obras" porLinha={3}>
                <Indicador rotulo="Em andamento" valor={String(painel.obrasEmAndamento)} apoio="Na data de referência" para="/obras" />
                <Indicador rotulo="Concluídas" valor={String(painel.obrasConcluidas)} apoio="No período" para="/obras" />
                <Indicador rotulo="Acima do orçamento" valor={String(painel.obrasAcimaDoOrcamento)} apoio={`de ${painel.obras.length} obras ativas no período`} para="/obras" />
              </GrupoIndicadores>

              <div className="grid items-start gap-4 xl:grid-cols-2">
                <EvolucaoFaturamento serie={painel.serieMensal} />
                <ReceitasVersusCustos serie={painel.serieMensal} />
                <EvolucaoMargem serie={painel.serieMensal} />
                <DistribuicaoCustos fatias={painel.distribuicaoDeCustos} />
                <LucratividadePorObra obras={painel.obras} />
                <PrevistoVersusRealizado obras={painel.obras} />
              </div>
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

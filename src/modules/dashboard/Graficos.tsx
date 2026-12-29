import { type ReactNode, useState } from 'react'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { useCelular } from '@/hooks/useCelular'
import type { Painel } from '@/services/painel'
import { DistribuicaoCustos, LucratividadePorObra, PrevistoVersusRealizado, PrevistoVersusRealizadoDaObra } from './graficosDeCusto'
import { CustosMaoDeObra, CustosPosObra, EvolucaoFaturamentoResultado, EvolucaoMargem, ReceitasVersusCustos } from './graficosMensais'

interface GraficosProps {
  painel: Painel
  aoEscolherObra: (obraId: string) => void
}

/** No celular, a pessoa escolhe qual gráfico quer ver. */
function UmPorVez({ painel, aoEscolherObra }: GraficosProps) {
  const [escolhido, setEscolhido] = useState(0)
  const { serieMensal: serie, filtro: { obra } } = painel
  const daObra = obra !== null
  const opcoes: [string, ReactNode][] = [
    ['Faturamento e resultado', <EvolucaoFaturamentoResultado key="resultado" serie={serie} daObra={daObra} />],
    ['Receitas e custos', <ReceitasVersusCustos key="custos" serie={serie} daObra={daObra} />],
    ['Margem', <EvolucaoMargem key="margem" serie={serie} daObra={daObra} />],
    ['Distribuição dos custos', <DistribuicaoCustos key="distribuicao" fatias={painel.distribuicaoDeCustos} />],
    ['Lucratividade por obra', (
      <LucratividadePorObra
        key="obras" obras={painel.obras} destacada={obra?.obra.id} aoEscolher={aoEscolherObra}
        descricao="Resultado acumulado, antes de despesas operacionais. Toque em uma barra para filtrar."
      />
    )],
    ['Previsto e realizado', obra ? <PrevistoVersusRealizadoDaObra key="orcamento" item={obra} /> : <PrevistoVersusRealizado key="orcamento" obras={painel.obras} />],
    ['Mão de obra', <CustosMaoDeObra key="mao-de-obra" serie={serie} />],
    ['Pós-obra', <CustosPosObra key="pos-obra" serie={serie} />],
  ]
  return (
    <>
      <CampoSelecao rotulo="Gráfico" value={escolhido} onChange={(evento) => setEscolhido(Number(evento.target.value))}>
        {opcoes.map(([rotulo], indice) => <option key={rotulo} value={indice}>{rotulo}</option>)}
      </CampoSelecao>
      {opcoes[escolhido]?.[1]}
    </>
  )
}

/** Carregado à parte: os indicadores aparecem sem esperar a biblioteca de gráficos. */
export default function Graficos({ painel, aoEscolherObra }: GraficosProps) {
  const { serieMensal: serie, filtro: { obra } } = painel
  const daObra = obra !== null
  if (useCelular()) return <UmPorVez painel={painel} aoEscolherObra={aoEscolherObra} />
  return (
    <>
      <section>
        <h2 className="mb-3 text-base font-semibold">Resultado ao longo do tempo</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <EvolucaoFaturamentoResultado serie={serie} daObra={daObra} />
          <ReceitasVersusCustos serie={serie} daObra={daObra} />
          <EvolucaoMargem serie={serie} daObra={daObra} />
          <DistribuicaoCustos fatias={painel.distribuicaoDeCustos} />
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-base font-semibold">Obras e custos</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <LucratividadePorObra
            obras={painel.obras} destacada={obra?.obra.id} aoEscolher={aoEscolherObra}
            descricao={
              daObra
                ? 'Resultado acumulado, com a obra escolhida em destaque. Clique em outra barra para trocar.'
                : 'Resultado acumulado das obras ativas no período, antes de despesas operacionais. Clique em uma barra para filtrar.'
            }
          />
          {obra ? (
            <>
              {/* O comparativo entre obras é alto; os dois gráficos da obra dividem a altura ao lado dele. */}
              <div className="grid min-w-0 gap-4">
                <PrevistoVersusRealizadoDaObra item={obra} />
                <CustosMaoDeObra serie={serie} />
              </div>
              <div className="xl:col-span-2"><CustosPosObra serie={serie} /></div>
            </>
          ) : (
            <>
              <PrevistoVersusRealizado obras={painel.obras} />
              <CustosMaoDeObra serie={serie} />
              <CustosPosObra serie={serie} />
            </>
          )}
        </div>
      </section>
    </>
  )
}

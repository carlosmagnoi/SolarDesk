import type { Painel } from '@/services/painel'
import { DistribuicaoCustos, LucratividadePorObra, PrevistoVersusRealizado, PrevistoVersusRealizadoDaObra } from './graficosDeCusto'
import { CustosMaoDeObra, CustosPosObra, EvolucaoFaturamentoResultado, EvolucaoMargem, ReceitasVersusCustos } from './graficosMensais'

/** Carregado à parte: os indicadores aparecem sem esperar a biblioteca de gráficos. */
export default function Graficos({ painel, aoEscolherObra }: { painel: Painel; aoEscolherObra: (obraId: string) => void }) {
  const { serieMensal: serie, filtro: { obra } } = painel
  const daObra = obra !== null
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

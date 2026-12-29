import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import type { ResultadoGerencial } from '@/domain/calculations/resultado'
import { useCelular } from '@/hooks/useCelular'
import { classes } from '@/lib/classes'
import { formatarMoeda, formatarPercentual } from '@/lib/formatar'

interface Degrau {
  rotulo: string
  valor: number
  /** Total recomeça do zero; dedução parte do acumulado anterior. */
  total?: boolean
}

function degraus(resultado: ResultadoGerencial, daObra: boolean) {
  const lista: Degrau[] = [
    { rotulo: 'Faturamento bruto', valor: resultado.faturamentoBruto, total: true },
    { rotulo: 'Tributos sobre a receita', valor: -resultado.tributosSobreReceita },
    { rotulo: 'Receita líquida', valor: resultado.receitaLiquida, total: true },
    { rotulo: 'Materiais consumidos', valor: -resultado.materiais },
    { rotulo: 'Mão de obra', valor: -resultado.maoDeObra },
    { rotulo: 'Serviços e logística', valor: -resultado.outrosDiretos },
    { rotulo: 'Pós-obra', valor: -resultado.posObra },
    ...(daObra
      ? []
      : [
          { rotulo: 'Despesas operacionais', valor: -resultado.despesasOperacionais },
          { rotulo: 'Tributos sobre o resultado', valor: -resultado.tributosSobreResultado },
        ]),
    { rotulo: daObra ? 'Resultado da obra' : 'Resultado líquido', valor: resultado.resultadoLiquido, total: true },
  ]
  let acumulado = 0
  const posicionados = lista.map((degrau) => {
    const de = degrau.total ? 0 : acumulado
    acumulado = degrau.total ? degrau.valor : acumulado + degrau.valor
    return { ...degrau, minimo: Math.min(de, acumulado), maximo: Math.max(de, acumulado) }
  })
  const piso = Math.min(0, ...posicionados.map((degrau) => degrau.minimo))
  const amplitude = Math.max(1, ...posicionados.map((degrau) => degrau.maximo)) - piso
  return posicionados.map((degrau) => ({
    ...degrau,
    esquerda: ((degrau.minimo - piso) / amplitude) * 100,
    largura: ((degrau.maximo - degrau.minimo) / amplitude) * 100,
  }))
}

/** Cada degrau entre o faturamento e o resultado. */
function Composicao({ resultado, daObra }: { resultado: ResultadoGerencial; daObra: boolean }) {
  return (
    <dl className="space-y-px">
      {degraus(resultado, daObra).map((degrau) => (
        <div
          key={degrau.rotulo}
          className={classes(
            'grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-1.5 sm:py-1 sm:grid-cols-[11.5rem_1fr_8.5rem]',
            degrau.total ? 'font-semibold' : 'text-texto-suave',
          )}
        >
          <dt>{degrau.rotulo}</dt>
          <dd className="relative order-3 col-span-2 h-2 sm:order-none sm:col-span-1 sm:h-3.5" aria-hidden>
            <span
              className={classes(
                'absolute inset-y-0 min-w-px rounded-sm',
                !degrau.total ? 'bg-grafico-2' : degrau.valor < 0 ? 'bg-grafico-negativo' : 'bg-grafico-1',
              )}
              style={{ left: `${degrau.esquerda}%`, width: `${degrau.largura}%` }}
            />
          </dd>
          <dd className="text-right whitespace-nowrap text-texto tabular-nums">{formatarMoeda(degrau.valor)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Do faturamento ao lucro, linha a linha (RN-09). Na obra, sem os valores que são da empresa (RN-17). */
export function Demonstrativo({ resultado, nomeDaObra }: { resultado: ResultadoGerencial; nomeDaObra?: string }) {
  const daObra = nomeDaObra !== undefined
  const celular = useCelular()
  const [aberta, setAberta] = useState(false)
  const idDaComposicao = useId()
  const negativo = resultado.resultadoLiquido < 0
  return (
    <Cartao className="p-0!">
      <div className="grid lg:grid-cols-[20rem_1fr]">
        <div className="flex flex-col justify-center border-b border-borda p-4 md:p-5 lg:border-r lg:border-b-0 lg:p-6">
          <h2 className="text-base font-semibold">{daObra ? 'Resultado da obra no período' : 'Resultado líquido gerencial'}</h2>
          {daObra && <p className="mt-0.5 text-texto-suave">{nomeDaObra}</p>}
          <p className={classes('mt-2 text-[clamp(1.875rem,9vw,2.5rem)] leading-none font-semibold tracking-tight', negativo && 'text-critico')}>
            {formatarMoeda(resultado.resultadoLiquido)}
          </p>
          <dl className="mt-3 flex md:mt-5 items-baseline gap-2">
            <dt className="order-2 text-texto-suave">{daObra ? 'de margem da obra' : 'de margem líquida'}</dt>
            <dd className="text-xl font-semibold">{formatarPercentual(resultado.margemLiquida)}</dd>
          </dl>
          <p className="mt-2 text-xs md:mt-3 text-texto-suave">
            {daObra
              ? 'Antes de despesas operacionais e tributos sobre o resultado, que são da empresa e não são rateados.'
              : 'Visão gerencial por faturamento. Não substitui a apuração contábil.'}
          </p>
        </div>
        {celular ? (
          <div className="px-4 pb-2">
            <button
              type="button" aria-expanded={aberta} aria-controls={idDaComposicao} onClick={() => setAberta(!aberta)}
              className="flex min-h-12 w-full items-center justify-between gap-3 text-left font-medium text-acao"
            >
              Como chegamos a este valor
              <ChevronDown aria-hidden className={classes('size-5 shrink-0 transition-transform duration-200', aberta && 'rotate-180')} />
            </button>
            <div id={idDaComposicao} hidden={!aberta} className="animate-surgir pb-3"><Composicao resultado={resultado} daObra={daObra} /></div>
          </div>
        ) : <div className="p-5 lg:p-6"><Composicao resultado={resultado} daObra={daObra} /></div>}
      </div>
    </Cartao>
  )
}

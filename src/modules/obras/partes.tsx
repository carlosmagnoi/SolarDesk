import { CalendarClock } from 'lucide-react'
import { Progresso } from '@/components/ui/Progresso'
import { Selo } from '@/components/ui/Selo'
import { ETAPAS, estaAtrasada, posicaoDaEtapa } from '@/domain/calculations/obras'
import type { DataISO, Obra } from '@/domain/types'
import { formatarData } from '@/lib/formatar'
import { ETAPA_OBRA, STATUS_OBRA } from '../rotulos'
import { SeloStatus } from '../SeloStatus'

/** Posição na sequência de etapas. Não mede avanço físico, e o texto deixa isso claro. */
export function ProgressoDaEtapa({ obra: { etapa, situacao } }: { obra: Pick<Obra, 'etapa' | 'situacao'> }) {
  const posicao = `Etapa ${posicaoDaEtapa(etapa)} de ${ETAPAS.length}`
  return (
    <div className="min-w-0">
      <p className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="font-medium">{ETAPA_OBRA[etapa]}</span>
        <span className="text-xs whitespace-nowrap text-texto-suave">{posicao}</span>
      </p>
      <Progresso rotulo="Etapas da obra" valor={Math.round((posicaoDaEtapa(etapa) * 10_000) / ETAPAS.length)} texto={`${posicao}: ${ETAPA_OBRA[etapa]}`} tom={situacao === 'ativa' ? 'normal' : 'parado'} />
    </div>
  )
}

/** Situação da obra e o que pede atenção nela. */
export function SelosDaObra({ obra, referencia, acimaDoOrcamento = false }: { obra: Obra; referencia: DataISO; acimaDoOrcamento?: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      <SeloStatus rotulo={STATUS_OBRA[obra.status]} />
      {estaAtrasada(obra, referencia) && <Selo tom="alerta">Atrasada</Selo>}
      {acimaDoOrcamento && <Selo tom="critico">Acima do orçamento</Selo>}
      {obra.arquivada && <Selo>Arquivada</Selo>}
    </span>
  )
}

export function PrazoDaObra({ obra: { dataConclusao, dataPrevistaConclusao } }: { obra: Obra }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-texto-suave tabular-nums">
      <CalendarClock aria-hidden className="size-4 shrink-0" />
      {dataConclusao ? `Concluída em ${formatarData(dataConclusao)}` : `Previsão ${formatarData(dataPrevistaConclusao)}`}
    </span>
  )
}

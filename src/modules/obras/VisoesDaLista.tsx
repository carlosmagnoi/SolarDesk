import { MapPin, UserRound, Zap } from 'lucide-react'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { DataISO } from '@/domain/types'
import { useAmbiente } from '@/hooks/ambiente'
import { AUSENTE, formatarData, formatarMoeda, formatarPercentual, formatarPotencia } from '@/lib/formatar'
import type { ObraDetalhada } from '@/services/obras'
import { ETAPA_OBRA } from '../rotulos'
import { PrazoDaObra, ProgressoDaEtapa, SelosDaObra } from './partes'

export interface VisaoProps {
  obras: ObraDetalhada[]
  referencia: DataISO
}

const colunasComuns = (referencia: DataISO): Coluna<ObraDetalhada>[] => [
  {
    titulo: 'Obra',
    celula: ({ obra }) => (
      <>
        <LinkInterno to={`/obras/${obra.id}`} className="text-acao underline-offset-4 hover:underline">{obra.nome}</LinkInterno>
        <span className="block text-xs font-normal whitespace-nowrap text-texto-suave">{obra.codigo}</span>
      </>
    ),
  },
  { titulo: 'Situação', celula: ({ obra, custos }) => <SelosDaObra obra={obra} referencia={referencia} acimaDoOrcamento={custos.acimaDoOrcamento} /> },
  { titulo: 'Etapa', celula: ({ obra }) => ETAPA_OBRA[obra.etapa] },
]
const DA_EMPRESA: Coluna<ObraDetalhada>[] = [
  { titulo: 'Cliente', celula: ({ cliente }) => cliente?.nome ?? AUSENTE },
  { titulo: 'Potência', celula: ({ obra }) => formatarPotencia(obra.potenciaWp), numerica: true },
  { titulo: 'Início', celula: ({ obra }) => formatarData(obra.dataInicio), numerica: true },
  { titulo: 'Previsão', celula: ({ obra }) => formatarData(obra.dataPrevistaConclusao), numerica: true },
]
/** Só na demonstração: em uma empresa real ainda não há lançamentos, e resultado zerado pareceria apurado. */
const DA_DEMONSTRACAO: Coluna<ObraDetalhada>[] = [
  { titulo: 'Previsto', celula: ({ custos }) => formatarMoeda(custos.previsto), numerica: true },
  { titulo: 'Realizado', celula: ({ custos }) => formatarMoeda(custos.realizado), numerica: true },
  { titulo: 'Resultado', celula: ({ resultado }) => formatarMoeda(resultado.resultado), numerica: true },
  { titulo: 'Margem', celula: ({ resultado }) => formatarPercentual(resultado.margem), numerica: true },
]

export function ListaDeObras({ obras, referencia }: VisaoProps) {
  const demo = useAmbiente().tipo === 'demo'
  return <Tabela legenda="Obras" colunas={[...colunasComuns(referencia), ...(demo ? DA_DEMONSTRACAO : DA_EMPRESA)]} linhas={obras} chave={({ obra }) => obra.id} />
}

export function CartoesDeObras({ obras, referencia }: VisaoProps) {
  return (
    <ul aria-label="Obras" className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {obras.map(({ obra, cliente, custos }) => (
        <li key={obra.id} className="relative flex min-w-0 flex-col gap-3 rounded-xl border border-borda bg-superficie p-4 transition-colors hover:bg-superficie-2">
          <div>
            <p className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-texto-suave">{obra.codigo}</span>
              <SelosDaObra obra={obra} referencia={referencia} acimaDoOrcamento={custos.acimaDoOrcamento} />
            </p>
            {/* O link vale para o cartão inteiro. */}
            <h2 className="text-base font-semibold break-words">
              <LinkInterno to={`/obras/${obra.id}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-acao">{obra.nome}</LinkInterno>
            </h2>
          </div>
          <ul className="space-y-1 text-texto-suave">
            {cliente && <li className="flex items-center gap-1.5"><UserRound aria-hidden className="size-4 shrink-0" /><span className="truncate">{cliente.nome}</span></li>}
            <li className="flex items-center gap-1.5"><MapPin aria-hidden className="size-4 shrink-0" /><span className="truncate">{obra.cidade}, {obra.uf}</span></li>
            <li className="flex items-center gap-1.5"><Zap aria-hidden className="size-4 shrink-0" />{formatarPotencia(obra.potenciaWp)}</li>
            <li><PrazoDaObra obra={obra} /></li>
          </ul>
          <div className="mt-auto pt-1"><ProgressoDaEtapa obra={obra} /></div>
        </li>
      ))}
    </ul>
  )
}

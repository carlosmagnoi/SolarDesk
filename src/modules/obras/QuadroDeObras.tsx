import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { ETAPAS, etapaVizinha } from '@/domain/calculations/obras'
import type { EtapaObra, Obra } from '@/domain/types'
import { useCelular } from '@/hooks/useCelular'
import { useEnvio } from '@/hooks/useEnvio'
import { classes } from '@/lib/classes'
import { formatarData, formatarPotencia } from '@/lib/formatar'
import { hoje } from '@/lib/hoje'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import type { ObraDetalhada } from '@/services/obras'
import { ETAPA_OBRA } from '../rotulos'
import { SelosDaObra } from './partes'
import type { VisaoProps } from './VisoesDaLista'

const POR_COLUNA = 10

interface QuadroProps extends VisaoProps {
  /** Grava a nova etapa. Ausente quando nada pode ser movido. */
  mover?: ((obra: Obra, etapa: EtapaObra) => Promise<void>) | undefined
}

/** Suspensa e cancelada estão paradas; a concluída só reabre na própria página, porque perde a data de conclusão. */
const podeMover = (obra: Obra) => obra.situacao === 'ativa' && obra.etapa !== 'concluida' && !obra.arquivada

/** Uma coluna por etapa. Arrastar é um atalho do mouse; os botões fazem o mesmo por toque e teclado. */
export function QuadroDeObras({ obras, referencia, mover }: QuadroProps) {
  const celular = useCelular()
  const { enviando, falha, enviar } = useEnvio()
  const [arrastada, setArrastada] = useState<Obra | null>(null)
  const [alvo, setAlvo] = useState<EtapaObra | null>(null)
  const [mensagem, setMensagem] = useState('')
  const [abertas, setAbertas] = useState<EtapaObra[]>([])
  const quadro = useRef<HTMLDivElement>(null)
  const focar = useRef<{ id: string; etapa: EtapaObra } | null>(null)

  // O cartão muda de coluna quando a lista é relida; o foco vai com ele.
  useEffect(() => {
    const destino = focar.current
    const obra = destino && obras.find(({ obra: { id } }) => id === destino.id)?.obra
    if (!destino || (obra && obra.etapa !== destino.etapa)) return
    focar.current = null
    quadro.current?.querySelector<HTMLElement>(`[data-obra="${destino.id}"] a`)?.focus()
  }, [obras])

  const levar = async (obra: Obra, etapa: EtapaObra) => {
    if (!mover || enviando || etapa === obra.etapa) return
    setMensagem('')
    const gravou = await enviar(async () => {
      focar.current = { id: obra.id, etapa }
      await mover(obra, etapa)
    })
    if (!gravou) {
      focar.current = null
      return
    }
    setMensagem(etapa === 'concluida'
      ? `${obra.nome} foi concluída com a data de hoje, ${formatarData(hoje())}. Para corrigir a data, edite a obra.`
      : `${obra.nome} passou para ${ETAPA_OBRA[etapa]}.`)
  }

  const colunas = ETAPAS.map((etapa) => ({ etapa, daEtapa: obras.filter(({ obra }) => obra.etapa === etapa) }))
    // No celular, colunas vazias só aumentariam o caminho.
    .filter(({ daEtapa }) => !celular || daEtapa.length > 0)

  const cartao = ({ obra, cliente, custos }: ObraDetalhada) => {
    const movivel = mover !== undefined && podeMover(obra)
    const anterior = etapaVizinha(obra.etapa, -1)
    const proxima = etapaVizinha(obra.etapa, 1)
    return (
      <li
        key={obra.id} data-obra={obra.id} draggable={movivel && !celular}
        onDragStart={(evento) => {
          evento.dataTransfer.effectAllowed = 'move'
          evento.dataTransfer.setData('text/plain', obra.codigo)
          setArrastada(obra)
        }}
        onDragEnd={() => { setArrastada(null); setAlvo(null) }}
        className={classes('relative rounded-lg border border-borda bg-superficie p-3 transition-colors hover:border-texto-suave', movivel && !celular && 'cursor-grab active:cursor-grabbing', arrastada?.id === obra.id && 'opacity-50')}
      >
        <p className="text-xs text-texto-suave">{obra.codigo} · {formatarPotencia(obra.potenciaWp)}</p>
        <h3 className="mt-0.5 font-semibold break-words">
          <LinkInterno to={`/obras/${obra.id}`} draggable={false} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-acao">{obra.nome}</LinkInterno>
        </h3>
        {cliente && <p className="truncate text-texto-suave">{cliente.nome}</p>}
        <div className="mt-2 flex items-end justify-between gap-2">
          <div className="space-y-1.5">
            <SelosDaObra obra={obra} referencia={referencia} acimaDoOrcamento={custos.acimaDoOrcamento} />
            <p className="text-xs text-texto-suave tabular-nums">{obra.dataConclusao ? `Concluída em ${formatarData(obra.dataConclusao)}` : `Previsão ${formatarData(obra.dataPrevistaConclusao)}`}</p>
          </div>
          {movivel && (
            <span className="relative flex shrink-0 gap-1">
              {anterior && <Botao variante="discreto" className="w-11 px-0 md:w-10" aria-disabled={enviando} aria-label={`Voltar ${obra.nome} para ${ETAPA_OBRA[anterior]}`} title={`Voltar para ${ETAPA_OBRA[anterior]}`} onClick={() => void levar(obra, anterior)}><ChevronLeft aria-hidden className="size-5" /></Botao>}
              {proxima && <Botao className="w-11 px-0 md:w-10" aria-disabled={enviando} aria-label={`Avançar ${obra.nome} para ${ETAPA_OBRA[proxima]}`} title={`Avançar para ${ETAPA_OBRA[proxima]}`} onClick={() => void levar(obra, proxima)}><ChevronRight aria-hidden className="size-5" /></Botao>}
            </span>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="space-y-3">
      <AvisoDeFalha falha={falha} titulo="A etapa não foi alterada" />
      {mensagem && <Aviso key={mensagem} tom="positivo" titulo={mensagem} anunciar />}
      <div ref={quadro} role="region" aria-label="Quadro de etapas, área rolável" tabIndex={0} className="-mx-4 flex snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:scroll-px-0 md:snap-none md:px-0">
        {colunas.map(({ etapa, daEtapa }) => {
          const inteira = abertas.includes(etapa)
          return (
            <section
              key={etapa} aria-label={`${ETAPA_OBRA[etapa]}, ${daEtapa.length} ${daEtapa.length === 1 ? 'obra' : 'obras'}`}
              onDragOver={(evento) => {
                if (!arrastada) return
                evento.preventDefault()
                setAlvo(etapa)
              }}
              onDrop={(evento) => {
                evento.preventDefault()
                setAlvo(null)
                if (arrastada) void levar(arrastada, etapa)
              }}
              className={classes('w-[82vw] shrink-0 snap-start rounded-xl border bg-superficie-2 p-3 transition-colors sm:w-72', alvo === etapa ? 'border-acao' : 'border-borda')}
            >
              <h2 className="mb-3 flex items-center justify-between gap-2 font-semibold">{ETAPA_OBRA[etapa]}<span className="font-normal text-texto-suave tabular-nums">{daEtapa.length}</span></h2>
              {daEtapa.length === 0 ? <p className="py-4 text-center text-texto-suave">Nenhuma obra</p> : <ul className="space-y-2">{daEtapa.slice(0, inteira ? undefined : POR_COLUNA).map(cartao)}</ul>}
              {daEtapa.length > POR_COLUNA && !inteira && <Botao className="mt-2 w-full" onClick={() => setAbertas([...abertas, etapa])}>Mostrar todas</Botao>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

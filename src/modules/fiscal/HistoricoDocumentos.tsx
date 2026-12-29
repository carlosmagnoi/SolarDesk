import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { PainelFiltros } from '@/components/ui/PainelFiltros'
import { Selo } from '@/components/ui/Selo'
import type { StatusValidacao } from '@/domain/types'
import { useCelular } from '@/hooks/useCelular'
import { classes } from '@/lib/classes'
import { formatarData, formatarMoeda } from '@/lib/formatar'
import type { DocumentoFiscal } from '@/services/fiscal'
import { STATUS_VALIDACAO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'
import { DetalheDocumento } from './DetalheDocumento'

type FiltroTipo = 'todos' | 'entrada' | 'saida'
type FiltroStatus = 'todos' | StatusValidacao

interface HistoricoDocumentosProps {
  titulo?: string
  documentos: DocumentoFiscal[]
  vazio?: string
}

/** Lista e detalhe lado a lado; no celular, um de cada vez. */
export function HistoricoDocumentos({ titulo = 'Histórico de documentos', documentos, vazio = 'Nenhum documento com estes filtros' }: HistoricoDocumentosProps) {
  const celular = useCelular()
  // A nota aberta fica no endereço: o botão Voltar do aparelho retorna à lista.
  const [parametros, setParametros] = useSearchParams()
  const selecionadoId = parametros.get('nota')
  const [tipo, setTipo] = useState<FiltroTipo>('todos')
  const [status, setStatus] = useState<FiltroStatus>('todos')

  const filtrados = documentos.filter(
    ({ nota }) => (tipo === 'todos' || nota.tipo === tipo) && (status === 'todos' || nota.statusValidacao === status),
  )
  const escolhido = filtrados.find(({ nota }) => nota.id === selecionadoId)
  const selecionado = escolhido ?? (celular ? undefined : filtrados[0])
  const selecionar = (id: string | null) =>
    setParametros((atuais) => {
      const novos = new URLSearchParams(atuais)
      if (id) novos.set('nota', id)
      else novos.delete('nota')
      return novos
    }, { preventScrollReset: !celular, replace: !celular })

  if (celular && escolhido) {
    return (
      <div className="space-y-3">
        <Botao variante="discreto" className="-ml-2 text-acao!" onClick={() => selecionar(null)}><ChevronLeft aria-hidden className="size-5" />Voltar às notas</Botao>
        <DetalheDocumento documento={escolhido} />
      </div>
    )
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[26rem_1fr]">
      <Cartao titulo={titulo} descricao={`${filtrados.length} de ${documentos.length} documentos`}>
        <div className="mb-4"><PainelFiltros rotulo="Filtros dos documentos" ativos={Number(tipo !== 'todos') + Number(status !== 'todos')} className="*:flex-1">
          <CampoSelecao rotulo="Tipo" value={tipo} onChange={(evento) => setTipo(evento.target.value as FiltroTipo)}>
            <option value="todos">Todos</option>
            <option value="entrada">Entrada</option>
            <option value="saida">Saída</option>
          </CampoSelecao>
          <CampoSelecao rotulo="Validação" value={status} onChange={(evento) => setStatus(evento.target.value as FiltroStatus)}>
            <option value="todos">Todas</option>
            {Object.entries(STATUS_VALIDACAO).map(([valor, { texto }]) => <option key={valor} value={valor}>{texto}</option>)}
          </CampoSelecao>
        </PainelFiltros></div>
        {filtrados.length === 0 ? (
          <EstadoVazio titulo={vazio} />
        ) : (
          <ul aria-label="Documentos" className="-mx-2 space-y-0.5 px-2 py-1 md:max-h-80 md:overflow-y-auto xl:max-h-[40rem]">
            {filtrados.map(({ nota, participante }) => {
              const ativo = nota.id === selecionado?.nota.id
              return (
                <li key={nota.id}>
                  <button
                    type="button"
                    aria-pressed={celular ? undefined : ativo}
                    onClick={() => selecionar(nota.id)}
                    className={classes('w-full rounded-lg px-3 py-2.5 text-left transition-colors', ativo ? 'bg-positivo-fundo' : 'hover:bg-superficie-2')}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-medium">{participante}</span>
                      <span className="flex items-center gap-1 tabular-nums">{formatarMoeda(nota.valorTotal)}{celular && <ChevronRight aria-hidden className="size-4 text-texto-suave" />}</span>
                    </span>
                    <span className={classes('mt-1 flex items-center justify-between gap-3 text-xs', ativo ? 'text-texto' : 'text-texto-suave')}>
                      <span>{nota.tipo === 'entrada' ? 'Entrada' : 'Saída'} {nota.numero} · {formatarData(nota.emissao)}</span>
                      {nota.situacao === 'cancelada' ? <Selo tom="critico">Cancelada</Selo> : <SeloStatus rotulo={STATUS_VALIDACAO[nota.statusValidacao]} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Cartao>
      {selecionado && <DetalheDocumento documento={selecionado} />}
    </div>
  )
}

import { useState } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { Selo } from '@/components/ui/Selo'
import type { StatusValidacao } from '@/domain/types'
import { classes } from '@/lib/classes'
import { formatarData, formatarMoeda } from '@/lib/formatar'
import type { DocumentoFiscal } from '@/services/fiscal'
import { STATUS_VALIDACAO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'
import { DetalheDocumento } from './DetalheDocumento'

type FiltroTipo = 'todos' | 'entrada' | 'saida'
type FiltroStatus = 'todos' | StatusValidacao

const CAMPO = 'mt-1 block min-h-10 w-full rounded-lg border border-borda bg-superficie px-3 text-texto'

export function HistoricoDocumentos({ documentos }: { documentos: DocumentoFiscal[] }) {
  const [tipo, setTipo] = useState<FiltroTipo>('todos')
  const [status, setStatus] = useState<FiltroStatus>('todos')
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)

  const filtrados = documentos.filter(
    ({ nota }) => (tipo === 'todos' || nota.tipo === tipo) && (status === 'todos' || nota.statusValidacao === status),
  )
  const selecionado = filtrados.find(({ nota }) => nota.id === selecionadoId) ?? filtrados[0]

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[26rem_1fr]">
      <Cartao titulo="Histórico de documentos" descricao={`${filtrados.length} de ${documentos.length} documentos`}>
        <div className="mb-4 grid grid-cols-2 gap-3 text-xs text-texto-suave">
          <label>
            Tipo
            <select className={CAMPO} value={tipo} onChange={(evento) => setTipo(evento.target.value as FiltroTipo)}>
              <option value="todos">Todos</option>
              <option value="entrada">Entrada</option>
              <option value="saida">Saída</option>
            </select>
          </label>
          <label>
            Validação
            <select className={CAMPO} value={status} onChange={(evento) => setStatus(evento.target.value as FiltroStatus)}>
              <option value="todos">Todas</option>
              {Object.entries(STATUS_VALIDACAO).map(([valor, { texto }]) => <option key={valor} value={valor}>{texto}</option>)}
            </select>
          </label>
        </div>
        {filtrados.length === 0 ? (
          <EstadoVazio titulo="Nenhum documento com estes filtros" />
        ) : (
          <ul aria-label="Documentos" className="-mx-2 max-h-80 space-y-0.5 overflow-y-auto px-2 py-1 xl:max-h-[40rem]">
            {filtrados.map(({ nota, participante }) => {
              const ativo = nota.id === selecionado?.nota.id
              return (
                <li key={nota.id}>
                  <button
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setSelecionadoId(nota.id)}
                    className={classes('w-full rounded-lg px-3 py-2.5 text-left transition-colors', ativo ? 'bg-positivo-fundo' : 'hover:bg-superficie-2')}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-medium">{participante}</span>
                      <span className="tabular-nums">{formatarMoeda(nota.valorTotal)}</span>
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

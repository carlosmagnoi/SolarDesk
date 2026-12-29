import { ArrowRight, Ban, CirclePause, CirclePlay } from 'lucide-react'
import { useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import { Cartao } from '@/components/ui/Cartao'
import { conferirAndamento, ETAPAS, etapaVizinha, podeArquivar } from '@/domain/calculations/obras'
import type { AndamentoObra, EtapaObra } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { hoje } from '@/lib/hoje'
import { AvisoDeFalha } from '@/modules/acesso/AvisoDeFalha'
import type { DetalheDaObra } from '@/services/obras'
import { ETAPA_OBRA } from '../rotulos'
import { ProgressoDaEtapa } from './partes'

type Mudanca = 'etapa' | 'suspensa' | 'cancelada'
const FORMULARIOS: Record<Mudanca, { titulo: string; botao: string; efeito: string }> = {
  etapa: { titulo: 'Mudar etapa', botao: 'Salvar etapa', efeito: 'Dá para voltar a uma etapa anterior. A mudança fica no histórico.' },
  suspensa: { titulo: 'Suspender a obra', botao: 'Suspender', efeito: 'A obra fica parada na etapa atual até ser retomada.' },
  cancelada: { titulo: 'Cancelar a obra', botao: 'Confirmar cancelamento', efeito: 'A obra sai das que estão em andamento. O histórico e os custos continuam, e ela pode ser reaberta.' },
}

function FormularioDeAndamento({ tipo, detalhe: { obra }, aoSalvar, aoFechar }: {
  tipo: Mudanca
  detalhe: DetalheDaObra
  aoSalvar: (andamento: AndamentoObra) => Promise<void>
  aoFechar: () => void
}) {
  const { titulo, botao, efeito } = FORMULARIOS[tipo]
  // O campo de data é texto; vazio equivale a não informado.
  const inicial = { etapa: tipo === 'etapa' ? etapaVizinha(obra.etapa, 1) ?? 'aguardando_conexao' : obra.etapa, motivo: '', dataConclusao: obra.dataConclusao ?? hoje() }
  const { valores, campo, enviando, falha, salvar, formulario } = useFicha(inicial, (digitado) =>
    conferirAndamento({ ...digitado, situacao: tipo === 'etapa' ? 'ativa' : tipo, dataConclusao: digitado.dataConclusao || null }, obra.dataInicio, hoje()), aoSalvar)
  return (
    <form ref={formulario} noValidate aria-label={titulo} onSubmit={(evento) => void salvar(evento)} className="mt-4 space-y-4 border-t border-borda pt-4">
      <p className="text-texto-suave">{efeito}</p>
      {tipo === 'etapa' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSelecao rotulo="Nova etapa" formulario {...campo('etapa')}>{ETAPAS.filter((etapa) => etapa !== obra.etapa).map((etapa) => <option key={etapa} value={etapa}>{ETAPA_OBRA[etapa]}</option>)}</CampoSelecao>
          {valores.etapa === 'concluida' && <CampoTexto rotulo="Data de conclusão" type="date" max={hoje()} {...campo('dataConclusao')} />}
        </div>
      ) : <CampoArea rotulo="Motivo" autoFocus maxLength={500} rows={2} dica="Todos que veem a obra leem o motivo." {...campo('motivo')} />}
      <AvisoDeFalha falha={falha} titulo="O andamento não foi alterado" />
      <div className="flex flex-wrap gap-2">
        <BotaoEnvio enviando={enviando}>{enviando ? 'Salvando…' : botao}</BotaoEnvio>
        <Botao variante="discreto" onClick={aoFechar}>Voltar</Botao>
      </div>
    </form>
  )
}

/** Etapa atual e, para quem pode, a mudança de etapa e de situação. */
export function Andamento({ detalhe, editavel, aoMudar }: { detalhe: DetalheDaObra; editavel: boolean; aoMudar: (mensagem: string) => void }) {
  const { obra, motivo } = detalhe
  return (
    <Cartao titulo="Andamento">
      <ProgressoDaEtapa obra={obra} />
      {motivo && <div className="mt-4"><Aviso tom={obra.situacao === 'cancelada' ? 'critico' : 'alerta'} titulo={obra.situacao === 'cancelada' ? 'Obra cancelada' : 'Obra suspensa'}><p className="break-words whitespace-pre-line">{motivo}</p></Aviso></div>}
      {editavel && <Controles detalhe={detalhe} aoMudar={aoMudar} />}
    </Cartao>
  )
}

function Controles({ detalhe, aoMudar }: { detalhe: DetalheDaObra; aoMudar: (mensagem: string) => void }) {
  const { obras } = useCadastros()
  const { obra } = detalhe
  const [aberto, setAberto] = useState<Mudanca | null>(null)
  const { enviando, falha, enviar } = useEnvio()
  const proxima = etapaVizinha(obra.etapa, 1)
  const ativa = obra.situacao === 'ativa'

  const mudar = async (andamento: AndamentoObra, mensagem: string) => {
    await obras.mudarAndamento(obra.id, andamento)
    setAberto(null)
    aoMudar(mensagem)
  }
  const irPara = (etapa: EtapaObra, mensagem = `A obra passou para ${ETAPA_OBRA[etapa]}`) => enviar(() => mudar({ etapa, situacao: 'ativa', motivo: '', dataConclusao: null }, mensagem))
  const arquivar = (arquivada: boolean) => enviar(async () => {
    await obras.arquivar(obra.id, arquivada)
    aoMudar(arquivada ? 'Obra arquivada' : 'Obra de volta às listas')
  })

  if (obra.arquivada) {
    return (
      <div className="mt-4 space-y-3 border-t border-borda pt-4">
        <p className="text-texto-suave">Arquivada: fora das listas, com histórico e valores preservados.</p>
        <BotaoEnvio type="button" enviando={enviando} onClick={() => void arquivar(false)}>Desarquivar</BotaoEnvio>
        <AvisoDeFalha falha={falha} titulo="A obra não foi desarquivada" />
      </div>
    )
  }
  if (aberto) {
    return (
      <FormularioDeAndamento
        key={aberto} tipo={aberto} detalhe={detalhe} aoFechar={() => setAberto(null)}
        aoSalvar={(andamento) => mudar(andamento, aberto === 'etapa' ? `A obra passou para ${ETAPA_OBRA[andamento.etapa]}` : aberto === 'suspensa' ? 'Obra suspensa' : 'Obra cancelada')}
      />
    )
  }
  return (
    <div className="mt-4 space-y-3 border-t border-borda pt-4">
      <div className="flex flex-wrap gap-2 max-sm:[&>*]:w-full">
        {ativa && proxima && (
          // Concluir pede a data, então passa pelo formulário.
          <BotaoEnvio type="button" enviando={enviando} onClick={() => (proxima === 'concluida' ? setAberto('etapa') : void irPara(proxima))}>
            Avançar para {ETAPA_OBRA[proxima]}<ArrowRight aria-hidden className="size-4" />
          </BotaoEnvio>
        )}
        {ativa && <Botao onClick={() => setAberto('etapa')}>{proxima ? 'Mudar etapa' : 'Voltar a uma etapa'}</Botao>}
        {!ativa && <BotaoEnvio type="button" enviando={enviando} onClick={() => void irPara(obra.etapa, `${obra.situacao === 'suspensa' ? 'Obra retomada' : 'Obra reaberta'} em ${ETAPA_OBRA[obra.etapa]}`)}><CirclePlay aria-hidden className="size-4" />{obra.situacao === 'suspensa' ? 'Retomar obra' : 'Reabrir obra'}</BotaoEnvio>}
        {ativa && proxima && <Botao onClick={() => setAberto('suspensa')}><CirclePause aria-hidden className="size-4" />Suspender</Botao>}
        {obra.situacao !== 'cancelada' && proxima && <Botao variante="discreto" onClick={() => setAberto('cancelada')}><Ban aria-hidden className="size-4" />Cancelar obra</Botao>}
        {podeArquivar(obra) && <Botao aria-disabled={enviando} onClick={() => void arquivar(true)}>Arquivar</Botao>}
      </div>
      {!podeArquivar(obra) && <p className="text-xs text-texto-suave">Para arquivar, conclua ou cancele a obra.</p>}
      <AvisoDeFalha falha={falha} titulo="O andamento não foi alterado" />
    </div>
  )
}

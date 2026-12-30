import { useCallback } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import type { Erros } from '@/domain/calculations/cadastros'
import { type ConferenciaDasNotas, conferirNotas, type DiferencaDaNota, diferencasDaNota } from '@/domain/calculations/compras'
import { centavos } from '@/domain/calculations/dinheiro'
import type { NotaDoPedido, PedidoDetalhado } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { useEnvio } from '@/hooks/useEnvio'
import { useFicha } from '@/hooks/useFicha'
import { formatarData, formatarMoeda } from '@/lib/formatar'
import { AvisoDeFalha } from '../acesso/AvisoDeFalha'
import { LINK } from './partes'

type Mudou = (mensagem: string) => void
const descrever = ({ numero, emissao, valorTotal }: NotaDoPedido) => `Nota ${numero} · ${formatarData(emissao)} · ${formatarMoeda(valorTotal)}`

const DIFERENCAS: Record<DiferencaDaNota, { selo: string; titulo: string }> = {
  homologacao: { selo: 'Sem valor fiscal', titulo: 'Esta nota é de teste, sem valor fiscal' },
  destinacao: { selo: 'Outra destinação', titulo: 'A nota foi importada com outra destinação' },
  obra: { selo: 'Outra obra', titulo: 'A nota foi importada para outra obra' },
}

function Conferencia({ pedido, conferencia: { faturado, diferenca, situacao } }: { pedido: PedidoDetalhado; conferencia: ConferenciaDasNotas }) {
  const valor = formatarMoeda(Math.abs(diferenca))
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-superficie-2 p-4">
      <p className="min-w-0 flex-1 basis-56">Notas <strong className="tabular-nums">{formatarMoeda(faturado)}</strong> de <span className="tabular-nums">{formatarMoeda(pedido.valorTotal)}</span> pedidos</p>
      {situacao === 'igual' ? <Selo tom="positivo">Valores iguais</Selo>
        : situacao === 'acima' ? <Selo tom="critico">{valor} acima do pedido</Selo> : <Selo tom="info">{`Faltam ${valor}`}</Selo>}
    </div>
  )
}

function Vincular({ pedido, aoMudar }: { pedido: PedidoDetalhado; aoMudar: Mudou }) {
  const { compras } = useCadastros()
  const fornecedorId = pedido.fornecedor.id
  // Relê depois de cada mudança do pedido: a nota desvinculada volta à lista.
  const vinculadas = pedido.notas.length
  const disponiveis = useConsulta(useCallback(() => {
    void vinculadas
    return compras.notasParaVincular(fornecedorId)
  }, [compras, fornecedorId, vinculadas]))
  const { campo, valores, enviando, falha, salvar, formulario } = useFicha({ notaId: '' }, (dados) => {
    const erros: Erros<{ notaId: string }> = dados.notaId ? {} : { notaId: 'Escolha a nota.' }
    return { dados, erros }
  }, async ({ notaId }) => {
    await compras.vincularNota(notaId, pedido.id)
    aoMudar('Nota vinculada')
  })
  return (
    <div className="mt-4 border-t border-borda pt-4">
      {disponiveis.status === 'carregando' ? <p className="text-texto-suave">Procurando notas do fornecedor…</p> : <Consulta estado={disponiveis}>
        {(notas) => notas.length === 0 ? <p className="text-texto-suave">Não há outra nota de venda, com valor fiscal, importada deste fornecedor e sem pedido.</p> : (
          <form ref={formulario} noValidate aria-label="Vincular nota" onSubmit={(evento) => void salvar(evento)} className="flex flex-wrap items-start gap-3">
            <CampoSelecao rotulo="Vincular nota importada" className="flex-1 basis-64" {...campo('notaId')}>
              <option value="">Escolha</option>
              {notas.map((nota) => <option key={nota.id} value={nota.id}>{descrever(nota)}</option>)}
            </CampoSelecao>
            <BotaoEnvio enviando={enviando} variante="secundario" className="mt-5 max-sm:mt-0 max-sm:w-full">{enviando ? 'Vinculando…' : 'Vincular'}</BotaoEnvio>
            <div className="w-full space-y-3 empty:hidden">
              {notas.filter(({ id }) => id === valores.notaId).flatMap((nota) => diferencasDaNota(nota, pedido.ficha)).map((diferenca) => (
                <Aviso key={diferenca} tom="alerta" titulo={DIFERENCAS[diferenca].titulo} anunciar>Confira se é a nota certa. O vínculo é permitido e não muda o que foi informado na nota.</Aviso>
              ))}
              <AvisoDeFalha falha={falha} titulo="A nota não foi vinculada" />
            </div>
          </form>
        )}
      </Consulta>}
    </div>
  )
}

function Nota({ nota, diferencas, editavel, aoMudar }: { nota: NotaDoPedido; diferencas: DiferencaDaNota[]; editavel: boolean; aoMudar: Mudou }) {
  const { compras } = useCadastros()
  const { enviando, falha, enviar } = useEnvio()
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 flex-1 basis-48">
        <LinkInterno to={`/notas-fiscais/${nota.id}`} className={LINK}>Nota {nota.numero}</LinkInterno>
        <p className="text-texto-suave">Emitida em {formatarData(nota.emissao)}</p>
        {diferencas.length > 0 && <p className="mt-1 flex flex-wrap gap-2">{diferencas.map((diferenca) => <Selo key={diferenca} tom="alerta">{DIFERENCAS[diferenca].selo}</Selo>)}</p>}
      </div>
      <strong className="tabular-nums">{formatarMoeda(nota.valorTotal)}</strong>
      {editavel && (
        <Botao variante="discreto" aria-disabled={enviando} aria-label={`Desvincular nota ${nota.numero}`} onClick={() => void enviar(async () => {
          await compras.vincularNota(nota.id, null)
          aoMudar('Nota desvinculada')
        })}>{enviando ? 'Desfazendo…' : 'Desvincular'}</Botao>
      )}
      {falha && <div className="w-full"><AvisoDeFalha falha={falha} titulo="O vínculo não foi desfeito" /></div>}
    </li>
  )
}

/** Compara o que foi pedido com o que o fornecedor cobrou (RN-35). Só para quem pode ver notas. */
export function NotasDoPedido({ pedido, aoMudar }: { pedido: PedidoDetalhado; aoMudar: Mudou }) {
  const editavel = usePermissao()('atualizar', 'notas_fiscais')
  const aceita = pedido.status === 'aprovado' || pedido.status === 'encerrado'
  const conferencia = conferirNotas(centavos(pedido.valorTotal), pedido.notas)
  return (
    <Cartao titulo="Notas fiscais" descricao="Compara o total das notas com o do pedido. Não confere item a item nem gera conta a pagar.">
      {pedido.notas.length === 0 ? <p>{aceita ? 'Nenhuma nota vinculada.' : 'As notas podem ser vinculadas depois que o pedido for aprovado.'}</p> : (
        <>
          <Conferencia pedido={pedido} conferencia={conferencia} />
          <ul aria-label="Notas vinculadas" className="divide-y divide-borda">
            {pedido.notas.map((nota) => <Nota key={nota.id} nota={nota} diferencas={diferencasDaNota(nota, pedido.ficha)} editavel={editavel} aoMudar={aoMudar} />)}
          </ul>
        </>
      )}
      {/* A chave limpa a escolha depois de vincular. */}
      {editavel && aceita && <Vincular key={pedido.notas.map(({ id }) => id).join()} pedido={pedido} aoMudar={aoMudar} />}
    </Cartao>
  )
}

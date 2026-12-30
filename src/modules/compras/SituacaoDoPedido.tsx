import { useState } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Botao } from '@/components/ui/Botao'
import { BotaoEnvio } from '@/components/ui/BotaoEnvio'
import { CampoArea } from '@/components/ui/CampoArea'
import { Cartao } from '@/components/ui/Cartao'
import type { Erros } from '@/domain/calculations/cadastros'
import { type MudancaDePedido, mudancasPossiveis } from '@/domain/calculations/compras'
import type { PedidoDetalhado } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useFicha } from '@/hooks/useFicha'
import { AvisoDeFalha } from '../acesso/AvisoDeFalha'

type Mudanca = ReturnType<typeof mudancasPossiveis>[number]
const TEXTOS: Record<MudancaDePedido, { acao: string; confirmar: string; feito: string; efeito: (temObra: boolean) => string }> = {
  aprovar: {
    acao: 'Aprovar', confirmar: 'Confirmar aprovação', feito: 'Pedido aprovado',
    efeito: (temObra) => (temObra ? 'O total passa a contar como custo comprometido da obra, e o pedido deixa de ser editável.' : 'O pedido deixa de ser editável. Sem obra, ele não entra no custo de nenhuma.'),
  },
  devolver: { acao: 'Devolver para rascunho', confirmar: 'Devolver', feito: 'Pedido devolvido para rascunho', efeito: () => 'O pedido volta a ser editável e deixa de comprometer valor até nova aprovação.' },
  encerrar: {
    acao: 'Encerrar', confirmar: 'Confirmar encerramento', feito: 'Pedido encerrado',
    efeito: (temObra) => (temObra ? 'Use quando não houver mais nada a receber. O valor sai do comprometido e continua nos números da obra, como compra aguardando lançamento de custo.' : 'Use quando não houver mais nada a receber.'),
  },
  reabrir: { acao: 'Reabrir', confirmar: 'Confirmar reabertura', feito: 'Pedido reaberto', efeito: (temObra) => (temObra ? 'O total volta a contar como custo comprometido da obra.' : 'O pedido volta a ficar aprovado.') },
  cancelar: { acao: 'Cancelar pedido', confirmar: 'Confirmar cancelamento', feito: 'Pedido cancelado', efeito: () => 'O pedido fica no histórico e não pode ser reaberto.' },
}

function FormularioDeMudanca({ pedido, mudanca: { mudanca, para, exigeMotivo }, aoConcluir, aoFechar }: {
  pedido: PedidoDetalhado
  mudanca: Mudanca
  aoConcluir: (mensagem: string) => void
  aoFechar: () => void
}) {
  const { compras } = useCadastros()
  const { acao, confirmar, feito, efeito } = TEXTOS[mudanca]
  const { campo, enviando, falha, salvar, formulario } = useFicha({ motivo: '' }, ({ motivo }) => {
    const erros: Erros<{ motivo: string }> = exigeMotivo && !motivo.trim() ? { motivo: 'Escreva o motivo.' } : {}
    return { dados: { motivo: motivo.trim() }, erros }
  }, async ({ motivo }) => {
    await compras.mudar(pedido, para, motivo)
    aoConcluir(feito)
  })
  return (
    <form ref={formulario} noValidate aria-label={acao} onSubmit={(evento) => void salvar(evento)} className="mt-4 space-y-4 border-t border-borda pt-4">
      <p>{efeito(pedido.obra !== null)}</p>
      {exigeMotivo && <CampoArea rotulo="Motivo" autoFocus rows={2} maxLength={500} dica="Fica no histórico do pedido." {...campo('motivo')} />}
      <AvisoDeFalha falha={falha} titulo="A situação não foi alterada" />
      <div className="flex flex-wrap gap-2">
        <BotaoEnvio enviando={enviando} autoFocus={!exigeMotivo}>{enviando ? 'Salvando…' : confirmar}</BotaoEnvio>
        <Botao variante="discreto" onClick={aoFechar}>Voltar</Botao>
      </div>
    </form>
  )
}

export function SituacaoDoPedido({ pedido, aoMudar }: { pedido: PedidoDetalhado; aoMudar: (mensagem: string) => void }) {
  const pode = usePermissao()
  const [aberta, setAberta] = useState<Mudanca | null>(null)
  const editar = pode('atualizar', 'pedidos_compra')
  const aprovar = pode('atualizar', 'pedidos_aprovacao')
  const { status, obra, notas, historico } = pedido
  const mudancas = mudancasPossiveis(status, { editar, aprovar }, notas.length > 0)
  const cancelamento = historico.find((evento) => evento.tipo === 'status' && evento.para === 'cancelado')
  const explicacao = {
    rascunho: `Ainda não compromete valor.${editar && !aprovar ? ' A aprovação é do proprietário ou do administrador.' : ''}`,
    aprovado: obra ? 'O total conta como custo comprometido da obra. Não é custo realizado.' : 'Compra sem obra: não entra no custo de nenhuma.',
    encerrado: obra ? 'Compra concluída. O valor continua nos números da obra, aguardando o lançamento de custo. Não é custo realizado.' : 'Compra concluída. Sem obra, ela não entra no custo de nenhuma.',
    cancelado: '',
  }[status]
  return (
    <Cartao titulo="Situação">
      {status === 'cancelado' ? (
        <Aviso tom="critico" titulo="Pedido cancelado">{cancelamento?.tipo === 'status' && <p className="break-words whitespace-pre-line">{cancelamento.motivo}</p>}</Aviso>
      ) : <p>{explicacao}</p>}
      {status === 'aprovado' && aprovar && notas.length > 0 && <p className="mt-1 text-texto-suave">Com nota vinculada, o pedido não pode ser devolvido nem cancelado.</p>}
      {aberta ? <FormularioDeMudanca key={aberta.mudanca} pedido={pedido} mudanca={aberta} aoFechar={() => setAberta(null)} aoConcluir={(mensagem) => { setAberta(null); aoMudar(mensagem) }} /> : mudancas.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-borda pt-4 max-sm:[&>*]:w-full">
          {mudancas.map((mudanca) => (
            <Botao key={mudanca.mudanca} variante={mudanca.mudanca === 'aprovar' ? 'primario' : mudanca.mudanca === 'cancelar' ? 'discreto' : 'secundario'} onClick={() => setAberta(mudanca)}>
              {TEXTOS[mudanca.mudanca].acao}
            </Botao>
          ))}
        </div>
      )}
    </Cartao>
  )
}

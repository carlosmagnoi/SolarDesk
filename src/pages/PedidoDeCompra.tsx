import { ArrowLeft, Pencil } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Aviso } from '@/components/ui/Aviso'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { ListaDeDados } from '@/components/ui/ListaDeDados'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { totalDoItem } from '@/domain/calculations/compras'
import type { EventoDoPedido, ItemDoPedido, PedidoDetalhado } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useRecarregavel } from '@/hooks/useRecarregavel'
import { AUSENTE, formatarData, formatarMoeda, formatarMomento, formatarQuantidade } from '@/lib/formatar'
import { NotasDoPedido } from '@/modules/compras/NotasDoPedido'
import { LINK, ROTA_PEDIDOS } from '@/modules/compras/partes'
import { Previsao } from '@/modules/compras/Previsao'
import { SituacaoDoPedido } from '@/modules/compras/SituacaoDoPedido'
import { CATEGORIA_CUSTO, DESTINACAO_DA_COMPRA, STATUS_PEDIDO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'

const colunas: Coluna<ItemDoPedido & { chave: number }>[] = [
  {
    titulo: 'Item', celula: ({ materialId, descricao }) => (materialId
      ? <LinkInterno to={`/estoque/materiais/${materialId}`} className="text-acao underline-offset-4 hover:underline">{descricao}</LinkInterno> : descricao),
  },
  { titulo: 'Quantidade', celula: ({ quantidade, unidade }) => `${formatarQuantidade(quantidade)} ${unidade}`, numerica: true },
  { titulo: 'Preço unitário', celula: ({ valorUnitario }) => formatarMoeda(valorUnitario), numerica: true },
  { titulo: 'Total', celula: (item) => formatarMoeda(totalDoItem(item)), numerica: true },
]

function Itens({ pedido: { ficha, valorItens, valorTotal } }: { pedido: PedidoDetalhado }) {
  return (
    <Cartao titulo="Itens">
      <Tabela legenda="Itens do pedido" colunas={colunas} linhas={ficha.itens.map((item, chave) => ({ ...item, chave }))} chave={({ chave }) => String(chave)} />
      <div className="mt-4 border-t border-borda pt-4 sm:ml-auto sm:max-w-80">
        <ListaDeDados linhas={[
          ['Itens', formatarMoeda(valorItens)],
          ['Frete', formatarMoeda(ficha.valorFrete)],
          ['Impostos e outras cobranças', formatarMoeda(ficha.valorOutras)],
          ['Desconto', ficha.valorDesconto > 0 ? `− ${formatarMoeda(ficha.valorDesconto)}` : formatarMoeda(ficha.valorDesconto)],
          ['Total do pedido', <strong key="total" className="text-lg">{formatarMoeda(valorTotal)}</strong>],
        ]} />
      </div>
    </Cartao>
  )
}

function descreverEvento(evento: EventoDoPedido): string {
  switch (evento.tipo) {
    case 'criacao': return 'Rascunho criado'
    case 'nota_vinculada': return `Nota ${evento.nota} vinculada`
    case 'nota_desvinculada': return `Nota ${evento.nota} desvinculada`
    case 'status':
      return evento.para === 'rascunho' ? 'Devolvido para rascunho' : evento.para === 'aprovado'
        ? `${evento.de === 'encerrado' ? 'Reaberto' : 'Aprovado'} com total de ${formatarMoeda(evento.valorTotal)}` : STATUS_PEDIDO[evento.para].texto
  }
}

function Historico({ historico }: Pick<PedidoDetalhado, 'historico'>) {
  return (
    <Cartao titulo="Histórico" descricao="Situação e notas. As alterações do rascunho ficam na auditoria da empresa.">
      <ol aria-label="Histórico do pedido" className="divide-y divide-borda">
        {historico.map((evento) => (
          <li key={evento.id} className="py-3 first:pt-0 last:pb-0">
            <p className="font-medium">{descreverEvento(evento)}</p>
            {evento.tipo === 'status' && evento.motivo && <p className="mt-0.5 break-words whitespace-pre-line">{evento.motivo}</p>}
            <p className="mt-0.5 text-texto-suave tabular-nums">{formatarMomento(evento.em)}{evento.autor && ` · ${evento.autor}`}</p>
          </li>
        ))}
      </ol>
    </Cartao>
  )
}

export default function PedidoDeCompra() {
  const { pedidoId = '' } = useParams()
  const { compras } = useCadastros()
  const pode = usePermissao()
  const navegar = useNavigate()
  const recebida = (useLocation().state as { mensagem?: string } | null)?.mensagem
  const [mensagem, setMensagem] = useState(recebida ?? null)
  // Consome o aviso: ao recarregar a página ele não deve reaparecer.
  useEffect(() => {
    if (recebida) void navegar('.', { replace: true, state: null, preventScrollReset: true })
  }, [recebida, navegar])
  const [estado, recarregar] = useRecarregavel(useCallback(() => compras.obter(pedidoId), [compras, pedidoId]))
  const concluir = (texto: string) => {
    setMensagem(texto)
    recarregar()
  }
  return (
    <div className="space-y-4 md:space-y-6">
      <LinkInterno to="/compras" className="inline-flex min-h-11 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline md:min-h-10">
        <ArrowLeft aria-hidden className="size-4" />Pedidos de compra
      </LinkInterno>
      <Consulta estado={estado}>
        {(pedido) => {
          if (!pedido) return <CabecalhoPagina titulo="Pedido não encontrado" descricao="Ele não existe nesta empresa, ou o seu perfil não pode vê-lo." />
          const { ficha, fornecedor, obra } = pedido
          return (
            <>
              <CabecalhoPagina
                titulo={pedido.numero} descricao={`${fornecedor.nome} · ${formatarMoeda(pedido.valorTotal)}`}
                acoes={
                  <div className="flex flex-wrap items-center gap-2">
                    <SeloStatus rotulo={STATUS_PEDIDO[pedido.status]} />
                    {pedido.status === 'rascunho' && pode('atualizar', 'pedidos_compra') && (
                      <LinkInterno to={`${ROTA_PEDIDOS}/${pedido.id}/editar`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-borda bg-superficie px-3 font-medium hover:bg-superficie-2 md:min-h-10">
                        <Pencil aria-hidden className="size-4" />Editar
                      </LinkInterno>
                    )}
                  </div>
                }
              />
              {mensagem && <Aviso key={mensagem} tom="positivo" titulo={mensagem} anunciar />}
              <SituacaoDoPedido key={pedido.versao} pedido={pedido} aoMudar={concluir} />
              <Cartao titulo="Dados do pedido">
                <ListaDeDados linhas={[
                  ['Fornecedor', <LinkInterno key="fornecedor" to={`/compras/fornecedores/${fornecedor.id}`} className={`${LINK} -my-2.5 md:my-0`}>{fornecedor.nome}</LinkInterno>],
                  ['Destinação', DESTINACAO_DA_COMPRA[ficha.destinacao]],
                  ...(obra ? [['Obra', <LinkInterno key="obra" to={`/obras/${obra.id}`} className={`${LINK} -my-2.5 md:my-0`}>{obra.codigo} · {obra.nome}</LinkInterno>] as [string, React.ReactNode]] : []),
                  ['Tipo de compra', CATEGORIA_CUSTO[ficha.categoria]],
                  ['Data do pedido', formatarData(ficha.dataPedido)],
                  ['Previsão de entrega', <Previsao key="previsao" pedido={{ status: pedido.status, previsaoEntrega: ficha.previsaoEntrega }} />],
                  ['Pagamento', ficha.condicoesPagamento || AUSENTE],
                ]} />
                {ficha.observacoes && <p className="mt-4 border-t border-borda pt-4 break-words whitespace-pre-line">{ficha.observacoes}</p>}
              </Cartao>
              <Itens pedido={pedido} />
              {pode('ler', 'notas_fiscais') && <NotasDoPedido pedido={pedido} aoMudar={concluir} />}
              <Historico historico={pedido.historico} />
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

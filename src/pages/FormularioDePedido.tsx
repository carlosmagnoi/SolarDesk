import { ArrowLeft } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { digitarPedido, itemVazio, type PedidoDigitado } from '@/domain/calculations/compras'
import type { FichaPedido } from '@/domain/types'
import { useEndereco } from '@/hooks/ambiente'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { hoje } from '@/lib/hoje'
import { FormularioPedido } from '@/modules/compras/FormularioPedido'
import { ROTA_PEDIDOS } from '@/modules/compras/partes'

/** Criação (`/compras/pedidos/novo`) e edição (`/compras/pedidos/<id>/editar`) de um rascunho. */
export default function FormularioDePedido() {
  const { pedidoId } = useParams()
  const [parametros] = useSearchParams()
  const { compras } = useCadastros()
  const pode = usePermissao()
  const navegar = useNavigate()
  // Um código por formulário aberto: repetir o envio depois de uma falha de rede não cria outro pedido (RN-36).
  const [envio] = useState(() => crypto.randomUUID())
  const endereco = useEndereco()
  const permitido = pode(pedidoId ? 'atualizar' : 'criar', 'pedidos_compra')
  const estado = useConsulta(useCallback(async () => {
    if (!permitido) return null
    const [opcoes, existente] = await Promise.all([compras.opcoes(), pedidoId ? compras.obter(pedidoId) : null])
    return { opcoes, existente }
  }, [compras, pedidoId, permitido]))

  const titulo = pedidoId ? 'Editar pedido' : 'Novo pedido'
  const rota = pedidoId ? `${ROTA_PEDIDOS}/${pedidoId}` : '/compras'
  const obraId = parametros.get('obra') ?? ''
  const vazio: PedidoDigitado = {
    fornecedorId: parametros.get('fornecedor') ?? '', destinacao: obraId ? 'obra' : '', obraId, categoria: 'materiais', dataPedido: hoje(), previsaoEntrega: '',
    condicoesPagamento: '', observacoes: '', valorFrete: '', valorOutras: '', valorDesconto: '', itens: [itemVazio('i0')],
  }
  return (
    <div className="space-y-4 md:space-y-6">
      <LinkInterno to={rota} className="inline-flex min-h-11 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline md:min-h-10">
        <ArrowLeft aria-hidden className="size-4" />{pedidoId ? 'Voltar ao pedido' : 'Compras e fornecedores'}
      </LinkInterno>
      <CabecalhoPagina titulo={titulo} descricao="O pedido fica em rascunho até ser aprovado. Ele não movimenta estoque nem contas a pagar." />
      {!permitido ? <Cartao><EstadoVazio titulo="Sem acesso">O seu perfil não registra pedidos de compra.</EstadoVazio></Cartao> : (
        <Consulta estado={estado}>
          {(dados) => {
            if (!dados) return null
            const { opcoes, existente } = dados
            if (pedidoId && !existente) return <Cartao><EstadoVazio titulo="Pedido não encontrado" /></Cartao>
            if (existente && existente.status !== 'rascunho') {
              return <Cartao><EstadoVazio titulo="Este pedido não pode ser editado">Só o rascunho muda. Um pedido aprovado precisa antes ser devolvido para rascunho.</EstadoVazio></Cartao>
            }
            const salvar = async (ficha: FichaPedido) => {
              const id = existente?.id ?? await compras.criar(ficha, envio)
              if (existente) await compras.atualizar({ id: existente.id, versao: existente.versao }, ficha)
              await navegar(endereco(`${ROTA_PEDIDOS}/${id}`), { replace: true, state: { mensagem: existente ? 'Rascunho salvo' : 'Rascunho criado' } })
            }
            return <Cartao><FormularioPedido inicial={existente ? digitarPedido(existente.ficha) : vazio} opcoes={opcoes} existente={existente !== null} aoSalvar={salvar} /></Cartao>
          }}
        </Consulta>
      )}
    </div>
  )
}

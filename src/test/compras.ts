import { totaisDoPedido } from '@/domain/calculations/compras'
import { centavos } from '@/domain/calculations/dinheiro'
import type { EventoDoPedido, FichaPedido, NotaDoPedido, PedidoCompra, PedidoDetalhado } from '@/domain/types'
import type { RepositorioDePedidos, RepositorioLeitura } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'

type EventoNovo = EventoDoPedido extends infer E ? E extends EventoDoPedido ? Omit<E, 'id' | 'em' | 'autor' | 'valorTotal'> : never : never

/** Pedidos em memória: o que é gravado aparece na lista, na ficha, no histórico e nos indicadores. */
export function pedidosFalsos({ notas = [] }: { notas?: NotaDoPedido[] } = {}) {
  const gravados = new Map<string, PedidoDetalhado>()
  const soltas = [...notas]
  const anotar = (pedido: PedidoDetalhado, evento: EventoNovo) => pedido.historico.unshift(
    { ...evento, id: `e${pedido.historico.length}`, em: '2026-12-30T12:00:00Z', autor: 'Pessoa Fictícia', valorTotal: pedido.valorTotal } as EventoDoPedido)
  const exigir = (id: string, versao: number) => {
    const pedido = gravados.get(id)!
    if (pedido.versao !== versao) throw new ErroDeAcesso('pedido_alterado')
    return pedido
  }
  const envios = new Map<string, string>()
  const gravar = (ficha: FichaPedido, anterior: PedidoDetalhado | null) => {
    const id = anterior?.id ?? `p${gravados.size + 1}`
    const novo: PedidoDetalhado = {
      id, numero: anterior?.numero ?? `PC-2026-${String(gravados.size + 1).padStart(3, '0')}`, status: 'rascunho', versao: (anterior?.versao ?? 0) + 1, ficha,
      fornecedor: { id: ficha.fornecedorId, nome: `Fornecedor ${ficha.fornecedorId}` }, obra: ficha.obraId ? { id: ficha.obraId, codigo: 'OB-2026-001', nome: 'Residência Um' } : null,
      ...totaisDoPedido(ficha), notas: [], historico: anterior?.historico ?? [],
    }
    gravados.set(id, novo)
    if (!anterior) anotar(novo, { tipo: 'criacao' })
    return id
  }
  const pedidos: RepositorioDePedidos = {
    async pagina({ termo, filtros, pagina }) {
      const itens = [...gravados.values()].reverse()
        .filter((pedido) => (!filtros.status || pedido.status === filtros.status) && (!filtros.obraId || pedido.obra?.id === filtros.obraId))
        .filter((pedido) => (!filtros.fornecedorId || pedido.fornecedor.id === filtros.fornecedorId) && (!termo || pedido.numero.includes(termo)))
        .map(({ id, numero, status, fornecedor, obra, valorTotal, ficha: { destinacao, dataPedido, previsaoEntrega } }) => ({ id, numero, status, fornecedor: fornecedor.nome, destinacao, obra, dataPedido, previsaoEntrega, valorTotal }))
      return { itens, total: itens.length, pagina }
    },
    obter: async (id) => structuredClone(gravados.get(id) ?? null),
    async criar(ficha, envio) {
      const id = envios.get(envio) ?? gravar(ficha, null)
      envios.set(envio, id)
      return id
    },
    async atualizar(existente, ficha) { gravar(ficha, exigir(existente.id, existente.versao)) },
    async mudar({ id, versao }, status, motivo) {
      const pedido = exigir(id, versao)
      anotar(pedido, { tipo: 'status', de: pedido.status, para: status, motivo })
      Object.assign(pedido, { status, versao: versao + 1 })
    },
    async vincularNota(notaId, pedidoId) {
      if (pedidoId) {
        const pedido = gravados.get(pedidoId)!
        const [nota] = soltas.splice(soltas.findIndex(({ id }) => id === notaId), 1)
        pedido.notas.push(nota!)
        anotar(pedido, { tipo: 'nota_vinculada', nota: nota!.numero })
        return
      }
      const pedido = [...gravados.values()].find(({ notas: dele }) => dele.some(({ id }) => id === notaId))!
      const [nota] = pedido.notas.splice(pedido.notas.findIndex(({ id }) => id === notaId), 1)
      soltas.push(nota!)
      anotar(pedido, { tipo: 'nota_desvinculada', nota: nota!.numero })
    },
    notasParaVincular: async () => [...soltas],
    comprasDoMaterial: async (materialId) => [...gravados.values()].filter(({ status }) => status === 'aprovado' || status === 'encerrado').flatMap((pedido) =>
      pedido.ficha.itens.filter((item) => item.materialId === materialId).map(({ quantidade, unidade, valorUnitario }, indice) => ({
        id: `${pedido.id}-${indice}`, pedido: { id: pedido.id, numero: pedido.numero }, fornecedor: pedido.fornecedor.nome, data: pedido.ficha.dataPedido, quantidade, unidade, valorUnitario,
      }))),
  }
  const listar = async () => [...gravados.values()].map((pedido): PedidoCompra => ({
    id: pedido.id, empresaId: 'a', numero: pedido.numero, fornecedorId: pedido.fornecedor.id, obraId: pedido.obra?.id ?? null, categoria: pedido.ficha.categoria,
    data: pedido.ficha.dataPedido, valor: centavos(pedido.valorTotal), status: pedido.status,
  }))
  const leitura: RepositorioLeitura<PedidoCompra> = { listar, obterPorId: async (id) => (await listar()).find((pedido) => pedido.id === id) ?? null }
  return { pedidos, leitura }
}

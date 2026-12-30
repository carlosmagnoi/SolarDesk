import type {
  ApontamentoMaoDeObra,
  CategoriaCusto,
  Centavos,
  ChamadoPosObra,
  Despesa,
  ItemOrcamento,
  LancamentoCusto,
  MovimentoEstoque,
  OrigemLancamento,
  PedidoCompra,
} from '../types'
import { naoNegativo, negar, somar, somarPor, subtrair, valorDaQuantidade } from './dinheiro'

export const CATEGORIAS_CUSTO: readonly CategoriaCusto[] = [
  'materiais',
  'mao_de_obra',
  'servicos_terceiros',
  'logistica',
  'pos_obra',
]

export interface FontesDeCusto {
  movimentos: MovimentoEstoque[]
  apontamentos: ApontamentoMaoDeObra[]
  despesas: Despesa[]
  chamados: ChamadoPosObra[]
}

/** Monta o razão de custos das obras a partir dos documentos (RN-03, RN-05, RN-12, RN-13). */
export function consolidarCustos(fontes: FontesDeCusto): LancamentoCusto[] {
  const razao = new Map<string, LancamentoCusto>()

  const lancar = (
    tipo: OrigemLancamento,
    id: string,
    dados: Omit<LancamentoCusto, 'chave' | 'origem'>,
  ) => {
    const chave = `${tipo}:${id}`
    if (razao.has(chave)) throw new Error(`Lançamento de custo duplicado: ${chave}`)
    razao.set(chave, { chave, origem: { tipo, id }, ...dados })
  }

  for (const movimento of fontes.movimentos) {
    if (movimento.tipo === 'entrada') continue
    if (!movimento.obraId) throw new Error(`Movimento ${movimento.id} sem obra`)
    const valor = valorDaQuantidade(movimento.quantidade, movimento.custoUnitario)
    lancar('movimento_estoque', movimento.id, {
      obraId: movimento.obraId,
      categoria: 'materiais',
      data: movimento.data,
      valor: movimento.tipo === 'devolucao_obra' ? negar(valor) : valor,
      pedidoId: movimento.pedidoId,
    })
  }

  for (const apontamento of fontes.apontamentos) {
    lancar('apontamento', apontamento.id, {
      obraId: apontamento.obraId,
      categoria: 'mao_de_obra',
      data: apontamento.data,
      valor: valorDaQuantidade(apontamento.horas, apontamento.custoHora),
      pedidoId: null,
    })
  }

  for (const despesa of fontes.despesas) {
    if (!despesa.obraId) continue
    if (despesa.categoria !== 'servicos_terceiros' && despesa.categoria !== 'logistica') {
      throw new Error(`Despesa ${despesa.id} tem obra, mas categoria operacional`)
    }
    lancar('despesa', despesa.id, {
      obraId: despesa.obraId,
      categoria: despesa.categoria,
      data: despesa.data,
      valor: despesa.valor,
      pedidoId: despesa.pedidoId,
    })
  }

  for (const chamado of fontes.chamados) {
    for (const custo of chamado.custos) {
      lancar('custo_chamado', custo.id, {
        obraId: chamado.obraId,
        categoria: 'pos_obra',
        data: custo.data,
        valor: custo.valor,
        pedidoId: null,
      })
    }
  }

  return [...razao.values()]
}

export interface EstagiosDeCusto {
  previsto: Centavos
  realizado: Centavos
  comprometido: Centavos
  /** Pedido encerrado cujo custo ainda não foi lançado: a compra terminou, mas o valor não some da obra. */
  aguardandoCusto: Centavos
  /** Realizado + comprometido + aguardando custo. */
  assumido: Centavos
  /** Previsto − assumido. Negativo quando a obra passa do orçamento. */
  saldo: Centavos
}

export interface CustosDaObra extends EstagiosDeCusto {
  /** Falso sem orçamento por itens: não há com o que comparar (RN-29). */
  acimaDoOrcamento: boolean
  porCategoria: ({ categoria: CategoriaCusto } & EstagiosDeCusto)[]
}

/** Valor do pedido − realizado vinculado a ele. Nunca negativo. */
export const valorSemCusto = (pedido: Pick<PedidoCompra, 'id' | 'valor'>, lancamentos: readonly LancamentoCusto[]) =>
  naoNegativo(subtrair(pedido.valor, somarPor(lancamentos.filter((item) => item.pedidoId === pedido.id), (item) => item.valor)))

/** Previsto, comprometido, aguardando custo e realizado de uma obra (RN-02). */
export function calcularCustosDaObra(
  obraId: string,
  dados: { orcamento: ItemOrcamento[]; pedidos: PedidoCompra[]; lancamentos: LancamentoCusto[] },
): CustosDaObra {
  const lancamentos = dados.lancamentos.filter((item) => item.obraId === obraId)
  const orcamento = dados.orcamento.filter((item) => item.obraId === obraId)
  /** O que falta virar custo nos pedidos da situação. O que já virou está no realizado, e não conta de novo. */
  const semCusto = (status: PedidoCompra['status'], categoria: CategoriaCusto) => somarPor(
    dados.pedidos.filter((pedido) => pedido.obraId === obraId && pedido.status === status && pedido.categoria === categoria),
    (pedido) => valorSemCusto(pedido, lancamentos),
  )

  const porCategoria = CATEGORIAS_CUSTO.map((categoria) => {
    const previsto = somarPor(
      orcamento.filter((item) => item.categoria === categoria),
      (item) => item.valorPrevisto,
    )
    const realizado = somarPor(
      lancamentos.filter((item) => item.categoria === categoria),
      (item) => item.valor,
    )
    const comprometido = semCusto('aprovado', categoria)
    const aguardandoCusto = semCusto('encerrado', categoria)
    const assumido = somar([realizado, comprometido, aguardandoCusto])
    return { categoria, previsto, realizado, comprometido, aguardandoCusto, assumido, saldo: subtrair(previsto, assumido) }
  })

  const total = (campo: keyof EstagiosDeCusto) => somarPor(porCategoria, (linha) => linha[campo])
  const previsto = total('previsto')
  const assumido = total('assumido')
  return {
    previsto,
    realizado: total('realizado'),
    comprometido: total('comprometido'),
    aguardandoCusto: total('aguardandoCusto'),
    assumido,
    saldo: subtrair(previsto, assumido),
    acimaDoOrcamento: orcamento.length > 0 && assumido > previsto,
    porCategoria,
  }
}

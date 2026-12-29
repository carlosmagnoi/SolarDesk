import type { Centavos, Material, Milesimos, MovimentoEstoque } from '../types'
import { milesimos, somarPor, subtrair, valorDaQuantidade } from './dinheiro'

export interface PosicaoEstoque {
  comprado: Milesimos
  consumido: Milesimos
  saldo: Milesimos
  valorEmEstoque: Centavos
}

export const estoqueBaixo = (material: Material, posicao: PosicaoEstoque) => posicao.saldo < material.estoqueMinimo

/** Posição de um material. Compra e consumo são somados separadamente (RN-03). */
export function posicaoDoMaterial(
  materialId: string,
  movimentos: MovimentoEstoque[],
): PosicaoEstoque {
  const doMaterial = movimentos.filter((movimento) => movimento.materialId === materialId)
  const porTipo = (tipo: MovimentoEstoque['tipo']) =>
    doMaterial.filter((movimento) => movimento.tipo === tipo)
  const quantidade = (tipo: MovimentoEstoque['tipo']) =>
    porTipo(tipo).reduce((soma, movimento) => soma + movimento.quantidade, 0)
  const valor = (tipo: MovimentoEstoque['tipo']) =>
    somarPor(porTipo(tipo), (movimento) =>
      valorDaQuantidade(movimento.quantidade, movimento.custoUnitario),
    )

  const comprado = quantidade('entrada')
  const consumido = quantidade('saida_obra') - quantidade('devolucao_obra')
  return {
    comprado: milesimos(comprado),
    consumido: milesimos(consumido),
    saldo: milesimos(comprado - consumido),
    valorEmEstoque: subtrair(
      valor('entrada'),
      subtrair(valor('saida_obra'), valor('devolucao_obra')),
    ),
  }
}

export interface ConsumoDeMaterial {
  materialId: string
  quantidade: Milesimos
  valor: Centavos
}

/** O que a obra consumiu de cada material: saídas menos devoluções, pelo custo de cada movimento (RN-03). */
export function consumoDaObra(obraId: string, movimentos: MovimentoEstoque[]): ConsumoDeMaterial[] {
  const daObra = movimentos.filter((movimento) => movimento.obraId === obraId && movimento.tipo !== 'entrada')
  return [...new Set(daObra.map((movimento) => movimento.materialId))].map((materialId) => {
    const doMaterial = daObra.filter((movimento) => movimento.materialId === materialId)
    const saidas = doMaterial.filter((movimento) => movimento.tipo === 'saida_obra')
    const devolucoes = doMaterial.filter((movimento) => movimento.tipo === 'devolucao_obra')
    const quantidade = (itens: MovimentoEstoque[]) => itens.reduce((soma, item) => soma + item.quantidade, 0)
    const valor = (itens: MovimentoEstoque[]) => somarPor(itens, (item) => valorDaQuantidade(item.quantidade, item.custoUnitario))
    return { materialId, quantidade: milesimos(quantidade(saidas) - quantidade(devolucoes)), valor: subtrair(valor(saidas), valor(devolucoes)) }
  })
}

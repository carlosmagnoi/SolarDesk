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

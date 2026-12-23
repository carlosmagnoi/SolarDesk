import { consolidarCustos } from '@/domain/calculations/custos'
import type { Entidade } from '@/domain/types'
import type { Repositorios } from '@/repositories/contratos'

/** Carrega o razão de custos, única origem dos custos realizados. */
export async function carregarLancamentos(repositorios: Repositorios) {
  const [movimentos, apontamentos, despesas, chamados] = await Promise.all([
    repositorios.movimentos.listar(),
    repositorios.apontamentos.listar(),
    repositorios.despesas.listar(),
    repositorios.chamados.listar(),
  ])
  return consolidarCustos({ movimentos, apontamentos, despesas, chamados })
}

/** Índice por id que falha quando a referência não existe, em vez de esconder o problema. */
export function indexar<T extends Entidade>(itens: T[], entidade: string) {
  const mapa = new Map(itens.map((item) => [item.id, item]))
  return (id: string): T => {
    const item = mapa.get(id)
    if (!item) throw new Error(`${entidade} não encontrado: ${id}`)
    return item
  }
}

import { calcularCustosDaObra } from '@/domain/calculations/custos'
import { calcularResultadoDaObra } from '@/domain/calculations/resultado'
import type { Repositorios } from '@/repositories/contratos'
import { carregarLancamentos, indexar } from './base'

export function criarServicoObras(repositorios: Repositorios) {
  async function listar() {
    const [referencia, obras, clientes, contratos, notas, orcamento, pedidos, lancamentos] = await Promise.all([
      repositorios.dataReferencia(),
      repositorios.obras.listar(),
      repositorios.clientes.listar(),
      repositorios.contratos.listar(),
      repositorios.notas.listar(),
      repositorios.orcamento.listar(),
      repositorios.pedidos.listar(),
      carregarLancamentos(repositorios),
    ])
    const cliente = indexar(clientes, 'Cliente')
    const contrato = indexar(contratos, 'Contrato')
    return obras.map((obra) => ({
      obra,
      cliente: cliente(obra.clienteId),
      contrato: contrato(obra.contratoId),
      custos: calcularCustosDaObra(obra.id, { orcamento, pedidos, lancamentos }),
      resultado: calcularResultadoDaObra(obra.id, { notas, lancamentos }, referencia),
    }))
  }

  return {
    listar,
    async obter(id: string) {
      const [obras, chamados] = await Promise.all([listar(), repositorios.chamados.listar()])
      const encontrada = obras.find((item) => item.obra.id === id)
      return encontrada
        ? { ...encontrada, chamados: chamados.filter((chamado) => chamado.obraId === id) }
        : null
    },
  }
}

export type ObraDetalhada = Awaited<ReturnType<ReturnType<typeof criarServicoObras>['listar']>>[number]

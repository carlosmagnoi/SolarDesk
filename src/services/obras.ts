import { calcularCustosDaObra } from '@/domain/calculations/custos'
import { somarPor } from '@/domain/calculations/dinheiro'
import { calcularResultadoDaObra } from '@/domain/calculations/resultado'
import type { Centavos, ChamadoPosObra } from '@/domain/types'
import type { Repositorios } from '@/repositories/contratos'
import { carregarLancamentos, indexar } from './base'

export interface ChamadoDaObra {
  chamado: ChamadoPosObra
  custo: Centavos
}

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
        const contrato = indexar(contratos, 'Contrato')
    return obras.map((obra) => ({
      obra,
      // Nem todo perfil que vê obras pode ver clientes (RN-19): nesse caso o banco não os entrega.
      cliente: clientes.find((cliente) => cliente.id === obra.clienteId) ?? null,
      contrato: obra.contratoId === null ? null : contrato(obra.contratoId),
      custos: calcularCustosDaObra(obra.id, { orcamento, pedidos, lancamentos }),
      resultado: calcularResultadoDaObra(obra.id, { notas, lancamentos }, referencia),
    }))
  }

  return {
    listar,
    async obter(id: string) {
      const [obras, chamados, garantias] = await Promise.all([
        listar(),
        repositorios.chamados.listar(),
        repositorios.garantias.listar(),
      ])
      const encontrada = obras.find((item) => item.obra.id === id)
      return encontrada
        ? {
            ...encontrada,
            garantias: garantias.filter((garantia) => garantia.obraId === id),
            chamados: chamados
              .filter((chamado) => chamado.obraId === id)
              .map((chamado) => ({ chamado, custo: somarPor(chamado.custos, (custo) => custo.valor) })),
          }
        : null
    },
  }
}

export type ObraDetalhada = Awaited<ReturnType<ReturnType<typeof criarServicoObras>['listar']>>[number]

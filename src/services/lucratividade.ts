import { razao, somarPor } from '@/domain/calculations/dinheiro'
import type { Repositorios } from '@/repositories/contratos'
import { criarServicoObras } from './obras'

export function criarServicoLucratividade(repositorios: Repositorios) {
  const servicoObras = criarServicoObras(repositorios)
  return {
    /** Acumulado das obras até a data de referência, antes de despesas operacionais e tributos sobre o resultado. */
    async obter() {
      // Obra sem faturamento nem custo ainda não tem resultado a comparar.
      const obras = (await servicoObras.listar()).filter(
        ({ custos, resultado }) => resultado.faturado !== 0 || custos.realizado !== 0,
      )
      const consolidar = (itens: typeof obras) => {
        const receitaLiquida = somarPor(itens, (item) => item.resultado.receitaLiquida)
        const resultado = somarPor(itens, (item) => item.resultado.resultado)
        return { receitaLiquida, resultado, margem: razao(resultado, receitaLiquida) }
      }
      const clientes = [...new Map(obras.flatMap(({ cliente }) => (cliente ? [[cliente.id, cliente]] : []))).values()]
        .map((cliente) => {
          const doCliente = obras.filter((item) => item.cliente?.id === cliente.id)
          return { cliente, obras: doCliente.length, ...consolidar(doCliente) }
        })
        .sort((a, b) => b.resultado - a.resultado)
      const comPrejuizo = obras.filter((item) => item.resultado.resultado < 0)
      return {
        obras,
        clientes,
        total: consolidar(obras),
        comPrejuizo: comPrejuizo.length,
        prejuizo: consolidar(comPrejuizo).resultado,
      }
    },
  }
}

export type LucratividadeDoCliente = Awaited<
  ReturnType<ReturnType<typeof criarServicoLucratividade>['obter']>
>['clientes'][number]

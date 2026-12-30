import { calcularCustosDaObra } from '@/domain/calculations/custos'
import { milesimos, somarPor, valorDaQuantidade } from '@/domain/calculations/dinheiro'
import { consumoDaObra } from '@/domain/calculations/estoque'
import { acompanharOrcamento } from '@/domain/calculations/obras'
import { calcularResultadoDaObra } from '@/domain/calculations/resultado'
import type { Centavos, ChamadoPosObra, Equipe, Material, Milesimos } from '@/domain/types'
import type { Repositorios } from '@/repositories/contratos'
import { carregarLancamentos, indexar } from './base'

export interface ChamadoDaObra {
  chamado: ChamadoPosObra
  custo: Centavos
}

export interface EquipeDaObra {
  equipe: Equipe
  horas: Milesimos
  custo: Centavos
}

export interface MaterialDaObra {
  material: Material
  quantidade: Milesimos
  valor: Centavos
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
    /** As obras com a data que decide o que está atrasado. */
    async quadro() {
      const [referencia, obras] = await Promise.all([repositorios.dataReferencia(), listar()])
      return { referencia, obras }
    },
    async obter(id: string) {
      const [referencia, detalhes, historico, obras, chamados, garantias, apontamentos, equipes, movimentos, materiais] = await Promise.all([
        repositorios.dataReferencia(),
        repositorios.fichasDeObra.obter(id),
        repositorios.fichasDeObra.historico(id),
        listar(),
        repositorios.chamados.listar(),
        repositorios.garantias.listar(),
        repositorios.apontamentos.listar(),
        repositorios.equipes.listar(),
        repositorios.movimentos.listar(),
        repositorios.materiais.listar(),
      ])
      const encontrada = obras.find((item) => item.obra.id === id)
      const material = indexar(materiais, 'Material')
      // O orçamento por itens, quando existir, vale mais que a estimativa inicial (RN-29).
      const acompanhamento = encontrada && detalhes ? acompanharOrcamento(
        encontrada.contrato?.valor ?? detalhes.ficha.valorContrato,
        encontrada.custos.previsto > 0 ? encontrada.custos.previsto : detalhes.ficha.custoEstimado,
        encontrada.custos.realizado,
      ) : null
      const horasDaObra = apontamentos.filter((item) => item.obraId === id)
      return encontrada && detalhes && acompanhamento
        ? {
            ...encontrada,
            ...detalhes,
            referencia,
            historico,
            acompanhamento,
            /** Realizado e comprometido acima do orçamento ou, sem ele, da estimativa. */
            acimaDoOrcamento: acompanhamento.orcamento !== null && encontrada.custos.assumido > acompanhamento.orcamento,
            equipes: equipes.flatMap((equipe): EquipeDaObra[] => {
              const daEquipe = horasDaObra.filter((item) => item.equipeId === equipe.id)
              if (daEquipe.length === 0) return []
              return [{
                equipe,
                horas: milesimos(daEquipe.reduce((soma, item) => soma + item.horas, 0)),
                custo: somarPor(daEquipe, (item) => valorDaQuantidade(item.horas, item.custoHora)),
              }]
            }),
            materiais: consumoDaObra(id, movimentos)
              .map(({ materialId, ...consumo }): MaterialDaObra => ({ material: material(materialId), ...consumo }))
              .sort((a, b) => b.valor - a.valor),
            garantias: garantias.filter((garantia) => garantia.obraId === id),
            chamados: chamados
              .filter((chamado) => chamado.obraId === id)
              .map((chamado) => ({ chamado, custo: somarPor(chamado.custos, (custo) => custo.valor) })),
          }
        : null
    },
  }
}

export type QuadroDeObras = Awaited<ReturnType<ReturnType<typeof criarServicoObras>['quadro']>>
export type ObraDetalhada = Awaited<ReturnType<ReturnType<typeof criarServicoObras>['listar']>>[number]
export type DetalheDaObra = NonNullable<Awaited<ReturnType<ReturnType<typeof criarServicoObras>['obter']>>>

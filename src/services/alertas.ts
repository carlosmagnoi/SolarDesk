import { type Alerta, identificarAlertas, type TipoAlerta, TIPOS_DE_ALERTA } from '@/domain/calculations/alertas'
import { diasEntre } from '@/domain/calculations/datas'
import { posicaoDoMaterial } from '@/domain/calculations/estoque'
import { titulosDaObra } from '@/domain/calculations/financeiro'
import { notasDaObra } from '@/domain/calculations/resultado'
import type { ChamadoPosObra, Garantia, Milesimos, Obra, StatusValidacao, TituloFinanceiro } from '@/domain/types'
import type { Repositorios } from '@/repositories/contratos'
import { indexar } from './base'
import { criarServicoObras } from './obras'

export interface AlertaDetalhado extends Alerta {
  titulo: string
  obra: Obra | null
  /** Dias da referência até a data; negativo quando já passou. */
  dias: number | null
  estoque: { saldo: Milesimos; minimo: Milesimos; unidade: string } | null
  tituloFinanceiro: TituloFinanceiro['tipo'] | null
  validacao: StatusValidacao | null
  chamado: ChamadoPosObra['tipo'] | null
  garantia: Garantia['cobertura'] | null
}

export interface GrupoDeAlertas {
  tipo: TipoAlerta
  alertas: AlertaDetalhado[]
  criticos: number
}

export function criarServicoAlertas(repositorios: Repositorios) {
  const servicoObras = criarServicoObras(repositorios)
  return {
    /** Posição na data de referência. Com `obraId`, só o que pertence à obra (RN-17). */
    async listar(obraId: string | null = null): Promise<GrupoDeAlertas[]> {
      const [referencia, analises, todosTitulos, materiais, movimentos, todasNotas, fornecedores, garantias, chamados, despesas] =
        await Promise.all([
          repositorios.dataReferencia(),
          servicoObras.listar(),
          repositorios.titulos.listar(),
          repositorios.materiais.listar(),
          repositorios.movimentos.listar(),
          repositorios.notas.listar(),
          repositorios.fornecedores.listar(),
          repositorios.garantias.listar(),
          repositorios.chamados.listar(),
          repositorios.despesas.listar(),
        ])
      const daObra = <T extends { obraId: string }>(itens: T[]) =>
        obraId ? itens.filter((item) => item.obraId === obraId) : itens
      const notas = obraId ? notasDaObra(todasNotas, obraId) : todasNotas
      const titulos = obraId ? titulosDaObra(todosTitulos, obraId, { notas: todasNotas, despesas, chamados }) : todosTitulos

      const alertas = identificarAlertas(
        {
          obras: analises
            .filter(({ obra }) => !obraId || obra.id === obraId)
            .map(({ obra, custos, resultado }) => ({ id: obra.id, custos, resultado })),
          titulos,
          // Estoque é da empresa, não de uma obra.
          materiais: obraId ? [] : materiais,
          movimentos,
          notas,
          garantias: daObra(garantias),
          chamados: daObra(chamados),
        },
        referencia,
      )

      const obra = indexar(analises.map((analise) => analise.obra), 'Obra')
      const titulo = indexar(titulos, 'Título')
      const material = indexar(materiais, 'Material')
      const nota = indexar(notas, 'Nota')
      const fornecedor = indexar(fornecedores, 'Fornecedor')
      const garantia = indexar(garantias, 'Garantia')
      const chamado = indexar(chamados, 'Chamado')

      const detalhar = (alerta: Alerta): AlertaDetalhado => {
        const base = {
          ...alerta, obra: null, estoque: null, tituloFinanceiro: null, validacao: null, chamado: null, garantia: null,
          dias: alerta.data === null ? null : diasEntre(referencia, alerta.data),
        }
        switch (alerta.tipo) {
          case 'obra_acima_do_orcamento':
          case 'obra_com_prejuizo': {
            const registro = obra(alerta.registroId)
            return { ...base, titulo: registro.nome, obra: registro }
          }
          case 'conta_a_vencer':
          case 'imposto_pendente': {
            const registro = titulo(alerta.registroId)
            return { ...base, titulo: registro.descricao, tituloFinanceiro: registro.tipo }
          }
          case 'estoque_baixo': {
            const registro = material(alerta.registroId)
            const { saldo } = posicaoDoMaterial(registro.id, movimentos)
            return { ...base, titulo: registro.descricao, estoque: { saldo, minimo: registro.estoqueMinimo, unidade: registro.unidade } }
          }
          case 'nota_em_conferencia': {
            const registro = nota(alerta.registroId)
            const emitente = registro.fornecedorId ? ` — ${fornecedor(registro.fornecedorId).nome}` : ''
            return { ...base, titulo: `Nota ${registro.numero}${emitente}`, validacao: registro.statusValidacao }
          }
          case 'garantia_a_vencer': {
            const registro = garantia(alerta.registroId)
            return { ...base, titulo: obra(registro.obraId).nome, obra: obra(registro.obraId), garantia: registro.cobertura }
          }
          case 'manutencao_pendente': {
            const registro = chamado(alerta.registroId)
            return { ...base, titulo: registro.descricao, obra: obra(registro.obraId), chamado: registro.tipo }
          }
        }
      }

      return TIPOS_DE_ALERTA.map((tipo) => {
        const doTipo = alertas.filter((alerta) => alerta.tipo === tipo)
        return { tipo, alertas: doTipo.map(detalhar), criticos: doTipo.filter((alerta) => alerta.gravidade === 'critico').length }
      })
    },
  }
}

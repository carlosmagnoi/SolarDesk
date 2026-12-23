import type {
  Centavos, ChamadoPosObra, DataISO, Garantia, Material, MovimentoEstoque, NotaFiscal, TituloFinanceiro,
} from '../types'
import type { CustosDaObra } from './custos'
import { diasEntre } from './datas'
import { negar } from './dinheiro'
import { estoqueBaixo, posicaoDoMaterial } from './estoque'
import { saldoEmAberto, situacaoDoTitulo } from './financeiro'
import { notaValida } from './notas'
import type { ResultadoDaObra } from './resultado'

/** Antecedência dos alertas (RN-16). Serão configuráveis por empresa. */
export const ANTECEDENCIA = { contas: 15, garantias: 90 } as const

export const TIPOS_DE_ALERTA = [
  'obra_acima_do_orcamento',
  'obra_com_prejuizo',
  'conta_a_vencer',
  'imposto_pendente',
  'estoque_baixo',
  'nota_em_conferencia',
  'garantia_a_vencer',
  'manutencao_pendente',
] as const
export type TipoAlerta = (typeof TIPOS_DE_ALERTA)[number]

export interface Alerta {
  tipo: TipoAlerta
  /** Registro que originou o alerta: obra, título, material, nota, garantia ou chamado. */
  registroId: string
  gravidade: 'critico' | 'atencao'
  /** Excesso, prejuízo, saldo em aberto ou total da nota, conforme o tipo. */
  valor: Centavos | null
  /** Vencimento, emissão, fim da garantia ou abertura, conforme o tipo. */
  data: DataISO | null
}

export interface FontesDeAlerta {
  obras: { id: string; custos: CustosDaObra; resultado: ResultadoDaObra }[]
  titulos: TituloFinanceiro[]
  materiais: Material[]
  movimentos: MovimentoEstoque[]
  notas: NotaFiscal[]
  garantias: Garantia[]
  chamados: ChamadoPosObra[]
}

/** Situações que pedem ação na data de referência (RN-16). Críticos primeiro, depois por data. */
export function identificarAlertas(fontes: FontesDeAlerta, referencia: DataISO): Alerta[] {
  const alertas: Alerta[] = []

  for (const { id, custos, resultado } of fontes.obras) {
    if (custos.acimaDoOrcamento) {
      alertas.push({ tipo: 'obra_acima_do_orcamento', registroId: id, gravidade: 'critico', valor: negar(custos.saldo), data: null })
    }
    if (resultado.resultado < 0) {
      alertas.push({ tipo: 'obra_com_prejuizo', registroId: id, gravidade: 'critico', valor: resultado.resultado, data: null })
    }
  }

  for (const titulo of fontes.titulos) {
    const situacao = situacaoDoTitulo(titulo, referencia)
    if (situacao === 'quitado') continue
    // Tributo tem alerta próprio, para o mesmo título não aparecer em dois.
    const tributo = titulo.origem.tipo === 'tributo'
    if (!tributo && diasEntre(referencia, titulo.vencimento) > ANTECEDENCIA.contas) continue
    alertas.push({
      tipo: tributo ? 'imposto_pendente' : 'conta_a_vencer', registroId: titulo.id,
      gravidade: situacao === 'vencido' ? 'critico' : 'atencao',
      valor: saldoEmAberto(titulo, referencia), data: titulo.vencimento,
    })
  }

  for (const material of fontes.materiais) {
    const posicao = posicaoDoMaterial(material.id, fontes.movimentos)
    if (!estoqueBaixo(material, posicao)) continue
    alertas.push({
      tipo: 'estoque_baixo', registroId: material.id, gravidade: posicao.saldo <= 0 ? 'critico' : 'atencao', valor: null, data: null,
    })
  }

  for (const nota of fontes.notas) {
    if (!notaValida(nota) || nota.statusValidacao === 'validada') continue
    alertas.push({
      tipo: 'nota_em_conferencia', registroId: nota.id,
      gravidade: nota.statusValidacao === 'divergente' ? 'critico' : 'atencao', valor: nota.valorTotal, data: nota.emissao,
    })
  }

  for (const garantia of fontes.garantias) {
    const dias = diasEntre(referencia, garantia.fim)
    if (dias < 0 || dias > ANTECEDENCIA.garantias) continue
    alertas.push({ tipo: 'garantia_a_vencer', registroId: garantia.id, gravidade: 'atencao', valor: null, data: garantia.fim })
  }

  for (const chamado of fontes.chamados) {
    if (chamado.status === 'resolvido') continue
    alertas.push({ tipo: 'manutencao_pendente', registroId: chamado.id, gravidade: 'atencao', valor: null, data: chamado.abertura })
  }

  const ordem = (alerta: Alerta) => `${alerta.gravidade === 'critico' ? 0 : 1}${alerta.data ?? ''}`
  return alertas.sort((a, b) => ordem(a).localeCompare(ordem(b)) || Math.abs(b.valor ?? 0) - Math.abs(a.valor ?? 0))
}

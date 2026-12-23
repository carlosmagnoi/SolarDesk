import { describe, expect, it } from 'vitest'
import type { ApuracaoTributaria, Despesa, LancamentoCusto, NotaFiscal, TituloFinanceiro } from '../types'
import { centavos } from './dinheiro'
import { posicaoEmAberto, situacaoDoTitulo, totalBaixado } from './financeiro'
import { calcularResultado, calcularResultadoDaObra, impostosDevidos } from './resultado'

const janeiro = { inicio: '2026-01-01', fim: '2026-01-31' }
const nota = (id: string, dados: Partial<NotaFiscal> = {}): NotaFiscal => ({
  id, empresaId: 'e', tipo: 'saida', serie: '1', numero: id, emissao: '2026-01-15', fornecedorId: null, clienteId: 'c',
  situacao: 'autorizada', statusValidacao: 'validada', observacaoValidacao: null, itens: [],
  rateios: [{ obraId: 'o1', valor: centavos(100_000) }], valorTotal: centavos(100_000),
  tributosDestacados: centavos(8_000), tributosRecuperaveis: centavos(0), ...dados,
})
const custo = (chave: string, categoria: LancamentoCusto['categoria'], valor: number, data = '2026-01-20'): LancamentoCusto => ({
  chave, origem: { tipo: 'despesa', id: chave }, obraId: 'o1', categoria, data, valor: centavos(valor), pedidoId: null,
})
const despesa: Despesa = {
  id: 'd', empresaId: 'e', descricao: '', categoria: 'administrativa', data: '2026-01-31', valor: centavos(5_000), obraId: null, pedidoId: null,
}
const apuracao = (incidencia: ApuracaoTributaria['incidencia'], devido: number): ApuracaoTributaria => ({
  id: incidencia, empresaId: 'e', competencia: '2026-01', incidencia, descricao: '', debitos: centavos(devido), creditos: centavos(0), devido: centavos(devido),
})

describe('RN-09: resultado líquido gerencial', () => {
  const fontes = {
    notas: [nota('1'), nota('2', { situacao: 'cancelada' }), nota('3', { emissao: '2026-02-01' }), nota('4', { tipo: 'entrada' })],
    lancamentos: [
      custo('a', 'materiais', 40_000), custo('b', 'mao_de_obra', 10_000), custo('c', 'servicos_terceiros', 3_000),
      custo('d', 'logistica', 1_000), custo('e', 'pos_obra', 500), custo('f', 'materiais', 9_999, '2026-02-01'),
    ],
    despesas: [despesa, { ...despesa, id: 'd2', obraId: 'o1' }],
    apuracoes: [apuracao('receita', 6_000), apuracao('resultado', 2_000)],
  }

  it('segue a fórmula e respeita período, cancelamento (RN-14) e tipo da nota', () => {
    expect(calcularResultado(fontes, janeiro)).toEqual({
      faturamentoBruto: 100_000, tributosSobreReceita: 8_000, receitaLiquida: 92_000, materiais: 40_000,
      maoDeObra: 10_000, outrosDiretos: 4_000, custosDiretos: 54_000, posObra: 500, despesasOperacionais: 5_000,
      tributosSobreResultado: 2_000, custosTotais: 59_500, resultadoLiquido: 30_500, margemLiquida: 3315,
    })
  })

  it('RN-06: mantém o devido separado do destacado', () => {
    expect(impostosDevidos(fontes.apuracoes, janeiro)).toBe(8_000)
  })

  it('não inventa margem quando não há receita', () => {
    expect(calcularResultado({ ...fontes, notas: [] }, janeiro).margemLiquida).toBeNull()
  })
})

describe('resultado da obra', () => {
  it('RN-05: a garantia posterior reduz o lucro da obra', () => {
    const antes = calcularResultadoDaObra('o1', { notas: [nota('1')], lancamentos: [custo('a', 'materiais', 40_000)] }, '2026-12-31')
    const depois = calcularResultadoDaObra(
      'o1', { notas: [nota('1')], lancamentos: [custo('a', 'materiais', 40_000), custo('b', 'pos_obra', 3_000, '2026-09-01')] }, '2026-12-31',
    )
    expect(antes.resultado - depois.resultado).toBe(3_000)
  })

  it('RN-04: recebe só a sua parte da nota e dos tributos', () => {
    const rateada = nota('1', { rateios: [{ obraId: 'o1', valor: centavos(25_000) }, { obraId: 'o2', valor: centavos(75_000) }] })
    expect(calcularResultadoDaObra('o1', { notas: [rateada], lancamentos: [] }, '2026-12-31')).toMatchObject({
      faturado: 25_000, tributosSobreReceita: 2_000, resultado: 23_000,
    })
  })
})

describe('RN-08: títulos', () => {
  const titulo: TituloFinanceiro = {
    id: 't', empresaId: 'e', tipo: 'receber', descricao: '', origem: { tipo: 'nota_fiscal', id: '1' }, parcela: 1,
    valor: centavos(1_000), vencimento: '2026-01-31', baixas: [{ data: '2026-02-03', valor: centavos(400) }],
  }

  it('usa a data da baixa, e não a do vencimento', () => {
    expect(totalBaixado([titulo], 'receber', janeiro)).toBe(0)
    expect(totalBaixado([titulo], 'receber', { inicio: '2026-02-01', fim: '2026-02-28' })).toBe(400)
  })

  it('calcula saldo e atraso na data de referência', () => {
    expect(situacaoDoTitulo(titulo, '2026-01-31')).toBe('a_vencer')
    expect(posicaoEmAberto([titulo], 'receber', '2026-02-02')).toEqual({ total: 1_000, vencido: 1_000, quantidade: 1 })
    expect(posicaoEmAberto([titulo], 'receber', '2026-02-03')).toEqual({ total: 600, vencido: 600, quantidade: 1 })
  })
})

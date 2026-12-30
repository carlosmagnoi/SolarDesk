import { describe, expect, it } from 'vitest'
import type { Material, MovimentoEstoque, NotaFiscal, TituloFinanceiro } from '../types'
import { type FontesDeAlerta, identificarAlertas } from './alertas'
import { calcularCustosDaObra } from './custos'
import { centavos, milesimos } from './dinheiro'
import { saldoEmAberto, titulosDaObra } from './financeiro'
import { calcularResultadoDaObra } from './resultado'

const HOJE = '2026-01-31'
const vazio: FontesDeAlerta = { obras: [], titulos: [], materiais: [], movimentos: [], notas: [], garantias: [], chamados: [] }
const alertas = (fontes: Partial<FontesDeAlerta>) =>
  identificarAlertas({ ...vazio, ...fontes }, HOJE).map(({ tipo, registroId, gravidade }) => [tipo, registroId, gravidade])

const titulo = (id: string, vencimento: string, dados: Partial<TituloFinanceiro> = {}): TituloFinanceiro => ({
  id, empresaId: 'e', tipo: 'pagar', descricao: '', origem: { tipo: 'despesa', id }, parcela: 1, valor: centavos(100), vencimento, baixas: [], ...dados,
})
const nota = (id: string, dados: Partial<NotaFiscal> = {}): NotaFiscal => ({
  id, empresaId: 'e', tipo: 'entrada', serie: '1', numero: id, emissao: HOJE, fornecedorId: 'f', clienteId: null, situacao: 'autorizada',
  statusValidacao: 'validada', observacaoValidacao: null, itens: [], rateios: [], valorTotal: centavos(100),
  tributosDestacados: centavos(0), tributosRecuperaveis: centavos(0), ...dados,
})

describe('RN-16: central de alertas', () => {
  it('não inventa alerta sem registro', () => {
    expect(alertas({})).toEqual([])
  })

  it('avisa de contas até 15 dias antes; vencida é crítica e quitada não aparece', () => {
    const quitada = titulo('quitada', '2026-01-10', { baixas: [{ data: '2026-01-10', valor: centavos(100) }] })
    expect(alertas({ titulos: [titulo('no-limite', '2026-02-15'), titulo('longe', '2026-02-16'), titulo('vencida', '2026-01-30'), quitada] })).toEqual([
      ['conta_a_vencer', 'vencida', 'critico'],
      ['conta_a_vencer', 'no-limite', 'atencao'],
    ])
  })

  it('tributo em aberto aparece uma única vez, como imposto pendente e em qualquer prazo', () => {
    const tributo = titulo('guia', '2026-06-20', { origem: { tipo: 'tributo', id: 'apu' } })
    expect(alertas({ titulos: [tributo] })).toEqual([['imposto_pendente', 'guia', 'atencao']])
  })

  it('compara o saldo com o mínimo do material', () => {
    const material = (id: string, minimo: number): Material => ({
      id, empresaId: 'e', codigo: id, descricao: id, unidade: 'un', classificacao: 'cabos', estoqueMinimo: milesimos(minimo),
    })
    const entrada = (materialId: string): MovimentoEstoque => ({
      id: materialId, empresaId: 'e', materialId, tipo: 'entrada', data: HOJE, quantidade: milesimos(5_000), custoUnitario: centavos(1),
      obraId: null, pedidoId: null, notaFiscalId: null,
    })
    expect(alertas({ materiais: [material('igual', 5_000), material('baixo', 5_001), material('zerado', 1)], movimentos: [entrada('igual'), entrada('baixo')] })).toEqual([
      ['estoque_baixo', 'zerado', 'critico'],
      ['estoque_baixo', 'baixo', 'atencao'],
    ])
  })

  it('separa nota a conferir de nota validada ou cancelada', () => {
    const notas = [nota('ok'), nota('pendente', { statusValidacao: 'pendente' }), nota('divergente', { statusValidacao: 'divergente' }), nota('cancelada', { statusValidacao: 'pendente', situacao: 'cancelada' })]
    expect(alertas({ notas })).toEqual([
      ['nota_em_conferencia', 'divergente', 'critico'],
      ['nota_em_conferencia', 'pendente', 'atencao'],
    ])
  })

  it('garantia encerrada ou distante não alerta', () => {
    const garantia = (id: string, fim: string) => ({ id, empresaId: 'e', obraId: 'o', cobertura: 'instalacao' as const, inicio: '2025-01-01', fim })
    expect(alertas({ garantias: [garantia('fim', '2026-01-30'), garantia('perto', '2026-05-01'), garantia('longe', '2026-05-02')] })).toEqual([
      ['garantia_a_vencer', 'perto', 'atencao'],
    ])
  })

  it('obra acima do orçamento e com prejuízo gera dois alertas', () => {
    const lancamentos = [{ chave: 'a', origem: { tipo: 'despesa' as const, id: 'a' }, obraId: 'o', categoria: 'logistica' as const, data: HOJE, valor: centavos(10), pedidoId: null }]
    const obra = {
      id: 'o',
      custos: calcularCustosDaObra('o', { orcamento: [{ id: 'i', empresaId: 'e', obraId: 'o', categoria: 'logistica', valorPrevisto: centavos(0) }], pedidos: [], lancamentos }),
      resultado: calcularResultadoDaObra('o', { notas: [], lancamentos }, HOJE),
    }
    expect(identificarAlertas({ ...vazio, obras: [obra] }, HOJE).map((alerta) => alerta.valor)).toEqual([10, -10])
  })
})

describe('RN-17: títulos por obra', () => {
  const rateada = nota('n', { rateios: [{ obraId: 'a', valor: centavos(1) }, { obraId: 'b', valor: centavos(1) }, { obraId: null, valor: centavos(1) }] })
  const origens = { notas: [rateada], despesas: [], chamados: [] }
  const daNota = titulo('t', HOJE, {
    origem: { tipo: 'nota_fiscal', id: 'n' }, valor: centavos(100),
    baixas: [{ data: HOJE, valor: centavos(33) }, { data: HOJE, valor: centavos(67) }],
  })

  it('segue o rateio da nota sem perder centavos, e título quitado continua quitado', () => {
    const partes = ['a', 'b'].map((obra) => titulosDaObra([daNota], obra, origens)[0]!)
    expect(partes.map((parte) => parte.valor)).toEqual([34, 33])
    for (const parte of partes) expect(saldoEmAberto(parte, HOJE)).toBe(0)
  })

  it('deixa de fora folha, tributo e despesa sem obra', () => {
    const daEmpresa = (['folha', 'tributo', 'despesa'] as const).map((tipo) => titulo(tipo, HOJE, { origem: { tipo, id: 'n' } }))
    expect(titulosDaObra(daEmpresa, 'a', origens)).toEqual([])
  })
})

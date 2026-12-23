import { beforeAll, describe, expect, it } from 'vitest'
import { gerarDadosDemonstrativos } from '@/data/demo'
import { somarPor } from '@/domain/calculations/dinheiro'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { criarServicos } from '.'
import type { Painel } from './painel'

const dados = gerarDadosDemonstrativos()
const servicos = criarServicos(criarRepositoriosDemo())
let painel: Painel

beforeAll(async () => {
  painel = await servicos.painel.obter(12)
})

describe('conciliação do painel com os documentos', () => {
  it('o faturamento é a soma das notas de saída válidas', () => {
    const notas = dados.notas.filter((nota) => nota.tipo === 'saida' && nota.situacao === 'autorizada')
    expect(painel.resultado.faturamentoBruto).toBe(somarPor(notas, (nota) => nota.valorTotal))
  })

  it('os meses somam exatamente o período', () => {
    for (const campo of ['faturamentoBruto', 'receitaLiquida', 'custosTotais', 'tributosSobreResultado', 'resultadoLiquido'] as const) {
      expect(somarPor(painel.serieMensal, (mes) => mes.resultado[campo])).toBe(painel.resultado[campo])
    }
  })

  it('o resultado das obras concilia com o da empresa', () => {
    const { resultado } = painel
    const dasObras = somarPor(painel.obras, (item) => item.resultado.resultado)
    expect(dasObras - resultado.despesasOperacionais - resultado.tributosSobreResultado).toBe(resultado.resultadoLiquido)
  })

  it('faturamento = recebido + em aberto', () => {
    expect(painel.recebimentos + painel.contasAReceber.total).toBe(painel.resultado.faturamentoBruto)
  })

  it('RN-06: devido, pago e em aberto se explicam', () => {
    const tributos = dados.titulos.filter((titulo) => titulo.origem.tipo === 'tributo')
    const aberto = somarPor(tributos, (titulo) => titulo.valor) - painel.impostosPagos
    expect(painel.impostosDevidos - painel.impostosPagos).toBe(aberto)
    expect(aberto).toBeGreaterThan(0)
  })

  it('o período muda os indicadores e as obras consideradas', async () => {
    const trimestre = await servicos.painel.obter(3)
    expect(trimestre.serieMensal).toHaveLength(3)
    expect(trimestre.resultado.faturamentoBruto).toBeLessThan(painel.resultado.faturamentoBruto)
    expect(trimestre.obras.length).toBeLessThan(painel.obras.length)
  })
})

describe('consultas dos módulos', () => {
  it('concordam com o painel', async () => {
    const [financeiro, tributario, maoDeObra, posObra, estoque] = await Promise.all([
      servicos.consultas.financeiro(), servicos.consultas.tributario(), servicos.consultas.maoDeObra(),
      servicos.consultas.posObra(), servicos.consultas.estoque(),
    ])
    expect(financeiro.receber).toEqual(painel.contasAReceber)
    expect(tributario.devido).toBe(painel.impostosDevidos)
    expect(tributario.pago).toBe(painel.impostosPagos)
    expect(maoDeObra.custo).toBe(painel.resultado.maoDeObra)
    expect(posObra.custo).toBe(painel.resultado.posObra)
    expect(estoque.consumido).toBe(painel.resultado.materiais)
    expect(estoque.comprado - estoque.consumido).toBe(estoque.emEstoque)
  })

  it('devolve nulo para obra inexistente', async () => {
    expect(await servicos.obras.obter('nao-existe')).toBeNull()
  })
})

import { beforeAll, describe, expect, it } from 'vitest'
import { gerarDadosDemonstrativos } from '@/data/demo'
import { somarPor, valorDaQuantidade } from '@/domain/calculations/dinheiro'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { fonteApiFalsa } from '@/test/fonteApi'
import { fonteRemotaFalsa } from '@/test/fonteRemota'
import { criarServicos } from '.'
import type { Painel } from './painel'

const dados = gerarDadosDemonstrativos()
const servicos = criarServicos(criarRepositoriosDemo(), { fonteRemota: fonteRemotaFalsa(), fonteApi: fonteApiFalsa() }, null)
let painel: Painel

beforeAll(async () => {
  painel = await servicos.painel.obter({ periodo: '12m' })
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
    const aberto = somarPor(tributos, (titulo) => titulo.valor) - painel.impostosPagos!
    expect(painel.impostosDevidos! - painel.impostosPagos!).toBe(aberto)
    expect(aberto).toBeGreaterThan(0)
  })

  it('o período muda os indicadores e as obras consideradas', async () => {
    const trimestre = await servicos.painel.obter({ periodo: '3m' })
    expect(trimestre.serieMensal).toHaveLength(3)
    expect(trimestre.resultado.faturamentoBruto).toBeLessThan(painel.resultado.faturamentoBruto)
    expect(trimestre.obras.length).toBeLessThan(painel.obras.length)
  })
})

describe('séries mensais', () => {
  it('somam o período também em caixa, impostos, mão de obra e pós-obra', () => {
    for (const campo of ['recebimentos', 'pagamentos', 'impostosDevidos', 'impostosPagos'] as const) {
      expect(somarPor(painel.serieMensal, (mes) => mes[campo]!)).toBe(painel[campo])
    }
    const tipos = painel.serieMensal.flatMap((mes) => Object.values(mes.posObraPorTipo))
    expect(somarPor(tipos, (valor) => valor)).toBe(painel.resultado.posObra)
    expect(painel.serieMensal.reduce((soma, mes) => soma + mes.horas, 0)).toBe(dados.apontamentos.reduce((soma, item) => soma + item.horas, 0))
  })

  it('a margem acumulada termina na margem do período', () => {
    expect(painel.serieMensal.at(-1)!.margemAcumulada).toBe(painel.resultado.margemLiquida)
  })
})

describe('RN-13: compra, estoque, consumo e financeiro não se somam', () => {
  it('o custo de material é só o consumo, e a compra só aparece no estoque e no contas a pagar', () => {
    const consumo = dados.movimentos.filter((movimento) => movimento.tipo === 'saida_obra')
    expect(painel.resultado.materiais).toBe(somarPor(consumo, (item) => valorDaQuantidade(item.quantidade, item.custoUnitario)))
    const compras = dados.notas.filter((nota) => nota.tipo === 'entrada' && nota.statusValidacao === 'validada')
    const titulos = dados.titulos.filter((titulo) => titulo.tipo === 'pagar' && titulo.origem.tipo === 'nota_fiscal')
    expect(somarPor(titulos, (titulo) => titulo.valor)).toBe(somarPor(compras, (nota) => nota.valorTotal))
    expect(painel.resultado.materiais).toBeLessThan(somarPor(compras, (nota) => nota.valorTotal))
  })
})

describe('RN-17: filtros', () => {
  it('a soma das obras fecha com a empresa, em cada período', async () => {
    for (const periodo of ['12m', '3m', '2026-05']) {
      const empresa = await servicos.painel.obter({ periodo })
      const obras = await Promise.all(dados.obras.map((obra) => servicos.painel.obter({ periodo, obraId: obra.id })))
      for (const campo of ['faturamentoBruto', 'tributosSobreReceita', 'custosDiretos', 'posObra'] as const) {
        expect(somarPor(obras, (item) => item.resultado[campo]), `${campo} em ${periodo}`).toBe(empresa.resultado[campo])
      }
      expect(somarPor(obras, (item) => item.recebimentos)).toBe(empresa.recebimentos)
      expect(somarPor(obras, (item) => item.contasAReceber.total)).toBe(empresa.contasAReceber.total)
    }
  })

  it('a obra não recebe valores que são da empresa', async () => {
    const obra = await servicos.painel.obter({ obraId: 'obra-07' })
    expect(obra.filtro.obra?.obra.id).toBe('obra-07')
    expect(obra.resultado.despesasOperacionais).toBe(0)
    expect(obra.resultado.tributosSobreResultado).toBe(0)
    expect(obra.impostosDevidos).toBeNull()
    expect(obra.impostosPagos).toBeNull()
    expect(obra.resultado.resultadoLiquido).toBe(obra.filtro.obra?.resultado.resultado)
  })

  it('aceita um único mês e ignora valores desconhecidos', async () => {
    const maio = await servicos.painel.obter({ periodo: '2026-05' })
    expect(maio.periodo).toEqual({ inicio: '2026-05-01', fim: '2026-05-31' })
    expect(maio.resultado).toEqual(painel.serieMensal.find((mes) => mes.competencia === '2026-05')!.resultado)
    const invalido = await servicos.painel.obter({ periodo: 'abc', obraId: 'nao-existe' })
    expect(invalido.filtro).toEqual({ periodo: '12m', obra: null })
    expect(invalido.resultado).toEqual(painel.resultado)
  })
})

describe('central de alertas e lucratividade', () => {
  it('RN-16: a demonstração tem os oito tipos e concorda com o painel', async () => {
    const grupos = await servicos.alertas.listar()
    expect(grupos).toHaveLength(8)
    for (const grupo of grupos) expect(grupo.alertas.length, grupo.tipo).toBeGreaterThan(0)
    const quantidade = (tipo: string) => grupos.find((grupo) => grupo.tipo === tipo)!.alertas.length
    expect(quantidade('obra_acima_do_orcamento')).toBe(painel.obrasAcimaDoOrcamento)
    expect(quantidade('estoque_baixo')).toBe((await servicos.consultas.estoque()).abaixoDoMinimo)
    expect(quantidade('obra_com_prejuizo')).toBe((await servicos.lucratividade.obter()).comPrejuizo)
  })

  it('RN-17: com obra, mostra só o que pertence a ela', async () => {
    const grupos = await servicos.alertas.listar('obra-07')
    const alertas = grupos.flatMap((grupo) => grupo.alertas)
    expect(alertas.map((alerta) => alerta.tipo)).toEqual(['obra_acima_do_orcamento', 'obra_com_prejuizo'])
    expect(alertas.every((alerta) => alerta.obra?.id === 'obra-07')).toBe(true)
  })

  it('a lucratividade por cliente soma a das obras e a do painel', async () => {
    const { clientes, total } = await servicos.lucratividade.obter()
    expect(somarPor(clientes, (linha) => linha.resultado)).toBe(total.resultado)
    expect(total.resultado).toBe(somarPor(painel.obras, (item) => item.resultado.resultado))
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

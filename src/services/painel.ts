import { calcularCustosDaObra, type CustosDaObra } from '@/domain/calculations/custos'
import {
  competenciaDe, competenciasDoPeriodo, noPeriodo, periodoDaCompetencia, ultimosMeses,
} from '@/domain/calculations/datas'
import { milesimos, razao, somarPor } from '@/domain/calculations/dinheiro'
import { posicaoEmAberto, type PosicaoEmAberto, titulosDaObra, totalBaixado } from '@/domain/calculations/financeiro'
import { notaValida } from '@/domain/calculations/notas'
import {
  calcularResultado, calcularResultadoDaObra, fontesDaObra, impostosDevidos, type ResultadoDaObra, type ResultadoGerencial,
} from '@/domain/calculations/resultado'
import type { Centavos, ChamadoPosObra, Competencia, DataISO, Milesimos, Obra, Periodo, PontosBase } from '@/domain/types'
import type { Repositorios } from '@/repositories/contratos'
import { carregarLancamentos } from './base'

export interface ObraNoPainel {
  obra: Obra
  /** Acumulado da obra, não só do período. */
  custos: CustosDaObra
  resultado: ResultadoDaObra
}

export interface FatiaDeCusto {
  rotulo: string
  valor: Centavos
  participacao: PontosBase | null
}

export interface MesDoPainel {
  competencia: Competencia
  resultado: ResultadoGerencial
  /** Do início do período até o fim deste mês. */
  margemAcumulada: PontosBase | null
  horas: Milesimos
  posObraPorTipo: Record<ChamadoPosObra['tipo'], Centavos>
  recebimentos: Centavos
  pagamentos: Centavos
  /** Da empresa; nulo quando há filtro por obra (RN-17). */
  impostosDevidos: Centavos | null
  impostosPagos: Centavos | null
}

export const PERIODO_PADRAO = '12m'
export const PERIODOS_ACUMULADOS = [3, 6, 12] as const

export interface FiltroPainel {
  /** `3m`, `6m`, `12m` ou uma competência (`2026-10`). Valor desconhecido equivale ao padrão. */
  periodo?: string | null
  /** Identificador desconhecido equivale a todas as obras. */
  obraId?: string | null
}

export interface Painel {
  referencia: DataISO
  /** Nenhuma nota, custo, despesa, título ou apuração: empresa que ainda não começou a lançar. */
  semRegistros: boolean
  /** Filtro efetivamente aplicado. */
  filtro: { periodo: string; obra: ObraNoPainel | null }
  opcoes: { competencias: Competencia[]; obras: Obra[] }
  periodo: Periodo
  resultado: ResultadoGerencial
  custosDiretosSobreReceita: PontosBase | null
  /** Realizado e comprometido sobre o previsto, na obra escolhida. */
  orcamentoAssumido: PontosBase | null
  /** Da empresa; nulos quando há filtro por obra (RN-17). */
  impostosDevidos: Centavos | null
  impostosPagos: Centavos | null
  recebimentos: Centavos
  pagamentos: Centavos
  contasAReceber: PosicaoEmAberto
  contasAPagar: PosicaoEmAberto
  obrasEmAndamento: number
  obrasConcluidas: number
  obrasAcimaDoOrcamento: number
  serieMensal: MesDoPainel[]
  /** Do maior para o menor. */
  distribuicaoDeCustos: FatiaDeCusto[]
  /** Obras com faturamento ou custo no período. O filtro por obra não reduz esta lista, para permitir a comparação. */
  obras: ObraNoPainel[]
}

function distribuirCustos(resultado: ResultadoGerencial): FatiaDeCusto[] {
  const grupos: [string, Centavos][] = [
    ['Materiais', resultado.materiais],
    ['Mão de obra', resultado.maoDeObra],
    ['Serviços e logística', resultado.outrosDiretos],
    ['Pós-obra', resultado.posObra],
    ['Despesas operacionais', resultado.despesasOperacionais],
  ]
  return grupos
    .filter(([, valor]) => valor !== 0)
    .map(([rotulo, valor]) => ({ rotulo, valor, participacao: razao(valor, resultado.custosTotais) }))
    .sort((a, b) => b.valor - a.valor)
}

function resolverPeriodo(valor: string | null | undefined, referencia: DataISO, competencias: Competencia[]) {
  if (valor && competencias.includes(valor)) {
    const { inicio, fim } = periodoDaCompetencia(valor)
    return { chave: valor, periodo: { inicio, fim: fim < referencia ? fim : referencia } }
  }
  const meses = PERIODOS_ACUMULADOS.find((quantidade) => `${quantidade}m` === valor) ?? 12
  return { chave: `${meses}m`, periodo: ultimosMeses(referencia, meses) }
}

export function criarServicoPainel(repositorios: Repositorios) {
  return {
    async obter(filtro: FiltroPainel = {}): Promise<Painel> {
      const [
        referencia, obras, notas, despesas, apuracoes, todosTitulos, orcamento, pedidos, apontamentos, chamados, lancamentos,
      ] = await Promise.all([
        repositorios.dataReferencia(),
        repositorios.obras.listar(),
        repositorios.notas.listar(),
        repositorios.despesas.listar(),
        repositorios.apuracoes.listar(),
        repositorios.titulos.listar(),
        repositorios.orcamento.listar(),
        repositorios.pedidos.listar(),
        repositorios.apontamentos.listar(),
        repositorios.chamados.listar(),
        carregarLancamentos(repositorios),
      ])
      const daEmpresa = { notas, lancamentos, despesas, apuracoes }

      const competencias = [...new Set(apuracoes.map((apuracao) => apuracao.competencia))].sort().reverse()
      const { chave, periodo } = resolverPeriodo(filtro.periodo, referencia, competencias)

      const analisar = (obra: Obra): ObraNoPainel => ({
        obra,
        custos: calcularCustosDaObra(obra.id, { orcamento, pedidos, lancamentos }),
        resultado: calcularResultadoDaObra(obra.id, daEmpresa, referencia),
      })
      const escolhida = obras.find((obra) => obra.id === filtro.obraId) ?? null
      const obraId = escolhida?.id ?? null

      const comMovimento = new Set([
        ...lancamentos.filter((item) => noPeriodo(item.data, periodo)).map((item) => item.obraId),
        ...notas
          .filter((nota) => nota.tipo === 'saida' && notaValida(nota) && noPeriodo(nota.emissao, periodo))
          .flatMap((nota) => nota.rateios.map((rateio) => rateio.obraId)),
      ])
      const obrasDoPeriodo = obras.filter((obra) => comMovimento.has(obra.id)).map(analisar)

      const fontes = obraId ? fontesDaObra(daEmpresa, obraId) : daEmpresa
      const titulos = obraId ? titulosDaObra(todosTitulos, obraId, { notas, despesas, chamados }) : todosTitulos
      const horasDaObra = apontamentos.filter((item) => !obraId || item.obraId === obraId)
      const custosDeChamados = chamados
        .filter((chamado) => !obraId || chamado.obraId === obraId)
        .flatMap((chamado) => chamado.custos.map((custo) => ({ ...custo, tipo: chamado.tipo })))

      const caixaETributos = (intervalo: Periodo) => ({
        recebimentos: totalBaixado(titulos, 'receber', intervalo),
        pagamentos: totalBaixado(titulos, 'pagar', intervalo),
        impostosDevidos: obraId ? null : impostosDevidos(apuracoes, intervalo),
        impostosPagos: obraId ? null : totalBaixado(titulos, 'pagar', intervalo, 'tributo'),
      })
      const mensal = (competencia: Competencia): MesDoPainel => {
        const mes = periodoDaCompetencia(competencia)
        const posObra = (tipo: ChamadoPosObra['tipo']) =>
          somarPor(custosDeChamados.filter((custo) => custo.tipo === tipo && noPeriodo(custo.data, mes)), (custo) => custo.valor)
        return {
          competencia,
          resultado: calcularResultado(fontes, mes),
          margemAcumulada: calcularResultado(fontes, { inicio: periodo.inicio, fim: mes.fim }).margemLiquida,
          horas: milesimos(
            horasDaObra.filter((item) => competenciaDe(item.data) === competencia).reduce((soma, item) => soma + item.horas, 0),
          ),
          posObraPorTipo: { garantia: posObra('garantia'), retrabalho: posObra('retrabalho'), manutencao: posObra('manutencao') },
          ...caixaETributos(mes),
        }
      }

      const resultado = calcularResultado(fontes, periodo)
      const obraEscolhida = escolhida && analisar(escolhida)
      return {
        referencia,
        semRegistros: [notas, lancamentos, despesas, todosTitulos, apuracoes].every((lista) => lista.length === 0),
        filtro: { periodo: chave, obra: obraEscolhida },
        opcoes: { competencias, obras },
        periodo,
        resultado,
        custosDiretosSobreReceita: razao(resultado.custosDiretos, resultado.receitaLiquida),
        orcamentoAssumido: obraEscolhida && razao(obraEscolhida.custos.assumido, obraEscolhida.custos.previsto),
        ...caixaETributos(periodo),
        distribuicaoDeCustos: distribuirCustos(resultado),
        contasAReceber: posicaoEmAberto(titulos, 'receber', referencia),
        contasAPagar: posicaoEmAberto(titulos, 'pagar', referencia),
        obrasEmAndamento: obras.filter((obra) => obra.status === 'em_andamento').length,
        obrasConcluidas: obras.filter((obra) => obra.dataConclusao && noPeriodo(obra.dataConclusao, periodo)).length,
        obrasAcimaDoOrcamento: obrasDoPeriodo.filter((item) => item.custos.acimaDoOrcamento).length,
        serieMensal: competenciasDoPeriodo(periodo).map(mensal),
        obras: obrasDoPeriodo,
      }
    },
  }
}

import { calcularCustosDaObra, type CustosDaObra } from '@/domain/calculations/custos'
import { competenciasDoPeriodo, noPeriodo, periodoDaCompetencia, ultimosMeses } from '@/domain/calculations/datas'
import { posicaoEmAberto, type PosicaoEmAberto, totalBaixado } from '@/domain/calculations/financeiro'
import { razao } from '@/domain/calculations/dinheiro'
import { notaValida } from '@/domain/calculations/notas'
import {
  calcularResultado, calcularResultadoDaObra, impostosDevidos, type ResultadoDaObra, type ResultadoGerencial,
} from '@/domain/calculations/resultado'
import type { Centavos, Competencia, Obra, Periodo, PontosBase } from '@/domain/types'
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

export interface Painel {
  periodo: Periodo
  resultado: ResultadoGerencial
  impostosDevidos: Centavos
  impostosPagos: Centavos
  recebimentos: Centavos
  pagamentos: Centavos
  contasAReceber: PosicaoEmAberto
  contasAPagar: PosicaoEmAberto
  obrasEmAndamento: number
  obrasConcluidas: number
  obrasAcimaDoOrcamento: number
  serieMensal: { competencia: Competencia; resultado: ResultadoGerencial }[]
  /** Do maior para o menor. */
  distribuicaoDeCustos: FatiaDeCusto[]
  /** Obras com faturamento ou custo no período. */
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
    .map(([rotulo, valor]) => ({ rotulo, valor, participacao: razao(valor, resultado.custosTotais) }))
    .sort((a, b) => b.valor - a.valor)
}

export function criarServicoPainel(repositorios: Repositorios) {
  return {
    async obter(meses: number): Promise<Painel> {
      const [referencia, obras, notas, despesas, apuracoes, titulos, orcamento, pedidos, lancamentos] =
        await Promise.all([
          repositorios.dataReferencia(),
          repositorios.obras.listar(),
          repositorios.notas.listar(),
          repositorios.despesas.listar(),
          repositorios.apuracoes.listar(),
          repositorios.titulos.listar(),
          repositorios.orcamento.listar(),
          repositorios.pedidos.listar(),
          carregarLancamentos(repositorios),
        ])
      const periodo = ultimosMeses(referencia, meses)
      const fontes = { notas, lancamentos, despesas, apuracoes }

      const comMovimento = new Set([
        ...lancamentos.filter((item) => noPeriodo(item.data, periodo)).map((item) => item.obraId),
        ...notas
          .filter((nota) => nota.tipo === 'saida' && notaValida(nota) && noPeriodo(nota.emissao, periodo))
          .flatMap((nota) => nota.rateios.map((rateio) => rateio.obraId)),
      ])
      const obrasDoPeriodo = obras
        .filter((obra) => comMovimento.has(obra.id))
        .map((obra) => ({
          obra,
          custos: calcularCustosDaObra(obra.id, { orcamento, pedidos, lancamentos }),
          resultado: calcularResultadoDaObra(obra.id, fontes, referencia),
        }))

      const resultado = calcularResultado(fontes, periodo)

      return {
        periodo,
        resultado,
        distribuicaoDeCustos: distribuirCustos(resultado),
        impostosDevidos: impostosDevidos(apuracoes, periodo),
        impostosPagos: totalBaixado(titulos, 'pagar', periodo, 'tributo'),
        recebimentos: totalBaixado(titulos, 'receber', periodo),
        pagamentos: totalBaixado(titulos, 'pagar', periodo),
        contasAReceber: posicaoEmAberto(titulos, 'receber', referencia),
        contasAPagar: posicaoEmAberto(titulos, 'pagar', referencia),
        obrasEmAndamento: obras.filter((obra) => obra.status === 'em_andamento').length,
        obrasConcluidas: obras.filter((obra) => obra.dataConclusao && noPeriodo(obra.dataConclusao, periodo)).length,
        obrasAcimaDoOrcamento: obrasDoPeriodo.filter((item) => item.custos.acimaDoOrcamento).length,
        serieMensal: competenciasDoPeriodo(periodo).map((competencia) => ({
          competencia,
          resultado: calcularResultado(fontes, periodoDaCompetencia(competencia)),
        })),
        obras: obrasDoPeriodo,
      }
    },
  }
}

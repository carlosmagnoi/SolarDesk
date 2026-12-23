import type {
  ApuracaoTributaria,
  CategoriaCusto,
  Centavos,
  Despesa,
  LancamentoCusto,
  NotaFiscal,
  Periodo,
  PontosBase,
} from '../types'
import { competenciaDe, noPeriodo } from './datas'
import { ratear, razao, somar, somarPor, subtrair } from './dinheiro'
import { notaValida, valorNaObra } from './notas'

export interface FontesDoResultado {
  notas: NotaFiscal[]
  lancamentos: LancamentoCusto[]
  despesas: Despesa[]
  apuracoes: ApuracaoTributaria[]
}

export interface ResultadoGerencial {
  faturamentoBruto: Centavos
  tributosSobreReceita: Centavos
  receitaLiquida: Centavos
  materiais: Centavos
  maoDeObra: Centavos
  outrosDiretos: Centavos
  /** Materiais + mão de obra + outros diretos; pós-obra é apresentado à parte. */
  custosDiretos: Centavos
  posObra: Centavos
  despesasOperacionais: Centavos
  tributosSobreResultado: Centavos
  /** Todos os custos e despesas, sem tributos. */
  custosTotais: Centavos
  resultadoLiquido: Centavos
  margemLiquida: PontosBase | null
}

const competenciaNoPeriodo = (apuracao: ApuracaoTributaria, periodo: Periodo) =>
  apuracao.competencia >= competenciaDe(periodo.inicio) &&
  apuracao.competencia <= competenciaDe(periodo.fim)

/** Resultado líquido gerencial do período (RN-08 e RN-09). */
export function calcularResultado(fontes: FontesDoResultado, periodo: Periodo): ResultadoGerencial {
  const saidas = fontes.notas.filter(
    (nota) => nota.tipo === 'saida' && notaValida(nota) && noPeriodo(nota.emissao, periodo),
  )
  const lancamentos = fontes.lancamentos.filter((item) => noPeriodo(item.data, periodo))
  const custo = (...categorias: CategoriaCusto[]) =>
    somarPor(
      lancamentos.filter((item) => categorias.includes(item.categoria)),
      (item) => item.valor,
    )

  const faturamentoBruto = somarPor(saidas, (nota) => nota.valorTotal)
  const tributosSobreReceita = somarPor(saidas, (nota) => nota.tributosDestacados)
  const receitaLiquida = subtrair(faturamentoBruto, tributosSobreReceita)
  const materiais = custo('materiais')
  const maoDeObra = custo('mao_de_obra')
  const outrosDiretos = custo('servicos_terceiros', 'logistica')
  const posObra = custo('pos_obra')
  const despesasOperacionais = somarPor(
    fontes.despesas.filter((despesa) => !despesa.obraId && noPeriodo(despesa.data, periodo)),
    (despesa) => despesa.valor,
  )
  const tributosSobreResultado = somarPor(
    fontes.apuracoes.filter(
      (apuracao) => apuracao.incidencia === 'resultado' && competenciaNoPeriodo(apuracao, periodo),
    ),
    (apuracao) => apuracao.devido,
  )
  const custosDiretos = somar([materiais, maoDeObra, outrosDiretos])
  const custosTotais = somar([custosDiretos, posObra, despesasOperacionais])
  const resultadoLiquido = subtrair(receitaLiquida, custosTotais, tributosSobreResultado)

  return {
    faturamentoBruto,
    tributosSobreReceita,
    receitaLiquida,
    materiais,
    maoDeObra,
    outrosDiretos,
    custosDiretos,
    posObra,
    despesasOperacionais,
    tributosSobreResultado,
    custosTotais,
    resultadoLiquido,
    margemLiquida: razao(resultadoLiquido, receitaLiquida),
  }
}

/** Soma do devido por competência, de todas as incidências (RN-06). */
export const impostosDevidos = (apuracoes: ApuracaoTributaria[], periodo: Periodo): Centavos =>
  somarPor(
    apuracoes.filter((apuracao) => competenciaNoPeriodo(apuracao, periodo)),
    (apuracao) => apuracao.devido,
  )

export interface ResultadoDaObra {
  faturado: Centavos
  tributosSobreReceita: Centavos
  receitaLiquida: Centavos
  custosDiretos: Centavos
  posObra: Centavos
  resultado: Centavos
  margem: PontosBase | null
}

/** Parte dos tributos da nota que cabe à obra, na proporção do rateio. */
function tributosNaObra(nota: NotaFiscal, obraId: string): Centavos {
  const partes = ratear(
    nota.tributosDestacados,
    nota.rateios.map((rateio) => rateio.valor),
  )
  return somar(partes.filter((_, indice) => nota.rateios[indice]?.obraId === obraId))
}

/** Recorta cada nota na parte que cabe à obra, para que os mesmos cálculos sirvam à empresa e à obra (RN-17). */
export const notasDaObra = (notas: NotaFiscal[], obraId: string): NotaFiscal[] =>
  notas
    .filter((nota) => nota.rateios.some((rateio) => rateio.obraId === obraId))
    .map((nota) => ({
      ...nota,
      valorTotal: valorNaObra(nota, obraId),
      tributosDestacados: tributosNaObra(nota, obraId),
    }))

/**
 * Fontes do resultado de uma única obra (RN-17). Despesas operacionais e apurações
 * são da empresa e ficam de fora, porque não há critério de rateio aprovado.
 */
export const fontesDaObra = (fontes: FontesDoResultado, obraId: string): FontesDoResultado => ({
  notas: notasDaObra(fontes.notas, obraId),
  lancamentos: fontes.lancamentos.filter((item) => item.obraId === obraId),
  despesas: [],
  apuracoes: [],
})

/** Resultado acumulado da obra desde o início até a data de referência. */
export function calcularResultadoDaObra(
  obraId: string,
  fontes: Pick<FontesDoResultado, 'notas' | 'lancamentos'>,
  referencia: string,
): ResultadoDaObra {
  const saidas = fontes.notas.filter(
    (nota) =>
      nota.tipo === 'saida' &&
      notaValida(nota) &&
      nota.emissao <= referencia &&
      nota.rateios.some((rateio) => rateio.obraId === obraId),
  )
  const custos = fontes.lancamentos.filter(
    (item) => item.obraId === obraId && item.data <= referencia,
  )
  const faturado = somarPor(saidas, (nota) => valorNaObra(nota, obraId))
  const tributosSobreReceita = somarPor(saidas, (nota) => tributosNaObra(nota, obraId))
  const receitaLiquida = subtrair(faturado, tributosSobreReceita)
  const posObra = somarPor(
    custos.filter((item) => item.categoria === 'pos_obra'),
    (item) => item.valor,
  )
  const custosDiretos = subtrair(
    somarPor(custos, (item) => item.valor),
    posObra,
  )
  const resultado = subtrair(receitaLiquida, custosDiretos, posObra)
  return {
    faturado,
    tributosSobreReceita,
    receitaLiquida,
    custosDiretos,
    posObra,
    resultado,
    margem: razao(resultado, receitaLiquida),
  }
}

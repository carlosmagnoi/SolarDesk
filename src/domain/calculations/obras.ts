import type {
  AndamentoObra, Centavos, DataISO, EtapaObra, EventoDaObra, FichaObra, Obra, PontosBase, SituacaoObra, StatusObra, TipoEstrutura, TipoTelhado,
} from '../types'
import { type Conferencia, type Erros, escreverDecimal, lerDecimal, normalizarBusca, palavrasDaBusca, soDigitos } from './cadastros'
import { centavos, razao, subtrair } from './dinheiro'

/** Na ordem em que a obra anda. */
export const ETAPAS: EtapaObra[] = [
  'planejamento', 'projeto', 'homologacao', 'aquisicao', 'aguardando_instalacao', 'em_instalacao', 'comissionamento', 'aguardando_conexao', 'concluida',
]
export const ESTRUTURAS: TipoEstrutura[] = ['mini_trilho', 'trilho', 'inclinada', 'solo', 'estacionamento', 'rastreador', 'outra']
export const TELHADOS: TipoTelhado[] = ['ceramico', 'fibrocimento', 'metalico', 'laje', 'sem_telhado', 'outro']

// ---------------------------------------------------------------- Etapa e situação (RN-26)

/** Equivale ao gatilho do banco; um teste compara os dois. */
export function statusDaObra(etapa: EtapaObra, situacao: SituacaoObra): StatusObra {
  if (situacao !== 'ativa') return situacao
  if (etapa === 'concluida') return 'concluida'
  return etapa === 'planejamento' ? 'planejada' : 'em_andamento'
}

/** Posição na sequência, a partir de 1. Não é avanço físico. */
export const posicaoDaEtapa = (etapa: EtapaObra) => ETAPAS.indexOf(etapa) + 1
/** Etapa vizinha, ou null no começo e no fim. */
export const etapaVizinha = (etapa: EtapaObra, passo: 1 | -1): EtapaObra | null => ETAPAS[ETAPAS.indexOf(etapa) + passo] ?? null

const encerrada = ({ status }: Pick<Obra, 'status'>) => status === 'concluida' || status === 'cancelada'
/** Só o que terminou pode sair das listas (RN-27). */
export const podeArquivar = encerrada

export const estaAtrasada = (obra: Pick<Obra, 'status' | 'dataPrevistaConclusao'>, referencia: DataISO) =>
  !encerrada(obra) && obra.dataPrevistaConclusao < referencia

/** Quando a obra entrou pela última vez em cada etapa até a atual. O que foi desfeito não aparece. */
export function entradasNasEtapas(eventos: readonly EventoDaObra[], atual: EtapaObra): Partial<Record<EtapaObra, string>> {
  const entradas: Partial<Record<EtapaObra, string>> = {}
  for (const evento of [...eventos].sort((a, b) => a.em.localeCompare(b.em))) {
    if (evento.tipo === 'criacao' || evento.tipo === 'etapa') entradas[evento.para] = evento.em
  }
  return Object.fromEntries(Object.entries(entradas).filter(([etapa]) => ETAPAS.indexOf(etapa as EtapaObra) <= ETAPAS.indexOf(atual)))
}

/** O que falta para mudar o andamento. */
export function conferirAndamento(andamento: AndamentoObra, dataInicio: DataISO, hoje: DataISO): Conferencia<AndamentoObra> {
  const ativa = andamento.situacao === 'ativa'
  const concluida = andamento.etapa === 'concluida'
  const dados: AndamentoObra = {
    ...andamento, motivo: ativa ? '' : andamento.motivo.trim(), dataConclusao: concluida ? andamento.dataConclusao : null,
  }
  const erros: Erros<AndamentoObra> = {}
  if (!ativa && !dados.motivo) erros.motivo = 'Informe o motivo.'
  if (concluida) {
    if (!dados.dataConclusao) erros.dataConclusao = 'Informe a data de conclusão.'
    else if (dados.dataConclusao < dataInicio) erros.dataConclusao = 'A conclusão não pode ser anterior ao início da obra.'
    else if (dados.dataConclusao > hoje) erros.dataConclusao = 'A data não pode ser futura.'
  }
  return { dados, erros }
}

// ---------------------------------------------------------------- Filtros

export const SITUACOES_DO_FILTRO = ['em_aberto', 'atrasada', 'suspensa', 'concluida', 'cancelada', 'arquivada'] as const
export type SituacaoDoFiltro = (typeof SITUACOES_DO_FILTRO)[number]

export interface FiltroDeObras {
  termo: string
  clienteId: string
  /** Vazio = todas, menos as arquivadas. */
  situacao: SituacaoDoFiltro | ''
  /** Limites do período; vazio = sem limite. */
  de: DataISO | ''
  ate: DataISO | ''
}

const ATENDE: Record<SituacaoDoFiltro, (obra: Obra, referencia: DataISO) => boolean> = {
  em_aberto: (obra) => !encerrada(obra),
  atrasada: estaAtrasada,
  suspensa: ({ status }) => status === 'suspensa',
  concluida: ({ status }) => status === 'concluida',
  cancelada: ({ status }) => status === 'cancelada',
  arquivada: () => true,
}

/** O período escolhe as obras em execução em algum dia dele, e não só as que começaram nele. */
export function atendeAoFiltro(obra: Obra, clienteNome: string, filtro: FiltroDeObras, referencia: DataISO): boolean {
  if (obra.arquivada !== (filtro.situacao === 'arquivada')) return false
  if (filtro.situacao && !ATENDE[filtro.situacao](obra, referencia)) return false
  if (filtro.clienteId && obra.clienteId !== filtro.clienteId) return false
  // Obra atrasada continua em execução até hoje.
  const fim = obra.dataConclusao ?? (estaAtrasada(obra, referencia) ? referencia : obra.dataPrevistaConclusao)
  if ((filtro.de && fim < filtro.de) || (filtro.ate && obra.dataInicio > filtro.ate)) return false
  const texto = normalizarBusca(`${obra.codigo} ${obra.nome} ${clienteNome} ${obra.cidade}`)
  return palavrasDaBusca(filtro.termo).every((palavra) => texto.includes(palavra))
}

// ---------------------------------------------------------------- Orçamento (RN-29)

export interface AcompanhamentoDoOrcamento {
  contratado: Centavos | null
  orcamento: Centavos | null
  realizado: Centavos
  /** Orçamento − realizado. Negativo quando os custos passam do orçamento. */
  diferenca: Centavos | null
  /** Realizado ÷ orçamento. Indefinida sem orçamento positivo. */
  execucao: PontosBase | null
}

/** Não produz lucro: compara só o que foi orçado com o que já foi registrado. */
export const acompanharOrcamento = (contratado: Centavos | null, orcamento: Centavos | null, realizado: Centavos): AcompanhamentoDoOrcamento => ({
  contratado, orcamento, realizado,
  diferenca: orcamento === null ? null : subtrair(orcamento, realizado),
  execucao: orcamento === null ? null : razao(realizado, orcamento),
})

// ---------------------------------------------------------------- Ficha

type CampoNumerico = 'potenciaWp' | 'modulos' | 'inversores' | 'valorContrato' | 'custoEstimado'
/** A ficha como é digitada: números ainda são texto, e a potência está em kWp. */
export type ObraDigitada = Omit<FichaObra, CampoNumerico | 'dataConclusao'> & Record<CampoNumerico | 'dataConclusao', string>

export const digitarObra = (ficha: FichaObra): ObraDigitada => ({
  ...ficha,
  potenciaWp: ficha.potenciaWp ? escreverDecimal(ficha.potenciaWp, 3, 0) : '',
  modulos: ficha.modulos === null ? '' : String(ficha.modulos),
  inversores: ficha.inversores === null ? '' : String(ficha.inversores),
  valorContrato: escreverDecimal(ficha.valorContrato, 2),
  custoEstimado: escreverDecimal(ficha.custoEstimado, 2),
  dataConclusao: ficha.dataConclusao ?? '',
})

/** `concluida`: só então a data de conclusão existe e é obrigatória. */
export function conferirObra(digitada: ObraDigitada, hoje: DataISO, concluida: boolean): Conferencia<ObraDigitada, FichaObra> {
  const erros: Erros<ObraDigitada> = {}
  const inteiro = (campo: 'modulos' | 'inversores') => {
    const texto = digitada[campo].trim()
    if (!texto) return null
    if (/^\d{1,6}$/.test(texto) && Number(texto) > 0) return Number(texto)
    erros[campo] = 'Informe um número inteiro maior que zero, sem pontos.'
    return null
  }
  const dinheiro = (campo: 'valorContrato' | 'custoEstimado') => {
    if (!digitada[campo].trim()) return null
    const valor = lerDecimal(digitada[campo], 2)
    if (valor === null) erros[campo] = 'Informe um valor com até duas casas, como 45.000,00.'
    return valor === null ? null : centavos(valor)
  }
  const potencia = digitada.potenciaWp.trim()
  // "5.850" tanto pode ser 5,85 quanto 5.850: em vez de adivinhar, pede a vírgula.
  const potenciaWp = /^\d{1,3}(\.\d{3})+$/.test(potencia) ? null : lerDecimal(potencia, 3)
  const dados: FichaObra = {
    ...digitada,
    nome: digitada.nome.trim(), cep: soDigitos(digitada.cep), endereco: digitada.endereco.trim(), cidade: digitada.cidade.trim(),
    inversorModelo: digitada.inversorModelo.trim(), observacoes: digitada.observacoes.trim(),
    potenciaWp: potenciaWp ?? 0, modulos: inteiro('modulos'), inversores: inteiro('inversores'),
    valorContrato: dinheiro('valorContrato'), custoEstimado: dinheiro('custoEstimado'),
    dataConclusao: concluida ? digitada.dataConclusao || null : null,
  }
  if (!dados.nome) erros.nome = 'Informe o nome da obra.'
  if (!dados.clienteId) erros.clienteId = 'Escolha o cliente.'
  if (dados.cep && dados.cep.length !== 8) erros.cep = 'O CEP tem oito números.'
  if (!dados.cidade) erros.cidade = 'Informe o município.'
  if (!dados.uf) erros.uf = 'Escolha o estado.'
  if (!potencia) erros.potenciaWp = 'Informe a potência.'
  else if (potenciaWp === null || potenciaWp < 1 || potenciaWp > 1_000_000_000) erros.potenciaWp = 'Informe a potência em kWp, com vírgula, como 5,85.'
  if (!dados.dataInicio) erros.dataInicio = 'Informe a data de início.'
  if (!dados.dataPrevistaConclusao) erros.dataPrevistaConclusao = 'Informe a previsão de conclusão.'
  else if (dados.dataInicio && dados.dataPrevistaConclusao < dados.dataInicio) erros.dataPrevistaConclusao = 'A previsão não pode ser anterior ao início.'
  if (concluida) {
    const { erros: daConclusao } = conferirAndamento({ etapa: 'concluida', situacao: 'ativa', motivo: '', dataConclusao: dados.dataConclusao }, dados.dataInicio, hoje)
    if (daConclusao.dataConclusao) erros.dataConclusao = daConclusao.dataConclusao
  }
  return { dados, erros }
}

import type { Centavos, Competencia, DataISO, Entidade, Milesimos } from './base'

export interface Cliente extends Entidade {
  nome: string
  tipo: 'pessoa_fisica' | 'pessoa_juridica'
  cidade: string
  uf: string
}

export interface Contrato extends Entidade {
  numero: string
  clienteId: string
  obraId: string
  valor: Centavos
  dataAssinatura: DataISO
  status: 'vigente' | 'encerrado' | 'cancelado'
}

export type EtapaObra =
  | 'planejamento' | 'projeto' | 'homologacao' | 'aquisicao' | 'aguardando_instalacao' | 'em_instalacao'
  | 'comissionamento' | 'aguardando_conexao' | 'concluida'
/** Suspensa ou cancelada, a obra guarda a etapa em que parou. */
export type SituacaoObra = 'ativa' | 'suspensa' | 'cancelada'
/** Resumo de etapa e situação, usado pelos indicadores (RN-26). */
export type StatusObra = 'planejada' | 'em_andamento' | 'suspensa' | 'concluida' | 'cancelada'

export interface Obra extends Entidade {
  /** Identificador legível e único, como OB-2026-001 (RN-01). */
  codigo: string
  nome: string
  clienteId: string
  /** null enquanto a obra não tem contrato registrado. */
  contratoId: string | null
  status: StatusObra
  etapa: EtapaObra
  situacao: SituacaoObra
  /** Fora das listas; continua nos indicadores (RN-27). */
  arquivada: boolean
  potenciaWp: number
  cidade: string
  uf: string
  dataInicio: DataISO
  dataPrevistaConclusao: DataISO
  dataConclusao: DataISO | null
}

export type CategoriaCusto =
  | 'materiais'
  | 'mao_de_obra'
  | 'servicos_terceiros'
  | 'logistica'
  | 'pos_obra'

export interface ItemOrcamento extends Entidade {
  obraId: string
  categoria: CategoriaCusto
  valorPrevisto: Centavos
}

export type SegmentoFornecedor =
  | 'equipamentos' | 'estruturas' | 'material_eletrico' | 'ferragens' | 'ferramentas'
  | 'engenharia' | 'transporte' | 'locacao' | 'servicos' | 'outros'

export interface Fornecedor extends Entidade {
  nome: string
  /** Vazio só em registros anteriores à lista. */
  segmento: SegmentoFornecedor | ''
}

export interface PedidoCompra extends Entidade {
  numero: string
  fornecedorId: string
  /** null = compra sem obra, como a de estoque: não compromete nenhuma. */
  obraId: string | null
  categoria: CategoriaCusto
  data: DataISO
  /** Demonstração: líquido de tributos recuperáveis. Empresa real: total do pedido, porque o crédito não é apurado (RN-34). */
  valor: Centavos
  status: 'rascunho' | 'aprovado' | 'encerrado' | 'cancelado'
}

export type ClassificacaoMaterial =
  | 'modulos' | 'inversores' | 'microinversores' | 'estruturas' | 'mini_trilhos' | 'grampos' | 'cabos' | 'conectores'
  | 'disjuntores' | 'dps' | 'string_boxes' | 'aterramento' | 'eletrodutos' | 'ferramentas' | 'diversos'
export type UnidadeMedida = 'un' | 'pc' | 'par' | 'kit' | 'cx' | 'rl' | 'm' | 'kg' | 'l'

export interface Material extends Entidade {
  codigo: string
  descricao: string
  unidade: UnidadeMedida
  classificacao: ClassificacaoMaterial
  /** Abaixo deste saldo o material entra na central de alertas (RN-16). */
  estoqueMinimo: Milesimos
}

export interface MovimentoEstoque extends Entidade {
  materialId: string
  tipo: 'entrada' | 'saida_obra' | 'devolucao_obra'
  data: DataISO
  quantidade: Milesimos
  /** Líquido de tributos recuperáveis. */
  custoUnitario: Centavos
  /** Obrigatório em saída e devolução. */
  obraId: string | null
  pedidoId: string | null
  notaFiscalId: string | null
}

export interface Equipe extends Entidade {
  nome: string
  especialidade: string
}

export interface Funcionario extends Entidade {
  nome: string
  funcao: string
}

export interface ApontamentoMaoDeObra extends Entidade {
  equipeId: string
  obraId: string
  data: DataISO
  horas: Milesimos
  custoHora: Centavos
}

export type CategoriaDespesa =
  | 'servicos_terceiros'
  | 'logistica'
  | 'administrativa'
  | 'comercial'
  | 'veiculos'
  | 'tecnologia'

export type GrupoDeCusto = CategoriaCusto | CategoriaDespesa | 'financeira' | 'tributos'
/** Leitura gerencial da categoria (RN-24). Não muda a linha do resultado. */
export type ClassificacaoCusto = 'custo_direto' | 'custo_indireto' | 'despesa_fixa' | 'despesa_variavel'

/** Classificação cadastrada pela empresa. O grupo define a linha do resultado (RN-09). */
export interface CategoriaDeCusto extends Entidade {
  codigo: string
  nome: string
  grupo: GrupoDeCusto
  /** `tributo` não soma nas despesas: devido e pago vêm da apuração (RN-06). */
  natureza: 'custo_direto' | 'pos_obra' | 'despesa_operacional' | 'tributo'
  classificacao: ClassificacaoCusto
}

export interface Despesa extends Entidade {
  descricao: string
  categoria: CategoriaDespesa
  data: DataISO
  valor: Centavos
  /** null = despesa operacional da empresa. */
  obraId: string | null
  pedidoId: string | null
}

export interface ItemNotaFiscal {
  descricao: string
  /** null enquanto o produto não for classificado. */
  materialId: string | null
  quantidade: Milesimos
  valorUnitario: Centavos
  valorTotal: Centavos
}

export interface RateioNotaFiscal {
  /** null = estoque geral. */
  obraId: string | null
  valor: Centavos
}

export type StatusValidacao = 'pendente' | 'em_conferencia' | 'validada' | 'divergente'

export interface NotaFiscal extends Entidade {
  tipo: 'entrada' | 'saida'
  serie: string
  numero: string
  emissao: DataISO
  /** Fornecedor na entrada; null na saída. */
  fornecedorId: string | null
  /** Cliente na saída; null na entrada. */
  clienteId: string | null
  situacao: 'autorizada' | 'cancelada'
  statusValidacao: StatusValidacao
  observacaoValidacao: string | null
  itens: ItemNotaFiscal[]
  rateios: RateioNotaFiscal[]
  valorTotal: Centavos
  tributosDestacados: Centavos
  tributosRecuperaveis: Centavos
}

export interface Baixa {
  data: DataISO
  valor: Centavos
}

export type OrigemTitulo = 'nota_fiscal' | 'despesa' | 'folha' | 'tributo' | 'chamado'

export interface TituloFinanceiro extends Entidade {
  tipo: 'pagar' | 'receber'
  descricao: string
  origem: { tipo: OrigemTitulo; id: string }
  parcela: number
  valor: Centavos
  vencimento: DataISO
  baixas: Baixa[]
}

export interface ApuracaoTributaria extends Entidade {
  competencia: Competencia
  incidencia: 'receita' | 'resultado'
  descricao: string
  debitos: Centavos
  /** Créditos aproveitados na competência. */
  creditos: Centavos
  devido: Centavos
}

export interface CustoChamado {
  id: string
  descricao: string
  data: DataISO
  valor: Centavos
}

export interface ChamadoPosObra extends Entidade {
  /** Obra original, que recebe o custo (RN-05). */
  obraId: string
  tipo: 'garantia' | 'retrabalho' | 'manutencao'
  descricao: string
  abertura: DataISO
  status: 'aberto' | 'em_atendimento' | 'resolvido'
  custos: CustoChamado[]
}

/** Cobertura contratada, contada da conclusão da obra. */
export interface Garantia extends Entidade {
  obraId: string
  cobertura: 'instalacao' | 'inversor'
  inicio: DataISO
  fim: DataISO
}

export type OrigemLancamento = 'movimento_estoque' | 'apontamento' | 'despesa' | 'custo_chamado'

/** Derivado dos documentos de origem; nunca digitado. */
export interface LancamentoCusto {
  chave: string
  origem: { tipo: OrigemLancamento; id: string }
  obraId: string
  categoria: CategoriaCusto
  data: DataISO
  valor: Centavos
  pedidoId: string | null
}

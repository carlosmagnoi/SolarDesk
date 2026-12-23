import type { Centavos, DataISO, Milesimos, PontosBase } from './base'
import type { ClassificacaoCusto, ClassificacaoMaterial, Cliente, GrupoDeCusto, SegmentoFornecedor, UnidadeMedida } from './entidades'

/**
 * Fichas dos cadastros: tudo o que a pessoa preenche. Texto vazio significa não informado.
 * CPF, CNPJ, CEP, NCM e telefones ficam sem pontuação.
 */
export interface FichaCliente {
  tipo: Cliente['tipo']
  /** Nome da pessoa ou razão social. */
  nome: string
  nomeFantasia: string
  documento: string
  telefone: string
  whatsapp: string
  email: string
  cep: string
  endereco: string
  cidade: string
  uf: string
  observacoes: string
}

export interface FichaFornecedor {
  /** Razão social. */
  nome: string
  nomeFantasia: string
  documento: string
  inscricaoEstadual: string
  segmento: SegmentoFornecedor | ''
  contato: string
  telefone: string
  whatsapp: string
  email: string
  cep: string
  endereco: string
  cidade: string
  uf: string
  condicoesPagamento: string
  observacoes: string
}

export type TipoContratacao = 'proprio' | 'autonomo' | 'terceirizado'

export interface FichaFuncionario {
  nome: string
  tipoContratacao: TipoContratacao
  funcao: string
  especialidade: string
  telefone: string
  whatsapp: string
  email: string
  observacoes: string
}

export interface FichaMaterial {
  codigo: string
  descricao: string
  classificacao: ClassificacaoMaterial | ''
  fabricante: string
  modelo: string
  unidade: UnidadeMedida
  ncm: string
  especificacoes: string
  estoqueMinimo: Milesimos
}

export interface FichaCategoria {
  nome: string
  /** Não muda depois de criada: reescreveria resultados passados. */
  grupo: GrupoDeCusto | ''
  classificacao: ClassificacaoCusto | ''
}

/** Valores de uma pessoa da mão de obra; null enquanto não informado. Acesso restrito (RN-23). */
export interface Remuneracao {
  valorDiaria: Centavos | null
  valorHora: Centavos | null
  valorModulo: Centavos | null
  salarioMensal: Centavos | null
  /** Sobre o salário, informado pela empresa. */
  encargos: PontosBase | null
  beneficiosMensais: Centavos | null
}

export type TipoInteracao = 'ligacao' | 'whatsapp' | 'email' | 'reuniao' | 'visita' | 'outro'

/** Item do histórico de relacionamento com um cliente. */
export interface Interacao {
  id: string
  tipo: TipoInteracao
  descricao: string
  ocorridoEm: DataISO
}

/** Como um fornecedor chama, na nota dele, um material do catálogo (RN-25). */
export interface CodigoNoFornecedor {
  id: string
  fornecedorId: string
  fornecedorNome: string
  codigo: string
  descricao: string
}

export type Registro<F> = F & { id: string; ativo: boolean }

export interface ConsultaCadastro {
  termo: string
  situacao: 'ativos' | 'inativos' | 'todos'
  /** Campo da ficha e valor exigido. */
  filtros: Partial<Record<string, string>>
  ordem: string
  crescente: boolean
  /** A partir de 1. */
  pagina: number
  porPagina: number
}

export interface PaginaDeCadastro<T> {
  itens: T[]
  total: number
  /** Pode ser menor que a pedida, se a lista encolheu. */
  pagina: number
}

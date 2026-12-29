import type { Centavos, DataISO } from './base'
import type { EtapaObra, SituacaoObra } from './entidades'

export type TipoEstrutura = 'mini_trilho' | 'trilho' | 'inclinada' | 'solo' | 'estacionamento' | 'rastreador' | 'outra'
export type TipoTelhado = 'ceramico' | 'fibrocimento' | 'metalico' | 'laje' | 'sem_telhado' | 'outro'

/** Tudo o que a pessoa preenche em uma obra. Texto vazio e null significam não informado. */
export interface FichaObra {
  nome: string
  clienteId: string
  cep: string
  endereco: string
  cidade: string
  uf: string
  responsavelTecnicoId: string
  responsavelComercialId: string
  /** Pessoas da mão de obra que trabalham nela. */
  equipe: string[]
  potenciaWp: number
  modulos: number | null
  inversorModelo: string
  inversores: number | null
  estrutura: TipoEstrutura | ''
  telhado: TipoTelhado | ''
  /** Restritos por perfil (RN-28). */
  valorContrato: Centavos | null
  custoEstimado: Centavos | null
  dataInicio: DataISO
  dataPrevistaConclusao: DataISO
  /** Só existe na obra concluída. */
  dataConclusao: DataISO | null
  observacoes: string
}

export interface PessoaDaObra {
  id: string
  nome: string
  funcao: string
}

/** O que a página da obra mostra além de `Obra`. */
export interface DetalhesObra {
  ficha: FichaObra
  /** Por que está suspensa ou cancelada. */
  motivo: string
  /** Responsáveis e equipe que o perfil pode ver. */
  pessoas: PessoaDaObra[]
}

/** Item do histórico, gravado pelo banco e nunca editado (RN-26). */
export type EventoDaObra = {
  id: string
  /** Instante ISO 8601. */
  em: string
  autor: string
} & (
  | { tipo: 'criacao'; para: EtapaObra }
  | { tipo: 'etapa'; de: EtapaObra; para: EtapaObra }
  | { tipo: 'situacao'; de: SituacaoObra; para: SituacaoObra; motivo: string }
  | { tipo: 'arquivamento'; para: 'arquivada' | 'reaberta' }
)

/** Onde a obra está e por quê. */
export interface AndamentoObra {
  etapa: EtapaObra
  situacao: SituacaoObra
  motivo: string
  dataConclusao: DataISO | null
}

import { centavos, milesimos, pontosBase } from '@/domain/calculations/dinheiro'
import type { CategoriaDeCusto, CategoriaDespesa, Cliente, Equipe, EtapaObra, Fornecedor, Funcionario, Material, Obra } from '@/domain/types'

/**
 * Premissas do conjunto demonstrativo. Tudo aqui é fictício.
 * Os percentuais tributários NÃO são alíquotas legais (RN-07).
 */
export const EMPRESA_ID = 'emp-demo'
export const DATA_REFERENCIA = '2026-11-30'
export const PRIMEIRA_COMPETENCIA = '2025-12'

export const PERCENTUAIS_FICTICIOS = {
  tributosSobreReceita: pontosBase(800),
  creditoNaEntrada: pontosBase(300),
  tributosSobreResultado: pontosBase(220),
  orcamentoServicos: pontosBase(350),
  orcamentoLogistica: pontosBase(150),
  orcamentoPosObra: pontosBase(100),
}

const reais = (valor: number) => centavos(valor * 100)

export const clientes: Cliente[] = (
  [
    ['cli-01', 'Mercado Aurora (fictício)', 'pessoa_juridica', 'Campinas', 'SP'],
    ['cli-02', 'Cliente residencial A', 'pessoa_fisica', 'Sorocaba', 'SP'],
    ['cli-03', 'Fazenda Horizonte (fictícia)', 'pessoa_juridica', 'Uberaba', 'MG'],
    ['cli-04', 'Escola Girassol (fictícia)', 'pessoa_juridica', 'Jundiaí', 'SP'],
    ['cli-05', 'Cliente residencial B', 'pessoa_fisica', 'Ribeirão Preto', 'SP'],
    ['cli-06', 'Metalúrgica Vértice (fictícia)', 'pessoa_juridica', 'Piracicaba', 'SP'],
    ['cli-07', 'Condomínio Mirante (fictício)', 'pessoa_juridica', 'Poços de Caldas', 'MG'],
    ['cli-08', 'Clínica Bem-Estar (fictícia)', 'pessoa_juridica', 'Londrina', 'PR'],
    ['cli-09', 'Cooperativa Vale Verde (fictícia)', 'pessoa_juridica', 'Maringá', 'PR'],
    ['cli-10', 'Cliente residencial C', 'pessoa_fisica', 'Campinas', 'SP'],
  ] as const
).map(([id, nome, tipo, cidade, uf]) => ({ id, empresaId: EMPRESA_ID, nome, tipo, cidade, uf }))

export const fornecedores: Fornecedor[] = (
  [
    ['for-01', 'Distribuidora Solar Norte (fictícia)', 'equipamentos'],
    ['for-02', 'Equipamentos Prisma (fictícia)', 'equipamentos'],
    ['for-03', 'Projetos & Homologação Delta (fictícia)', 'engenharia'],
    ['for-04', 'Ferragens Planalto (fictícia)', 'ferragens'],
  ] as const
).map(([id, nome, segmento]) => ({ id, empresaId: EMPRESA_ID, nome, segmento }))

export const equipes: Equipe[] = (
  [
    ['eq-01', 'Equipe Alfa', 'Telhado cerâmico e metálico'],
    ['eq-02', 'Equipe Beta', 'Solo e grandes coberturas'],
  ] as const
).map(([id, nome, especialidade]) => ({ id, empresaId: EMPRESA_ID, nome, especialidade }))

export const funcionarios: Funcionario[] = (
  [
    ['fun-01', 'Funcionário A (fictício)', 'Encarregado de instalação'],
    ['fun-02', 'Funcionário B (fictício)', 'Eletricista'],
    ['fun-03', 'Funcionário C (fictício)', 'Auxiliar de instalação'],
    ['fun-04', 'Funcionário D (fictício)', 'Almoxarife'],
  ] as const
).map(([id, nome, funcao]) => ({ id, empresaId: EMPRESA_ID, nome, funcao }))

/** As mesmas de `privado.criar_categorias_padrao`, mais as que só a demonstração usa. */
export const categoriasCusto: CategoriaDeCusto[] = (
  [
    ['equipamentos', 'Equipamentos', 'materiais', 'custo_direto', 'custo_direto'],
    ['materiais', 'Materiais', 'materiais', 'custo_direto', 'custo_direto'],
    ['mao_de_obra', 'Mão de obra', 'mao_de_obra', 'custo_direto', 'custo_direto'],
    ['engenharia', 'Engenharia', 'servicos_terceiros', 'custo_direto', 'custo_direto'],
    ['transporte', 'Transporte', 'logistica', 'custo_direto', 'custo_direto'],
    ['combustivel', 'Combustível', 'logistica', 'custo_direto', 'custo_direto'],
    ['alimentacao', 'Alimentação', 'logistica', 'custo_direto', 'custo_direto'],
    ['hospedagem', 'Hospedagem', 'logistica', 'custo_direto', 'custo_direto'],
    ['comissoes', 'Comissões', 'comercial', 'despesa_operacional', 'despesa_variavel'],
    ['tributos', 'Tributos', 'tributos', 'tributo', 'despesa_variavel'],
    ['administrativa', 'Despesas administrativas', 'administrativa', 'despesa_operacional', 'despesa_fixa'],
    ['financeira', 'Despesas financeiras', 'financeira', 'despesa_operacional', 'despesa_variavel'],
    ['garantia', 'Garantias', 'pos_obra', 'pos_obra', 'custo_direto'],
    ['retrabalho', 'Retrabalho', 'pos_obra', 'pos_obra', 'custo_direto'],
    ['manutencao', 'Manutenção', 'pos_obra', 'pos_obra', 'custo_direto'],
    ['veiculos', 'Veículos', 'veiculos', 'despesa_operacional', 'despesa_variavel'],
    ['tecnologia', 'Tecnologia', 'tecnologia', 'despesa_operacional', 'despesa_fixa'],
  ] as const
).map(([codigo, nome, grupo, natureza, classificacao]) => ({
  id: `cat-${codigo}`, empresaId: EMPRESA_ID, codigo, nome, grupo, natureza, classificacao,
}))

/** Custo da hora da equipe completa. */
export const CUSTO_HORA_EQUIPE = { 'eq-01': reais(132), 'eq-02': reais(148) } as const

export const materiais: Material[] = (
  [
    ['mat-modulo', 'MOD-585', 'Módulo fotovoltaico 585 W', 'un', 'modulos', 40],
    ['mat-inversor', 'INV-10K', 'Inversor string 10 kW', 'un', 'inversores', 4],
    ['mat-estrutura', 'EST-04', 'Estrutura de fixação para 4 módulos', 'kit', 'estruturas', 30],
    ['mat-cabo', 'CAB-CC6', 'Cabo solar CC 6 mm²', 'm', 'cabos', 1500],
    ['mat-quadro', 'QDP-CA', 'Quadro de proteção CA/CC', 'un', 'string_boxes', 3],
  ] as const
).map(([id, codigo, descricao, unidade, classificacao, minimo]) => ({
  id,
  empresaId: EMPRESA_ID,
  codigo,
  descricao,
  unidade,
  classificacao,
  estoqueMinimo: milesimos(minimo * 1000),
}))

/** Preço na nota, com tributos recuperáveis incluídos. */
export const PRECO_NOTA = {
  'mat-modulo': reais(520),
  'mat-inversor': reais(5200),
  'mat-estrutura': reais(430),
  'mat-cabo': centavos(690),
  'mat-quadro': reais(890),
} as const
export type MaterialId = keyof typeof PRECO_NOTA

export interface PremissaObra {
  numero: number
  nome: string
  clienteId: string
  equipeId: keyof typeof CUSTO_HORA_EQUIPE
  modulos: number
  /** Valor do contrato por Wp. */
  precoWp: number
  inicio: string
  semanas: number
  status: Obra['status']
  /** Realizado ÷ planejado, em percentual inteiro. */
  desvio: { complementos: number; horas: number; servicos: number }
}

const obra = (
  numero: number,
  nome: string,
  clienteId: string,
  equipeId: PremissaObra['equipeId'],
  modulos: number,
  precoWp: number,
  inicio: string,
  semanas: number,
  status: Obra['status'],
  complementos = 100,
  horas = 100,
  servicos = 100,
): PremissaObra => ({
  numero, nome, clienteId, equipeId, modulos, precoWp, inicio, semanas, status,
  desvio: { complementos, horas, servicos },
})

export const premissasObras: PremissaObra[] = [
  obra(1, 'Mercado Aurora — cobertura', 'cli-01', 'eq-01', 96, 326, '2025-12-02', 7, 'concluida', 102, 104),
  obra(2, 'Residência A', 'cli-02', 'eq-01', 18, 373, '2026-01-12', 3, 'concluida', 100, 96),
  obra(3, 'Fazenda Horizonte — solo', 'cli-03', 'eq-02', 150, 316, '2026-01-19', 10, 'concluida', 106, 128, 120),
  obra(4, 'Escola Girassol', 'cli-04', 'eq-01', 72, 324, '2026-02-09', 6, 'concluida', 100, 98),
  obra(5, 'Residência B', 'cli-05', 'eq-01', 22, 366, '2026-03-16', 3, 'concluida', 100, 102),
  obra(6, 'Metalúrgica Vértice — galpão 1', 'cli-06', 'eq-02', 180, 312, '2026-04-06', 10, 'concluida', 101, 97),
  obra(7, 'Condomínio Mirante', 'cli-07', 'eq-01', 64, 242, '2026-04-27', 8, 'concluida', 112, 165, 150),
  obra(8, 'Clínica Bem-Estar', 'cli-08', 'eq-01', 48, 336, '2026-06-01', 5, 'concluida', 100, 100),
  obra(9, 'Cooperativa Vale Verde — silo', 'cli-09', 'eq-02', 140, 318, '2026-06-08', 9, 'concluida', 103, 108),
  obra(10, 'Residência C', 'cli-10', 'eq-01', 16, 378, '2026-07-20', 3, 'concluida', 100, 95),
  obra(11, 'Mercado Aurora — filial', 'cli-01', 'eq-01', 88, 322, '2026-08-10', 8, 'concluida', 100, 99),
  obra(12, 'Fazenda Horizonte — irrigação', 'cli-03', 'eq-02', 120, 320, '2026-08-24', 9, 'concluida', 102, 106),
  obra(13, 'Metalúrgica Vértice — galpão 2', 'cli-06', 'eq-02', 160, 314, '2026-10-05', 11, 'em_andamento', 101, 100),
  obra(14, 'Escola Girassol — ginásio', 'cli-04', 'eq-01', 60, 312, '2026-10-13', 8, 'em_andamento', 115, 172, 140),
  obra(15, 'Condomínio Mirante — bloco B', 'cli-07', 'eq-01', 56, 332, '2026-11-09', 7, 'em_andamento'),
  obra(16, 'Cooperativa Vale Verde — sede', 'cli-09', 'eq-02', 100, 323, '2027-01-11', 8, 'planejada'),
]

/** Etapa das obras que ainda não terminaram. */
export const ETAPA_DA_OBRA: Record<number, EtapaObra> = { 13: 'em_instalacao', 14: 'comissionamento', 15: 'em_instalacao', 16: 'planejamento' }

/** Prazos fictícios, em meses a partir da conclusão. */
export const MESES_DE_GARANTIA = { instalacao: 12, inversor: 60 } as const

/** Obras cujos materiais chegaram na mesma nota; gera notas rateadas (RN-04). */
export const lotesDeCompra: number[][] = [
  [1], [2, 3], [4], [5, 6], [7], [8, 9], [10], [11, 12], [13, 14], [15],
]

export const premissasPosObra: {
  obra: number
  tipo: 'garantia' | 'retrabalho' | 'manutencao'
  descricao: string
  abertura: string
  status: 'aberto' | 'em_atendimento' | 'resolvido'
  custos: [descricao: string, data: string, reais: number][]
}[] = [
  { obra: 1, tipo: 'garantia', descricao: 'Troca de conector com aquecimento', abertura: '2026-03-10', status: 'resolvido', custos: [['Visita técnica e conectores', '2026-03-12', 680]] },
  { obra: 3, tipo: 'retrabalho', descricao: 'Realinhamento da estrutura de solo', abertura: '2026-05-04', status: 'resolvido', custos: [['Equipe e equipamento', '2026-05-11', 4200], ['Fixadores adicionais', '2026-05-12', 950]] },
  { obra: 7, tipo: 'retrabalho', descricao: 'Infiltração na cobertura do bloco A', abertura: '2026-07-15', status: 'resolvido', custos: [['Impermeabilização', '2026-07-22', 5300], ['Remontagem de fileira', '2026-08-03', 2100]] },
  { obra: 6, tipo: 'garantia', descricao: 'Reconfiguração do monitoramento', abertura: '2026-08-18', status: 'resolvido', custos: [['Visita técnica', '2026-08-20', 540]] },
  { obra: 7, tipo: 'garantia', descricao: 'Substituição de disjuntor', abertura: '2026-10-06', status: 'resolvido', custos: [['Peça e visita', '2026-10-08', 890]] },
  { obra: 9, tipo: 'garantia', descricao: 'Desligamentos intermitentes do inversor', abertura: '2026-11-17', status: 'em_atendimento', custos: [['Diagnóstico em campo', '2026-11-19', 760]] },
  { obra: 11, tipo: 'manutencao', descricao: 'Limpeza e inspeção programada', abertura: '2026-11-25', status: 'aberto', custos: [] },
]

/** Despesas mensais da empresa, em reais; `variacao` se repete ao longo dos meses. */
export const despesasMensais: {
  descricao: string
  categoria: CategoriaDespesa
  base: number
  variacao: number[]
}[] = [
  { descricao: 'Equipe administrativa', categoria: 'administrativa', base: 13800, variacao: [0] },
  { descricao: 'Aluguel e utilidades', categoria: 'administrativa', base: 3900, variacao: [0, 180, 90, -120] },
  { descricao: 'Marketing e prospecção', categoria: 'comercial', base: 3200, variacao: [0, 400, -300, 650, 150] },
  { descricao: 'Combustível e manutenção de veículos', categoria: 'veiculos', base: 2700, variacao: [-200, 150, 420, 0, 310] },
  { descricao: 'Sistemas e telefonia', categoria: 'tecnologia', base: 880, variacao: [0] },
]

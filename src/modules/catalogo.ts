import {
  ChartNoAxesCombined, Clock, Grid2X2, HardHat, Handshake, House, Landmark, type LucideIcon, Package, ScanLine,
  Settings, ShoppingCart, TrendingUp, Users, Wallet, Wrench,
} from 'lucide-react'
import type { PerfilAcesso } from '@/domain/types'

export type ModuloId =
  | 'dashboard' | 'clientes' | 'comercial' | 'obras' | 'notas-fiscais' | 'estoque' | 'compras'
  | 'mao-de-obra' | 'financeiro' | 'tributario' | 'pos-obra' | 'lucratividade' | 'relatorios' | 'configuracoes'

/** Departamentos do menu do computador, na ordem. Os que têm um só módulo viram link direto. */
export const GRUPOS = ['Visão geral', 'Comercial', 'Obras', 'Suprimentos', 'Notas fiscais', 'Financeiro', 'Configurações'] as const
export type Grupo = (typeof GRUPOS)[number]
export const ICONE_DO_GRUPO: Record<Grupo, LucideIcon> = {
  'Visão geral': House, Comercial: Handshake, Obras: HardHat, Suprimentos: Package, 'Notas fiscais': ScanLine, Financeiro: Wallet,
  'Configurações': Settings,
}

/** Opções da barra inferior do celular, na ordem. "Mais" reúne o que não cabe nas outras quatro. */
export const AREAS = [
  { id: 'inicio', titulo: 'Início', icone: House },
  { id: 'obras', titulo: 'Obras', icone: HardHat },
  { id: 'notas', titulo: 'Notas', icone: ScanLine },
  { id: 'financeiro', titulo: 'Financeiro', icone: Wallet },
  { id: 'mais', titulo: 'Mais', icone: Grid2X2 },
] as const
export type AreaId = (typeof AREAS)[number]['id']
export const ROTA_MAIS = '/mais'

/** Etapas do ROADMAP que ainda não começaram. */
export type Etapa = '09' | '10' | '11' | '12' | '13' | '14'
export const previsaoDaEtapa = (etapa: Etapa | null) => (etapa ? `Previsto para a etapa ${etapa}` : 'Etapa a definir')

export interface Modulo {
  id: ModuloId
  titulo: string
  rota: string
  /** Nome no submenu do computador, quando o título repetiria o do departamento. */
  tituloNoMenu?: string
  icone: LucideIcon
  grupo: Grupo
  /** Opção da barra inferior do celular em que o módulo fica. */
  area: AreaId
  descricao: string
  /** Quem vê o módulo em uma empresa real, além da direção. Acompanha a matriz do banco (RN-19). */
  perfis: PerfilAcesso[]
  /** O que ainda não existe, com a etapa do ROADMAP; null enquanto ela não foi definida. */
  previsto: { etapa: Etapa | null; itens: string[] } | null
}

/** Fonte única dos menus, da barra inferior e das rotas. */
export const modulos: Modulo[] = [
  {
    id: 'dashboard', titulo: 'Dashboard', rota: '/', icone: House, grupo: 'Visão geral', area: 'inicio',
    descricao: 'Visão executiva: onde a empresa ganha e onde perde dinheiro.',
    perfis: ['financeiro', 'contador'], previsto: null,
  },
  {
    id: 'relatorios', titulo: 'Indicadores e relatórios', rota: '/relatorios', icone: ChartNoAxesCombined, grupo: 'Visão geral', area: 'mais',
    descricao: 'Resultado, caixa e tributos mês a mês, calculados dos mesmos registros do dashboard.',
    perfis: ['financeiro', 'contador'],
    previsto: { etapa: '12', itens: ['Comparação entre equipes e fornecedores', 'Desvios recorrentes de orçamento', 'Exportação em PDF e planilha'] },
  },
  {
    id: 'clientes', titulo: 'Clientes', rota: '/clientes', icone: Users, grupo: 'Comercial', area: 'mais',
    descricao: 'Quem contratou a empresa e quanto cada cliente representa.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'contador'],
    previsto: { etapa: null, itens: ['Propostas, contratos e obras na ficha'] },
  },
  {
    id: 'comercial', titulo: 'Propostas e contratos', rota: '/comercial', icone: Handshake, grupo: 'Comercial', area: 'mais',
    descricao: 'Contratos assinados e a obra que cada um originou. O registro de propostas ainda não existe.',
    perfis: ['financeiro', 'comercial', 'contador'],
    previsto: { etapa: null, itens: ['Funil e propostas', 'Aditivos de contrato', 'Marcos de faturamento configuráveis'] },
  },
  {
    id: 'obras', titulo: 'Obras', tituloNoMenu: 'Todas as obras', rota: '/obras', icone: HardHat, grupo: 'Obras', area: 'obras',
    descricao: 'Cada obra é um centro de custos, da primeira visita à conexão.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { etapa: '10', itens: ['Orçamento por itens e versões', 'Lançamento de custos e materiais', 'Datas planejadas por etapa'] },
  },
  {
    id: 'mao-de-obra', titulo: 'Mão de obra', rota: '/mao-de-obra', icone: Clock, grupo: 'Obras', area: 'mais',
    descricao: 'Horas de equipe apropriadas a cada obra.',
    perfis: ['financeiro', 'gestor_obras', 'contador'],
    previsto: { etapa: null, itens: ['Formação de equipes', 'Apontamento em campo pelo celular', 'Composição do custo da hora'] },
  },
  {
    id: 'pos-obra', titulo: 'Pós-obra e manutenção', rota: '/pos-obra', icone: Wrench, grupo: 'Obras', area: 'obras',
    descricao: 'Garantia, retrabalho e manutenção, com custo lançado na obra original.',
    perfis: ['financeiro', 'gestor_obras', 'instalador', 'contador'],
    previsto: { etapa: null, itens: ['Abertura e atendimento de chamados', 'Gestão dos prazos de garantia', 'Contratos de manutenção'] },
  },
  {
    id: 'compras', titulo: 'Compras e fornecedores', rota: '/compras', icone: ShoppingCart, grupo: 'Suprimentos', area: 'mais',
    descricao: 'O que foi pedido, de quem, e o custo que ainda está comprometido.',
    perfis: ['financeiro', 'gestor_obras', 'almoxarife', 'contador'],
    previsto: { etapa: '09', itens: ['Recebimento total ou parcial do pedido', 'Entrada do material no estoque'] },
  },
  {
    id: 'estoque', titulo: 'Materiais e estoque', rota: '/estoque', icone: Package, grupo: 'Suprimentos', area: 'mais',
    descricao: 'O que foi comprado, o que as obras consumiram e o que restou.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { etapa: '09', itens: ['Entradas, saídas e devoluções', 'Custo médio e inventário', 'Reserva de material por obra'] },
  },
  {
    id: 'notas-fiscais', titulo: 'Notas fiscais', rota: '/notas-fiscais', icone: ScanLine, grupo: 'Notas fiscais', area: 'notas',
    descricao: 'Documentos que sustentam receitas, compras e tributos.',
    perfis: ['financeiro', 'contador'],
    previsto: { etapa: null, itens: ['Leitura de PDF e imagem com revisão humana', 'Distribuição dos itens entre obras e estoque', 'Classificação dos produtos'] },
  },
  {
    id: 'financeiro', titulo: 'Financeiro', tituloNoMenu: 'Contas e caixa', rota: '/financeiro', icone: Wallet, grupo: 'Financeiro', area: 'financeiro',
    descricao: 'Contas a pagar e a receber, receitas, despesas e caixa.',
    perfis: ['financeiro', 'contador'],
    previsto: { etapa: '11', itens: ['Baixas e estornos', 'Conciliação bancária', 'Fluxo de caixa projetado'] },
  },
  {
    id: 'tributario', titulo: 'Tributário', rota: '/tributario', icone: Landmark, grupo: 'Financeiro', area: 'financeiro',
    descricao: 'Tributos destacados, recuperados, devidos e pagos, sempre em separado.',
    perfis: ['financeiro', 'contador'],
    previsto: { etapa: null, itens: ['Parâmetros por regime e vigência', 'Validação por contador', 'Calendário de obrigações'] },
  },
  {
    id: 'lucratividade', titulo: 'Lucratividade', rota: '/lucratividade', icone: TrendingUp, grupo: 'Financeiro', area: 'financeiro',
    descricao: 'Quais obras e clientes dão lucro e quais consomem a margem.',
    perfis: ['financeiro', 'contador'],
    previsto: { etapa: '11', itens: ['Análise por equipe e porte de obra', 'Rateio de despesas operacionais, se aprovado', 'Simulação de preço e margem'] },
  },
  {
    id: 'configuracoes', titulo: 'Configurações', rota: '/configuracoes', icone: Settings, grupo: 'Configurações', area: 'mais',
    descricao: 'Empresa, equipe, aparência e conexão com o banco de dados.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { etapa: null, itens: ['Envio do convite por e-mail', 'Prazos dos alertas', 'Consulta da auditoria'] },
  },
]

export function moduloPorId(id: ModuloId): Modulo {
  const modulo = modulos.find((item) => item.id === id)
  if (!modulo) throw new Error(`Módulo não catalogado: ${id}`)
  return modulo
}

export const modulosDoPerfil = (perfil: PerfilAcesso) =>
  modulos.filter((modulo) => perfil === 'proprietario' || perfil === 'administrador' || modulo.perfis.includes(perfil))

/** Módulo dono de um caminho, incluindo páginas de detalhe. */
export const moduloDoCaminho = (caminho: string) =>
  modulos.find((modulo) => modulo.rota !== '/' && (caminho === modulo.rota || caminho.startsWith(`${modulo.rota}/`))) ??
  modulos.find((modulo) => modulo.rota === caminho)

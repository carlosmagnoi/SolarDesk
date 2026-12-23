import {
  ChartNoAxesCombined, Clock, FileText, HardHat, Handshake, Landmark, LayoutDashboard, type LucideIcon, Package,
  Settings, ShoppingCart, TrendingUp, Users, Wallet, Wrench,
} from 'lucide-react'
import type { PerfilAcesso } from '@/domain/types'

export type ModuloId =
  | 'dashboard' | 'clientes' | 'comercial' | 'obras' | 'notas-fiscais' | 'estoque' | 'compras'
  | 'mao-de-obra' | 'financeiro' | 'tributario' | 'pos-obra' | 'lucratividade' | 'relatorios' | 'configuracoes'

/** Departamentos, na ordem do menu. */
export const GRUPOS = ['Visão gerencial', 'Comercial', 'Operacional', 'Financeiro e fiscal', 'Administração'] as const

export interface Modulo {
  id: ModuloId
  titulo: string
  rota: string
  icone: LucideIcon
  grupo: (typeof GRUPOS)[number]
  descricao: string
  /** Quem vê o módulo em uma empresa real, além da direção. Acompanha a matriz do banco (RN-19). */
  perfis: PerfilAcesso[]
  /** O que ainda não existe, com a fase do ROADMAP. */
  previsto: { fase: number; itens: string[] } | null
}

/** Fonte única do menu e das rotas. */
export const modulos: Modulo[] = [
  {
    id: 'dashboard', titulo: 'Dashboard', rota: '/', icone: LayoutDashboard, grupo: 'Visão gerencial',
    descricao: 'Visão executiva: onde a empresa ganha e onde perde dinheiro.',
    perfis: ['financeiro', 'contador'], previsto: null,
  },
  {
    id: 'relatorios', titulo: 'Indicadores e relatórios', rota: '/relatorios', icone: ChartNoAxesCombined, grupo: 'Visão gerencial',
    descricao: 'Resultado, caixa e tributos mês a mês, calculados dos mesmos registros do dashboard.',
    perfis: ['financeiro', 'contador'],
    previsto: { fase: 6, itens: ['Comparação entre equipes e fornecedores', 'Desvios recorrentes de orçamento', 'Exportação em PDF e planilha'] },
  },
  {
    id: 'clientes', titulo: 'Clientes', rota: '/clientes', icone: Users, grupo: 'Comercial',
    descricao: 'Quem contratou a empresa e quanto cada cliente representa.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'contador'],
    previsto: { fase: 2, itens: ['Cadastro e edição', 'Contatos e endereços de instalação', 'Histórico de relacionamento'] },
  },
  {
    id: 'comercial', titulo: 'Propostas e contratos', rota: '/comercial', icone: Handshake, grupo: 'Comercial',
    descricao: 'Contratos assinados e a obra que cada um originou. O registro de propostas ainda não existe.',
    perfis: ['financeiro', 'comercial', 'contador'],
    previsto: { fase: 3, itens: ['Funil e propostas', 'Aditivos de contrato', 'Marcos de faturamento configuráveis'] },
  },
  {
    id: 'obras', titulo: 'Obras', rota: '/obras', icone: HardHat, grupo: 'Operacional',
    descricao: 'Cada obra é um centro de custos: previsto, comprometido e realizado.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { fase: 3, itens: ['Abertura e edição de obras', 'Versões do orçamento', 'Cronograma e avanço físico'] },
  },
  {
    id: 'mao-de-obra', titulo: 'Mão de obra', rota: '/mao-de-obra', icone: Clock, grupo: 'Operacional',
    descricao: 'Horas de equipe apropriadas a cada obra.',
    perfis: ['financeiro', 'gestor_obras', 'contador'],
    previsto: { fase: 3, itens: ['Apontamento em campo pelo celular', 'Composição do custo da hora', 'Metas de produtividade'] },
  },
  {
    id: 'estoque', titulo: 'Materiais e estoque', rota: '/estoque', icone: Package, grupo: 'Operacional',
    descricao: 'O que foi comprado, o que as obras consumiram e o que restou.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { fase: 3, itens: ['Entradas, saídas e devoluções', 'Custo médio e inventário', 'Reserva de material por obra'] },
  },
  {
    id: 'compras', titulo: 'Compras e fornecedores', rota: '/compras', icone: ShoppingCart, grupo: 'Operacional',
    descricao: 'Pedidos aprovados e o custo que ainda está comprometido.',
    perfis: ['financeiro', 'gestor_obras', 'almoxarife', 'contador'],
    previsto: { fase: 3, itens: ['Cotações e aprovação de pedidos', 'Recebimento parcial', 'Avaliação de fornecedores'] },
  },
  {
    id: 'pos-obra', titulo: 'Pós-obra e manutenção', rota: '/pos-obra', icone: Wrench, grupo: 'Operacional',
    descricao: 'Garantia, retrabalho e manutenção, com custo lançado na obra original.',
    perfis: ['financeiro', 'gestor_obras', 'instalador', 'contador'],
    previsto: { fase: 6, itens: ['Abertura e atendimento de chamados', 'Gestão dos prazos de garantia', 'Contratos de manutenção'] },
  },
  {
    id: 'financeiro', titulo: 'Financeiro', rota: '/financeiro', icone: Wallet, grupo: 'Financeiro e fiscal',
    descricao: 'Títulos em aberto a pagar e a receber.',
    perfis: ['financeiro', 'contador'],
    previsto: { fase: 5, itens: ['Baixas e estornos', 'Conciliação bancária', 'Fluxo de caixa projetado'] },
  },
  {
    id: 'notas-fiscais', titulo: 'Notas fiscais', rota: '/notas-fiscais', icone: FileText, grupo: 'Financeiro e fiscal',
    descricao: 'Documentos que sustentam receitas, compras e tributos.',
    perfis: ['financeiro', 'contador'],
    previsto: { fase: 4, itens: ['Leitura de XML', 'Leitura de PDF e imagem com revisão humana', 'Classificação e rateio editáveis'] },
  },
  {
    id: 'tributario', titulo: 'Tributário', rota: '/tributario', icone: Landmark, grupo: 'Financeiro e fiscal',
    descricao: 'Tributos destacados, recuperados, devidos e pagos, sempre em separado.',
    perfis: ['financeiro', 'contador'],
    previsto: { fase: 5, itens: ['Parâmetros por regime e vigência', 'Validação por contador', 'Calendário de obrigações'] },
  },
  {
    id: 'lucratividade', titulo: 'Lucratividade', rota: '/lucratividade', icone: TrendingUp, grupo: 'Financeiro e fiscal',
    descricao: 'Quais obras e clientes dão lucro e quais consomem a margem.',
    perfis: ['financeiro', 'contador'],
    previsto: { fase: 6, itens: ['Análise por equipe e porte de obra', 'Rateio de despesas operacionais, se aprovado', 'Simulação de preço e margem'] },
  },
  {
    id: 'configuracoes', titulo: 'Configurações', rota: '/configuracoes', icone: Settings, grupo: 'Administração',
    descricao: 'Empresa, equipe, aparência e conexão com o banco de dados.',
    perfis: ['financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'],
    previsto: { fase: 2, itens: ['Categorias de custo', 'Prazos dos alertas', 'Consulta da auditoria'] },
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

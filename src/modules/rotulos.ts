import type { TomSelo } from '@/components/ui/Selo'
import type { TipoAlerta } from '@/domain/calculations/alertas'
import type { SituacaoTitulo } from '@/domain/calculations/financeiro'
import type {
  CategoriaCusto, ChamadoPosObra, Contrato, Garantia, Material, PedidoCompra, PerfilAcesso, RegimeTributario, StatusObra,
  StatusValidacao,
} from '@/domain/types'

type Rotulos<T extends string> = Record<T, { texto: string; tom: TomSelo }>

export const STATUS_OBRA: Rotulos<StatusObra> = {
  planejada: { texto: 'Planejada', tom: 'neutro' },
  em_andamento: { texto: 'Em andamento', tom: 'info' },
  concluida: { texto: 'Concluída', tom: 'positivo' },
  cancelada: { texto: 'Cancelada', tom: 'critico' },
}
export const STATUS_VALIDACAO: Rotulos<StatusValidacao> = {
  pendente: { texto: 'Pendente', tom: 'neutro' },
  em_conferencia: { texto: 'Em conferência', tom: 'alerta' },
  validada: { texto: 'Validada', tom: 'positivo' },
  divergente: { texto: 'Divergente', tom: 'critico' },
}
export const STATUS_CONTRATO: Rotulos<Contrato['status']> = {
  vigente: { texto: 'Vigente', tom: 'info' },
  encerrado: { texto: 'Encerrado', tom: 'positivo' },
  cancelado: { texto: 'Cancelado', tom: 'critico' },
}
export const STATUS_PEDIDO: Rotulos<PedidoCompra['status']> = {
  rascunho: { texto: 'Rascunho', tom: 'neutro' },
  aprovado: { texto: 'Aprovado', tom: 'info' },
  encerrado: { texto: 'Encerrado', tom: 'positivo' },
  cancelado: { texto: 'Cancelado', tom: 'critico' },
}
export const SITUACAO_TITULO: Rotulos<SituacaoTitulo> = {
  quitado: { texto: 'Quitado', tom: 'positivo' },
  a_vencer: { texto: 'A vencer', tom: 'neutro' },
  vencido: { texto: 'Vencido', tom: 'critico' },
}
export const STATUS_CHAMADO: Rotulos<ChamadoPosObra['status']> = {
  aberto: { texto: 'Aberto', tom: 'alerta' },
  em_atendimento: { texto: 'Em atendimento', tom: 'info' },
  resolvido: { texto: 'Resolvido', tom: 'positivo' },
}
export const TIPO_CHAMADO: Record<ChamadoPosObra['tipo'], string> = {
  garantia: 'Garantia', retrabalho: 'Retrabalho', manutencao: 'Manutenção',
}
export const CATEGORIA_CUSTO: Record<CategoriaCusto, string> = {
  materiais: 'Materiais', mao_de_obra: 'Mão de obra', servicos_terceiros: 'Serviços de terceiros',
  logistica: 'Logística', pos_obra: 'Pós-obra',
}
export const CLASSIFICACAO_MATERIAL: Record<Material['classificacao'], string> = {
  gerador: 'Gerador', inversor: 'Inversor', estrutura: 'Estrutura', eletrico: 'Elétrico',
}
export const COBERTURA_GARANTIA: Record<Garantia['cobertura'], string> = {
  instalacao: 'Instalação', inversor: 'Inversor',
}
export const TIPO_ALERTA: Record<TipoAlerta, string> = {
  obra_acima_do_orcamento: 'Obras acima do orçamento',
  obra_com_prejuizo: 'Obras com margem negativa',
  conta_a_vencer: 'Contas vencidas ou a vencer',
  imposto_pendente: 'Impostos pendentes',
  estoque_baixo: 'Materiais com estoque baixo',
  nota_em_conferencia: 'Notas aguardando conferência',
  garantia_a_vencer: 'Garantias perto do fim',
  manutencao_pendente: 'Manutenções pendentes',
}
export const PERFIL_ACESSO: Record<PerfilAcesso, { texto: string; descricao: string }> = {
  proprietario: { texto: 'Proprietário', descricao: 'Tudo, inclusive nomear outros proprietários e administradores.' },
  administrador: { texto: 'Administrador', descricao: 'Tudo, exceto mexer em proprietários e administradores.' },
  financeiro: { texto: 'Financeiro', descricao: 'Resultados, clientes, fornecedores e categorias de custo.' },
  comercial: { texto: 'Comercial', descricao: 'Clientes, propostas e contratos.' },
  gestor_obras: { texto: 'Gestor de obras', descricao: 'Obras, equipes, materiais e fornecedores.' },
  almoxarife: { texto: 'Almoxarife', descricao: 'Materiais e estoque.' },
  instalador: { texto: 'Instalador', descricao: 'Consulta de obras e materiais.' },
  contador: { texto: 'Contador', descricao: 'Consulta de resultados, tributos e cadastros.' },
}
export const REGIME_TRIBUTARIO: Record<RegimeTributario, string> = {
  mei: 'MEI', simples_nacional: 'Simples Nacional', lucro_presumido: 'Lucro Presumido', lucro_real: 'Lucro Real',
}

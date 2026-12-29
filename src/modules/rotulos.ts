import type { TomSelo } from '@/components/ui/Selo'
import type { TipoAlerta } from '@/domain/calculations/alertas'
import type { SituacaoTitulo } from '@/domain/calculations/financeiro'
import type { SituacaoDoFiltro } from '@/domain/calculations/obras'
import type {
  CategoriaCusto, ChamadoPosObra, ClassificacaoCusto, Cliente, Contrato, DestinacaoDaCompra, EtapaObra, Garantia, GrupoDeCusto, Material, PedidoCompra, PerfilAcesso,
  RegimeTributario, SegmentoFornecedor, StatusObra, StatusValidacao, TentativaDeImportacao, TipoContratacao, TipoEstrutura, TipoInteracao, TipoTelhado, TributoFiscal,
  UnidadeMedida,
} from '@/domain/types'

type Rotulos<T extends string> = Record<T, { texto: string; tom: TomSelo }>

export const STATUS_OBRA: Rotulos<StatusObra> = {
  planejada: { texto: 'Planejada', tom: 'neutro' },
  em_andamento: { texto: 'Em andamento', tom: 'info' },
  suspensa: { texto: 'Suspensa', tom: 'alerta' },
  concluida: { texto: 'Concluída', tom: 'positivo' },
  cancelada: { texto: 'Cancelada', tom: 'critico' },
}
export const ETAPA_OBRA: Record<EtapaObra, string> = {
  planejamento: 'Planejamento', projeto: 'Projeto e engenharia', homologacao: 'Homologação', aquisicao: 'Aquisição de materiais',
  aguardando_instalacao: 'Aguardando instalação', em_instalacao: 'Em instalação', comissionamento: 'Comissionamento',
  aguardando_conexao: 'Aguardando conexão', concluida: 'Concluída',
}
export const SITUACAO_DO_FILTRO: Record<SituacaoDoFiltro, string> = {
  em_aberto: 'Em aberto', atrasada: 'Atrasadas', suspensa: 'Suspensas', concluida: 'Concluídas', cancelada: 'Canceladas', arquivada: 'Arquivadas',
}
export const TIPO_ESTRUTURA: Record<TipoEstrutura, string> = {
  mini_trilho: 'Mini trilho', trilho: 'Trilho', inclinada: 'Inclinada (triângulo)', solo: 'Solo', estacionamento: 'Estacionamento',
  rastreador: 'Rastreador solar', outra: 'Outra',
}
export const TIPO_TELHADO: Record<TipoTelhado, string> = {
  ceramico: 'Cerâmico', fibrocimento: 'Fibrocimento', metalico: 'Metálico', laje: 'Laje', sem_telhado: 'Sem telhado', outro: 'Outro',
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
  modulos: 'Módulos fotovoltaicos', inversores: 'Inversores', microinversores: 'Microinversores', estruturas: 'Estruturas de fixação',
  mini_trilhos: 'Mini trilhos', grampos: 'Grampos intermediários e finais', cabos: 'Cabos solares', conectores: 'Conectores MC4',
  disjuntores: 'Disjuntores', dps: 'DPS', string_boxes: 'String boxes', aterramento: 'Aterramento', eletrodutos: 'Eletrodutos',
  ferramentas: 'Ferramentas', diversos: 'Materiais diversos',
}
export const UNIDADE_MEDIDA: Record<UnidadeMedida, string> = {
  un: 'Unidade (un)', pc: 'Peça (pc)', par: 'Par (par)', kit: 'Kit (kit)', cx: 'Caixa (cx)', rl: 'Rolo (rl)', m: 'Metro (m)',
  kg: 'Quilograma (kg)', l: 'Litro (l)',
}
export const TIPO_CLIENTE: Record<Cliente['tipo'], string> = { pessoa_fisica: 'Pessoa física', pessoa_juridica: 'Pessoa jurídica' }
export const SEGMENTO_FORNECEDOR: Record<SegmentoFornecedor, string> = {
  equipamentos: 'Equipamentos fotovoltaicos', estruturas: 'Estruturas de fixação', material_eletrico: 'Material elétrico',
  ferragens: 'Ferragens e consumíveis', ferramentas: 'Ferramentas e EPI', engenharia: 'Engenharia e homologação',
  transporte: 'Transporte e logística', locacao: 'Locação de equipamentos', servicos: 'Outros serviços', outros: 'Outros materiais',
}
export const TIPO_CONTRATACAO: Record<TipoContratacao, string> = {
  proprio: 'Funcionário próprio', autonomo: 'Autônomo', terceirizado: 'Prestador terceirizado',
}
export const TIPO_INTERACAO: Record<TipoInteracao, string> = {
  ligacao: 'Ligação', whatsapp: 'WhatsApp', email: 'E-mail', reuniao: 'Reunião', visita: 'Visita', outro: 'Outro',
}
export const CLASSIFICACAO_CUSTO: Record<ClassificacaoCusto, string> = {
  custo_direto: 'Custo direto', custo_indireto: 'Custo indireto', despesa_fixa: 'Despesa fixa', despesa_variavel: 'Despesa variável',
}
export const GRUPO_CUSTO: Record<GrupoDeCusto, string> = {
  materiais: 'Materiais', mao_de_obra: 'Mão de obra', servicos_terceiros: 'Serviços de terceiros', logistica: 'Logística', pos_obra: 'Pós-obra',
  administrativa: 'Despesas administrativas', comercial: 'Despesas comerciais', veiculos: 'Veículos', tecnologia: 'Tecnologia',
  financeira: 'Despesas financeiras', tributos: 'Tributos',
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
export const DESTINACAO_DA_COMPRA: Record<DestinacaoDaCompra, string> = {
  estoque: 'Estoque', obra: 'Obra específica', uso_consumo: 'Uso e consumo da empresa', imobilizado: 'Equipamento ou ferramenta (imobilizado)', outra: 'Outra',
}
export const RESULTADO_DA_IMPORTACAO: Rotulos<TentativaDeImportacao['resultado']> = {
  importada: { texto: 'Importada', tom: 'positivo' },
  repetida: { texto: 'Já importada', tom: 'neutro' },
  recusada: { texto: 'Recusada', tom: 'critico' },
}
export const TRIBUTO_FISCAL: Record<TributoFiscal, string> = {
  icms: 'ICMS', icms_st: 'ICMS-ST', icms_st_retido: 'ICMS-ST retido antes', icms_desonerado: 'ICMS desonerado', icms_credito_simples: 'Crédito de ICMS do Simples',
  icms_uf_destino: 'ICMS da UF de destino', fcp: 'FCP', fcp_st: 'FCP-ST', fcp_st_retido: 'FCP-ST retido antes', fcp_uf_destino: 'FCP da UF de destino',
  ipi: 'IPI', ii: 'Imposto de Importação', pis: 'PIS', pis_st: 'PIS-ST', cofins: 'Cofins', cofins_st: 'Cofins-ST', is: 'Imposto Seletivo',
  ibs_uf: 'IBS, parte do estado', ibs_municipio: 'IBS, parte do município', ibs: 'IBS, total', cbs: 'CBS',
}

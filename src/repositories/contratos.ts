import type {
  ApontamentoMaoDeObra, ApuracaoTributaria, CategoriaDeCusto, ChamadoPosObra, Cliente, Contrato, DataISO, Despesa,
  Entidade, Equipe, Fornecedor, Funcionario, Garantia, ItemOrcamento, Material, MovimentoEstoque, NotaFiscal, Obra,
  PedidoCompra, TituloFinanceiro, VinculoEmpresa,
} from '@/domain/types'

/** Leitura de uma entidade. A escrita será acrescentada na fase 2.2. */
export interface RepositorioLeitura<T extends Entidade> {
  listar(): Promise<T[]>
  obterPorId(id: string): Promise<T | null>
}

/**
 * Única porta de entrada de dados da aplicação. Uma implementação com Supabase
 * substitui a demonstrativa sem alterar serviços ou páginas.
 */
export interface Repositorios {
  /** Data até a qual os dados são válidos: fixa na demonstração, "hoje" em produção. */
  dataReferencia(): Promise<DataISO>
  clientes: RepositorioLeitura<Cliente>
  contratos: RepositorioLeitura<Contrato>
  obras: RepositorioLeitura<Obra>
  orcamento: RepositorioLeitura<ItemOrcamento>
  fornecedores: RepositorioLeitura<Fornecedor>
  pedidos: RepositorioLeitura<PedidoCompra>
  materiais: RepositorioLeitura<Material>
  movimentos: RepositorioLeitura<MovimentoEstoque>
  equipes: RepositorioLeitura<Equipe>
  apontamentos: RepositorioLeitura<ApontamentoMaoDeObra>
  despesas: RepositorioLeitura<Despesa>
  notas: RepositorioLeitura<NotaFiscal>
  titulos: RepositorioLeitura<TituloFinanceiro>
  apuracoes: RepositorioLeitura<ApuracaoTributaria>
  chamados: RepositorioLeitura<ChamadoPosObra>
  garantias: RepositorioLeitura<Garantia>
}

/** O banco ainda não tem contratos: a obra cadastrada não informa o seu. */
export type ObraCadastrada = Omit<Obra, 'contratoId'>

/** Cadastros que já têm tabela no banco. Os demais entrarão com os seus módulos, até completar `Repositorios`. */
export interface RepositoriosCadastro {
  clientes: RepositorioLeitura<Cliente>
  fornecedores: RepositorioLeitura<Fornecedor>
  materiais: RepositorioLeitura<Material>
  funcionarios: RepositorioLeitura<Funcionario>
  categoriasCusto: RepositorioLeitura<CategoriaDeCusto>
  obras: RepositorioLeitura<ObraCadastrada>
}

/** Porta de entrada multiempresa: primeiro as empresas da pessoa, depois os cadastros de uma delas. */
export interface AcessoEmpresas {
  vinculos(): Promise<VinculoEmpresa[]>
  cadastros(empresaId: string): RepositoriosCadastro
}

/** Banco remoto. Nesta etapa só é possível verificar a comunicação; nenhum dado é lido ou gravado. */
export interface FonteRemota {
  /** Endereço do projeto. Lança `ErroDeConexao` se a configuração não puder ser usada. */
  endereco(): string
  /** O projeto existe, responde e aceita a chave. */
  verificarAcesso(): Promise<void>
  /** A API de dados responde e alcança o banco. Não exige tabela. */
  verificarDados(): Promise<void>
}

import type {
  AndamentoObra, ApontamentoMaoDeObra, ApuracaoTributaria, CategoriaDeCusto, ChamadoPosObra, Cliente, CodigoNoFornecedor, CompraDoMaterial, ConfirmacaoDaNota, ConsultaCadastro, Contrato,
  Convite, ConviteRecebido, DadosEmpresa, DataISO, Despesa, DestinoDaNota, DetalhesObra, Entidade, Equipe, EventoDaObra, FichaCategoria, FichaCliente, FichaFornecedor,
  FichaFuncionario, FichaMaterial, FichaObra, FichaPedido, FiltrosDeNotas, FiltrosDePedidos, Fornecedor, Funcionario, Garantia, Interacao, ItemOrcamento, Material, Membro, MovimentoEstoque,
  NotaDoPedido, NotaFiscal, NotaImportada, NotaNaLista, Obra, PaginaDeCadastro, PedidoCompra, PedidoDetalhado, PedidoNaLista, PerfilAcesso, PreviaDaNota, Registro, Remuneracao, StatusPedido, TentativaDeImportacao,
  TituloFinanceiro, Usuario, VinculoEmpresa,
} from '@/domain/types'

/** Leitura de uma entidade. A escrita dos cadastros fica em `GestaoCadastros`. */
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
  fichasDeObra: FichasDeObra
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

/** Cadastros que já têm tabela no banco. Os demais entrarão com os seus módulos, até completar `Repositorios`. */
export interface RepositoriosCadastro {
  clientes: RepositorioLeitura<Cliente>
  fornecedores: RepositorioLeitura<Fornecedor>
  materiais: RepositorioLeitura<Material>
  funcionarios: RepositorioLeitura<Funcionario>
  categoriasCusto: RepositorioLeitura<CategoriaDeCusto>
  obras: RepositorioLeitura<Obra>
  pedidos: RepositorioLeitura<PedidoCompra>
  fichasDeObra: FichasDeObra
}

/** O que só a página de uma obra precisa ler. */
export interface FichasDeObra {
  obter(id: string): Promise<DetalhesObra | null>
  /** Do mais recente para o mais antigo. */
  historico(id: string): Promise<EventoDaObra[]>
}

/** Gravação de obras. O código nasce no banco, e não há exclusão (RN-01, RN-27). */
export interface GestaoDeObras {
  /** Grava obra, equipe e valores de uma só vez e devolve o id. `envio` identifica o formulário: repetir devolve a mesma obra (RN-36). */
  criar(ficha: FichaObra, envio: string): Promise<string>
  atualizar(id: string, ficha: FichaObra): Promise<void>
  mudarAndamento(id: string, andamento: AndamentoObra): Promise<void>
  arquivar(id: string, arquivada: boolean): Promise<void>
}

/**
 * Consulta e gravação de um cadastro. A lista traz só os campos `K`, para não carregar dado pessoal que a tela não mostra.
 * Não há exclusão: um registro sai de uso pela situação e continua no histórico (RN-22).
 */
export interface RepositorioCadastro<F extends object, K extends keyof F> {
  pagina(consulta: ConsultaCadastro): Promise<PaginaDeCadastro<Registro<Pick<F, K>>>>
  obter(id: string): Promise<Registro<F> | null>
  /** Devolve o id. */
  criar(ficha: F): Promise<string>
  atualizar(id: string, ficha: F): Promise<void>
  alterarSituacao(id: string, ativo: boolean): Promise<void>
}

/** Cadastros de uma empresa, com escrita. O banco confere a permissão em cada chamada (RN-19). */
export interface GestaoCadastros {
  clientes: RepositorioCadastro<FichaCliente, 'nome' | 'nomeFantasia' | 'tipo' | 'documento' | 'telefone' | 'cidade' | 'uf'>
  fornecedores: RepositorioCadastro<FichaFornecedor, 'nome' | 'nomeFantasia' | 'documento' | 'segmento' | 'contato' | 'telefone' | 'cidade' | 'uf'>
  funcionarios: RepositorioCadastro<FichaFuncionario, 'nome' | 'tipoContratacao' | 'funcao' | 'especialidade' | 'telefone'>
  materiais: RepositorioCadastro<FichaMaterial, 'codigo' | 'descricao' | 'classificacao' | 'fabricante' | 'modelo' | 'unidade' | 'estoqueMinimo'>
  categorias: Omit<RepositorioCadastro<FichaCategoria, keyof FichaCategoria>, 'criar'> & {
    /** O código não muda depois: identifica a categoria mesmo se o nome mudar. */
    criar(ficha: FichaCategoria, codigo: string): Promise<string>
  }
  /** Do mais recente para o mais antigo. */
  interacoes(clienteId: string): Promise<Interacao[]>
  registrarInteracao(clienteId: string, interacao: Omit<Interacao, 'id'>): Promise<void>
  /** null enquanto nada foi informado. */
  remuneracao(funcionarioId: string): Promise<Remuneracao | null>
  definirRemuneracao(funcionarioId: string, valores: Remuneracao): Promise<void>
  codigosDoMaterial(materialId: string): Promise<CodigoNoFornecedor[]>
  adicionarCodigo(materialId: string, codigo: Pick<CodigoNoFornecedor, 'fornecedorId' | 'codigo' | 'descricao'>): Promise<void>
  removerCodigo(id: string): Promise<void>
  obras: GestaoDeObras
  notas: RepositorioDeNotas
  pedidos: RepositorioDePedidos
}

/** Notas de compra já importadas. O documento não muda; só a destinação pode ser corrigida (RN-30). */
export interface RepositorioDeNotas {
  /** Da emissão mais recente para a mais antiga. */
  pagina(consulta: { termo: string; filtros: FiltrosDeNotas; pagina: number; porPagina: number }): Promise<PaginaDeCadastro<NotaNaLista>>
  obter(id: string): Promise<NotaImportada | null>
  destinar(id: string, destino: DestinoDaNota): Promise<void>
  /** O XML original, byte a byte. */
  arquivo(id: string): Promise<Blob | null>
  /** Histórico de importações, inclusive recusadas, da mais recente para a mais antiga. */
  tentativas(pagina: number, porPagina: number): Promise<PaginaDeCadastro<TentativaDeImportacao>>
}

export interface RepositorioDePedidos {
  /** Do pedido mais recente para o mais antigo. */
  pagina(consulta: { termo: string; filtros: FiltrosDePedidos; pagina: number; porPagina: number }): Promise<PaginaDeCadastro<PedidoNaLista>>
  obter(id: string): Promise<PedidoDetalhado | null>
  /** Cria e devolve o id. O total é calculado pelo banco. `envio` identifica o formulário: repetir devolve o mesmo pedido (RN-36). */
  criar(ficha: FichaPedido, envio: string): Promise<string>
  /** Altera o rascunho, se ele ainda estiver na versão informada. */
  atualizar(existente: { id: string; versao: number }, ficha: FichaPedido): Promise<void>
  mudar(pedido: { id: string; versao: number }, status: StatusPedido, motivo: string): Promise<void>
  /** `null` desfaz o vínculo. */
  vincularNota(notaId: string, pedidoId: string | null): Promise<void>
  /** Notas de compra do fornecedor que ainda não atendem a nenhum pedido. */
  notasParaVincular(fornecedorId: string): Promise<NotaDoPedido[]>
  /** As compras mais recentes de um material, só de pedidos aprovados ou encerrados. */
  comprasDoMaterial(materialId: string): Promise<CompraDoMaterial[]>
}

/** Leitura do arquivo e gravação da nota, na API em Python. */
export interface LeitorDeNotas {
  /** Lê e confere, sem gravar a nota. */
  analisar(empresaId: string, arquivo: File): Promise<PreviaDaNota>
  /** O arquivo vai de novo e é lido de novo: os valores gravados não dependem do que a tela mostrou. */
  confirmar(empresaId: string, arquivo: File, decisao: ConfirmacaoDaNota): Promise<{ id: string; repetida: boolean }>
}

/** Porta de entrada multiempresa: primeiro as empresas da pessoa, depois os cadastros de uma delas. */
export interface AcessoEmpresas {
  vinculos(): Promise<VinculoEmpresa[]>
  /** Leitura completa, para os indicadores. */
  cadastros(empresaId: string): RepositoriosCadastro
  gestao(empresaId: string): GestaoCadastros
}

/** Verificação da comunicação com o banco remoto. Não lê nem grava dados. */
export interface FonteRemota {
  /** Endereço do projeto. Lança `ErroDeConexao` se a configuração não puder ser usada. */
  endereco(): string
  /** O projeto existe, responde e aceita a chave. */
  verificarAcesso(): Promise<void>
  /** A API de dados responde e alcança o banco. Não exige tabela. */
  verificarDados(): Promise<void>
}

/** Verificação da comunicação com a API em Python. Não grava dados. */
export interface FonteApi {
  /** Lança `ErroDeConexao` se VITE_API_URL não puder ser usada. */
  endereco(): string
  /** A API responde. Não exige sessão. */
  verificarFuncionamento(): Promise<void>
  /** A API reconhece a sessão da pessoa e o vínculo dela com a empresa. */
  verificarAcesso(empresaId: string): Promise<void>
}

/** Conta e sessão da pessoa. Falhas: `ErroDeAcesso` quando recusado, `ErroDeConexao` quando não houve resposta. */
export interface Autenticacao {
  /** Avisa a pessoa atual e cada mudança, inclusive em outra aba. Devolve como parar. */
  observar(aoMudar: (usuario: Usuario | null) => void, aoFalhar: (erro: unknown) => void): () => void
  entrar(email: string, senha: string): Promise<void>
  /** Envia o e-mail de confirmação. Não revela se o endereço já tinha conta. */
  cadastrar(dados: { nome: string; email: string; senha: string }): Promise<void>
  reenviarConfirmacao(email: string): Promise<void>
  pedirNovaSenha(email: string): Promise<void>
  /** Troca o que veio no link do e-mail por uma sessão. */
  usarLink(link: LinkDeEmail): Promise<void>
  definirSenha(senha: string): Promise<void>
  sair(): Promise<void>
}

/** `codigo` só funciona no navegador que fez o pedido; `token` funciona em qualquer um. */
export type LinkDeEmail = { codigo: string } | { token: string; tipo: 'email' | 'recovery' }

/** Escrita e administração de empresas. O banco confere a permissão em cada chamada (RN-19 a RN-21). */
export interface AdministracaoEmpresas {
  /** Cria a empresa com a pessoa autenticada como proprietária e devolve o id. */
  criar(dados: DadosEmpresa): Promise<string>
  obter(empresaId: string): Promise<DadosEmpresa | null>
  atualizar(empresaId: string, dados: DadosEmpresa): Promise<void>
  /** Endereço temporário do arquivo. */
  enderecoDoLogotipo(empresaId: string): Promise<string>
  enviarLogotipo(empresaId: string, arquivo: Blob): Promise<void>
  removerLogotipo(empresaId: string): Promise<void>
  convitesRecebidos(): Promise<ConviteRecebido[]>
  /** Devolve o id da empresa. */
  aceitarConvite(conviteId: string): Promise<string>
  convitesPendentes(empresaId: string): Promise<Convite[]>
  convidar(empresaId: string, email: string, perfil: PerfilAcesso): Promise<void>
  cancelarConvite(conviteId: string): Promise<void>
  membros(empresaId: string): Promise<Membro[]>
  alterarMembro(membroId: string, mudanca: Partial<Pick<Membro, 'perfil' | 'ativo'>>): Promise<void>
}

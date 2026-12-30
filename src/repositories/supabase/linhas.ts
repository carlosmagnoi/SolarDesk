import { milesimos } from '@/domain/calculations/dinheiro'
import type { CategoriaDeCusto, Cliente, Entidade, Fornecedor, Funcionario, Material, Obra, PedidoCompra, PerfilAcesso } from '@/domain/types'

/** Tabela, colunas lidas e conversão de cada linha (`snake_case`) para o domínio. */
export interface Mapeamento<Linha, T extends Entidade> {
  tabela: string
  colunas: string
  converter(linha: Linha): T
}

interface LinhaBase {
  id: string
  empresa_id: string
}
const base = (linha: LinhaBase): Entidade => ({ id: linha.id, empresaId: linha.empresa_id })

interface LinhaCliente extends LinhaBase, Pick<Cliente, 'nome' | 'tipo' | 'cidade' | 'uf'> {}
export const CLIENTES: Mapeamento<LinhaCliente, Cliente> = {
  tabela: 'clientes',
  colunas: 'id, empresa_id, nome, tipo, cidade, uf',
  converter: (linha) => ({ ...base(linha), nome: linha.nome, tipo: linha.tipo, cidade: linha.cidade, uf: linha.uf }),
}

interface LinhaFornecedor extends LinhaBase, Pick<Fornecedor, 'nome' | 'segmento'> {}
export const FORNECEDORES: Mapeamento<LinhaFornecedor, Fornecedor> = {
  tabela: 'fornecedores',
  colunas: 'id, empresa_id, nome, segmento',
  converter: (linha) => ({ ...base(linha), nome: linha.nome, segmento: linha.segmento }),
}

interface LinhaMaterial extends LinhaBase, Pick<Material, 'codigo' | 'descricao' | 'unidade' | 'classificacao'> {
  estoque_minimo: number
}
export const MATERIAIS: Mapeamento<LinhaMaterial, Material> = {
  tabela: 'materiais',
  colunas: 'id, empresa_id, codigo, descricao, unidade, classificacao, estoque_minimo',
  converter: (linha) => ({
    ...base(linha), codigo: linha.codigo, descricao: linha.descricao, unidade: linha.unidade,
    classificacao: linha.classificacao, estoqueMinimo: milesimos(linha.estoque_minimo),
  }),
}

interface LinhaFuncionario extends LinhaBase, Pick<Funcionario, 'nome' | 'funcao'> {}
export const FUNCIONARIOS: Mapeamento<LinhaFuncionario, Funcionario> = {
  tabela: 'funcionarios',
  colunas: 'id, empresa_id, nome, funcao',
  converter: (linha) => ({ ...base(linha), nome: linha.nome, funcao: linha.funcao }),
}

interface LinhaCategoria extends LinhaBase, Pick<CategoriaDeCusto, 'codigo' | 'nome' | 'grupo' | 'natureza' | 'classificacao'> {}
export const CATEGORIAS_CUSTO: Mapeamento<LinhaCategoria, CategoriaDeCusto> = {
  tabela: 'categorias_custo',
  colunas: 'id, empresa_id, codigo, nome, grupo, natureza, classificacao',
  converter: (linha) => ({
    ...base(linha), codigo: linha.codigo, nome: linha.nome, grupo: linha.grupo, natureza: linha.natureza, classificacao: linha.classificacao,
  }),
}

interface LinhaObra extends LinhaBase, Pick<Obra, 'codigo' | 'nome' | 'status' | 'etapa' | 'situacao' | 'arquivada' | 'cidade' | 'uf'> {
  cliente_id: string
  potencia_wp: number
  data_inicio: string
  data_prevista_conclusao: string
  data_conclusao: string | null
}
export const OBRAS: Mapeamento<LinhaObra, Obra> = {
  tabela: 'obras',
  colunas: 'id, empresa_id, codigo, nome, cliente_id, status, etapa, situacao, arquivada, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao, data_conclusao',
  converter: (linha) => ({
    ...base(linha), codigo: linha.codigo, nome: linha.nome, clienteId: linha.cliente_id, contratoId: null, status: linha.status,
    etapa: linha.etapa, situacao: linha.situacao, arquivada: linha.arquivada,
    potenciaWp: linha.potencia_wp, cidade: linha.cidade, uf: linha.uf, dataInicio: linha.data_inicio,
    dataPrevistaConclusao: linha.data_prevista_conclusao, dataConclusao: linha.data_conclusao,
  }),
}

interface LinhaPedido extends LinhaBase, Pick<PedidoCompra, 'numero' | 'categoria' | 'status'> {
  fornecedor_id: string
  obra_id: string | null
  data_pedido: string
  valor_total: PedidoCompra['valor']
}
export const PEDIDOS: Mapeamento<LinhaPedido, PedidoCompra> = {
  tabela: 'pedidos_compra',
  colunas: 'id, empresa_id, numero, fornecedor_id, obra_id, categoria, data_pedido, valor_total, status',
  converter: (linha) => ({
    ...base(linha), numero: linha.numero, fornecedorId: linha.fornecedor_id, obraId: linha.obra_id, categoria: linha.categoria,
    data: linha.data_pedido, valor: linha.valor_total, status: linha.status,
  }),
}

export interface LinhaVinculo {
  empresa_id: string
  perfil: PerfilAcesso
  /** null quando a empresa está suspensa: o banco não a entrega. */
  empresas: { nome: string; logotipo_em: string | null } | null
}

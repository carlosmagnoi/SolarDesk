import { centavos, milesimos } from '@/domain/calculations/dinheiro'
import type { CategoriaDeCusto, Cliente, Entidade, Fornecedor, Funcionario, Material, PerfilAcesso } from '@/domain/types'
import type { ObraCadastrada } from '../contratos'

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

interface LinhaFuncionario extends LinhaBase, Pick<Funcionario, 'nome' | 'funcao'> {
  custo_hora: number | null
}
export const FUNCIONARIOS: Mapeamento<LinhaFuncionario, Funcionario> = {
  tabela: 'funcionarios',
  colunas: 'id, empresa_id, nome, funcao, custo_hora',
  converter: (linha) => ({
    ...base(linha), nome: linha.nome, funcao: linha.funcao,
    custoHora: linha.custo_hora === null ? null : centavos(linha.custo_hora),
  }),
}

interface LinhaCategoria extends LinhaBase, Pick<CategoriaDeCusto, 'codigo' | 'nome' | 'grupo' | 'natureza'> {}
export const CATEGORIAS_CUSTO: Mapeamento<LinhaCategoria, CategoriaDeCusto> = {
  tabela: 'categorias_custo',
  colunas: 'id, empresa_id, codigo, nome, grupo, natureza',
  converter: (linha) => ({ ...base(linha), codigo: linha.codigo, nome: linha.nome, grupo: linha.grupo, natureza: linha.natureza }),
}

interface LinhaObra extends LinhaBase, Pick<ObraCadastrada, 'codigo' | 'nome' | 'status' | 'cidade' | 'uf'> {
  cliente_id: string
  potencia_wp: number
  data_inicio: string
  data_prevista_conclusao: string
  data_conclusao: string | null
}
export const OBRAS: Mapeamento<LinhaObra, ObraCadastrada> = {
  tabela: 'obras',
  colunas: 'id, empresa_id, codigo, nome, cliente_id, status, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao, data_conclusao',
  converter: (linha) => ({
    ...base(linha), codigo: linha.codigo, nome: linha.nome, clienteId: linha.cliente_id, status: linha.status,
    potenciaWp: linha.potencia_wp, cidade: linha.cidade, uf: linha.uf, dataInicio: linha.data_inicio,
    dataPrevistaConclusao: linha.data_prevista_conclusao, dataConclusao: linha.data_conclusao,
  }),
}

export interface LinhaVinculo {
  empresa_id: string
  perfil: PerfilAcesso
  /** null quando a empresa está suspensa: o banco não a entrega. */
  empresas: { nome: string } | null
}

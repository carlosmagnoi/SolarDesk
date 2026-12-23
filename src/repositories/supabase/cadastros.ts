import { palavrasDaBusca } from '@/domain/calculations/cadastros'
import type {
  FichaCategoria, FichaCliente, FichaFornecedor, FichaFuncionario, FichaMaterial, Interacao, Registro, Remuneracao,
} from '@/domain/types'
import type { GestaoCadastros, RepositorioCadastro } from '../contratos'
import { ErroDeConexao } from '../erros'
import { CHAVE_ESTRANGEIRA, criarChamadas, DUPLICADO, RESTRICAO } from './chamadas'
import type { ClienteSupabase } from './cliente'

type Linha = Record<string, unknown>

/** Tabela e coluna de cada campo da ficha. */
interface Cadastro<F extends object, K extends keyof F> {
  tabela: string
  colunas: Record<keyof F, string>
  /** Campos que a lista mostra. */
  lista: readonly K[]
  situacao?: 'ativo' | 'ativa'
  /** Só enviados na criação. */
  fixos?: readonly (keyof F)[]
}

const cadastro = <F extends object>() => <K extends keyof F>(definicao: Cadastro<F, K>) => definicao

const CONTATO = { telefone: 'telefone', whatsapp: 'whatsapp', email: 'email' }
const ENDERECO = { cep: 'cep', endereco: 'endereco', cidade: 'cidade', uf: 'uf' }

const CLIENTES = cadastro<FichaCliente>()({
  tabela: 'clientes',
  colunas: { tipo: 'tipo', nome: 'nome', nomeFantasia: 'nome_fantasia', documento: 'documento', ...CONTATO, ...ENDERECO, observacoes: 'observacoes' },
  lista: ['nome', 'nomeFantasia', 'tipo', 'documento', 'telefone', 'cidade', 'uf'],
})
const FORNECEDORES = cadastro<FichaFornecedor>()({
  tabela: 'fornecedores',
  colunas: {
    nome: 'nome', nomeFantasia: 'nome_fantasia', documento: 'documento', inscricaoEstadual: 'inscricao_estadual', segmento: 'segmento',
    contato: 'contato', ...CONTATO, ...ENDERECO, condicoesPagamento: 'condicoes_pagamento', observacoes: 'observacoes',
  },
  lista: ['nome', 'nomeFantasia', 'documento', 'segmento', 'contato', 'telefone', 'cidade', 'uf'],
})
const FUNCIONARIOS = cadastro<FichaFuncionario>()({
  tabela: 'funcionarios',
  colunas: { nome: 'nome', tipoContratacao: 'tipo_contratacao', funcao: 'funcao', especialidade: 'especialidade', ...CONTATO, observacoes: 'observacoes' },
  lista: ['nome', 'tipoContratacao', 'funcao', 'especialidade', 'telefone'],
})
const MATERIAIS = cadastro<FichaMaterial>()({
  tabela: 'materiais',
  colunas: {
    codigo: 'codigo', descricao: 'descricao', classificacao: 'classificacao', fabricante: 'fabricante', modelo: 'modelo', unidade: 'unidade',
    ncm: 'ncm', especificacoes: 'especificacoes', estoqueMinimo: 'estoque_minimo',
  },
  lista: ['codigo', 'descricao', 'classificacao', 'fabricante', 'modelo', 'unidade', 'estoqueMinimo'],
})
const CATEGORIAS = cadastro<FichaCategoria>()({
  tabela: 'categorias_custo',
  colunas: { nome: 'nome', grupo: 'grupo', classificacao: 'classificacao' },
  lista: ['nome', 'grupo', 'classificacao'],
  situacao: 'ativa',
  fixos: ['grupo'],
})

const COLUNAS_REMUNERACAO: Record<keyof Remuneracao, string> = {
  valorDiaria: 'valor_diaria', valorHora: 'valor_hora', valorModulo: 'valor_modulo', salarioMensal: 'salario_mensal',
  encargos: 'encargos', beneficiosMensais: 'beneficios_mensais',
}

const RECUSAS = { [DUPLICADO]: 'cadastro_repetido', [RESTRICAO]: 'dados_invalidos', [CHAVE_ESTRANGEIRA]: 'registro_indisponivel' } as const
/** A página pedida começa depois do último registro. */
const PAGINA_INEXISTENTE = 'HTTP 416'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** `%`, `_` e `\` têm sentido próprio no LIKE; `*` a API troca por `%`. */
const comoTexto = (palavra: string) => `%${palavra.replace(/\*/g, '').replace(/[\\%_]/g, '\\$&')}%`

const lerCampos = <F extends object, K extends keyof F>(linha: Linha, colunas: Record<keyof F, string>, campos: readonly K[]) =>
  Object.fromEntries(campos.map((campo) => [campo, linha[colunas[campo]] ?? ''])) as Pick<F, K>

/** Consulta e gravação dos cadastros de uma empresa. Quem autoriza cada chamada é o RLS. */
export function criarGestaoSupabase(obterCliente: () => Promise<ClienteSupabase>, empresaId: string): GestaoCadastros {
  const { executar, executarContando, alterarUma } = criarChamadas(obterCliente)

  function repositorio<F extends object, K extends keyof F>({ tabela, colunas, lista, situacao = 'ativo', fixos = [] }: Cadastro<F, K>) {
    const campos = Object.keys(colunas) as (keyof F)[]
    const registro = <C extends keyof F>(linha: Linha, lidos: readonly C[]): Registro<Pick<F, C>> =>
      ({ ...lerCampos(linha, colunas, lidos), id: linha.id as string, ativo: linha[situacao] as boolean })
    const selecao = (lidos: readonly (keyof F)[]) => ['id', situacao, ...lidos.map((campo) => colunas[campo])].join(', ')
    /** Texto vazio vira nulo: o banco distingue "não informado" e aceita vários sem documento. */
    const paraLinha = (ficha: F, enviados: readonly (keyof F)[]) =>
      Object.fromEntries(enviados.map((campo) => [colunas[campo], ficha[campo] === '' ? null : ficha[campo]]))

    const metodos: RepositorioCadastro<F, K> = {
      async pagina(consulta) {
        const { termo, filtros, ordem, crescente, pagina, porPagina } = consulta
        const inicio = (pagina - 1) * porPagina
        try {
          const { linhas, total } = await executarContando<Linha>((cliente, sinal) => {
            let pedido = cliente.from(tabela).select(selecao(lista), { count: 'exact' }).eq('empresa_id', empresaId)
            if (consulta.situacao !== 'todos') pedido = pedido.eq(situacao, consulta.situacao === 'ativos')
            for (const [campo, valor] of Object.entries(filtros)) {
              const coluna: string | undefined = colunas[campo as keyof F]
              if (valor && coluna) pedido = pedido.eq(coluna, valor)
            }
            for (const palavra of palavrasDaBusca(termo)) pedido = pedido.ilike('busca', comoTexto(palavra))
            // Campo que não é da lista não ordena; o id desempata, para nenhum registro mudar de página.
            const coluna = colunas[lista.find((campo) => campo === ordem) ?? lista[0]!]
            return pedido.order(coluna, { ascending: crescente, nullsFirst: false }).order('id').range(inicio, inicio + porPagina - 1).abortSignal(sinal)
          })
          return { itens: linhas.map((linha) => registro(linha, lista)), total, pagina }
        } catch (erro) {
          if (pagina > 1 && erro instanceof ErroDeConexao && erro.detalhe?.startsWith(PAGINA_INEXISTENTE)) return metodos.pagina({ ...consulta, pagina: 1 })
          throw erro
        }
      },
      async obter(id) {
        // Endereço digitado errado: o banco recusaria o pedido em vez de dizer que não existe.
        if (!UUID.test(id)) return null
        const [linha] = await executar<Linha[]>((cliente, sinal) =>
          cliente.from(tabela).select(selecao(campos)).eq('empresa_id', empresaId).eq('id', id).abortSignal(sinal))
        return linha ? (registro(linha, campos) as Registro<F>) : null
      },
      criar: (ficha) => incluir(ficha),
      atualizar: (id, ficha) => alterarUma((cliente, sinal) => cliente.from(tabela)
        .update(paraLinha(ficha, campos.filter((campo) => !fixos.includes(campo)))).eq('empresa_id', empresaId).eq('id', id).select('id').abortSignal(sinal), RECUSAS),
      alterarSituacao: (id, ativo) => alterarUma((cliente, sinal) => cliente.from(tabela)
        .update({ [situacao]: ativo }).eq('empresa_id', empresaId).eq('id', id).select('id').abortSignal(sinal), RECUSAS),
    }
    async function incluir(ficha: F, extras: Linha = {}) {
      const [linha] = await executar<{ id: string }[]>((cliente, sinal) => cliente.from(tabela)
        .insert({ empresa_id: empresaId, ...paraLinha(ficha, campos), ...extras }).select('id').abortSignal(sinal), RECUSAS)
      if (!linha) throw new ErroDeConexao('resposta_inesperada')
      return linha.id
    }
    return { metodos, incluir }
  }

  const categorias = repositorio(CATEGORIAS)
  return {
    clientes: repositorio(CLIENTES).metodos,
    fornecedores: repositorio(FORNECEDORES).metodos,
    funcionarios: repositorio(FUNCIONARIOS).metodos,
    materiais: repositorio(MATERIAIS).metodos,
    categorias: { ...categorias.metodos, criar: (ficha, codigo) => categorias.incluir(ficha, { codigo }) },

    async interacoes(clienteId) {
      const linhas = await executar<(Omit<Interacao, 'ocorridoEm'> & { ocorrido_em: string })[]>((cliente, sinal) => cliente.from('interacoes_cliente')
        .select('id, tipo, descricao, ocorrido_em').eq('empresa_id', empresaId).eq('cliente_id', clienteId)
        .order('ocorrido_em', { ascending: false }).order('criado_em', { ascending: false }).abortSignal(sinal))
      return linhas.map(({ ocorrido_em, ...linha }) => ({ ...linha, ocorridoEm: ocorrido_em }))
    },
    async registrarInteracao(clienteId, { tipo, descricao, ocorridoEm }) {
      await executar((cliente, sinal) => cliente.from('interacoes_cliente')
        .insert({ empresa_id: empresaId, cliente_id: clienteId, tipo, descricao, ocorrido_em: ocorridoEm }).abortSignal(sinal), RECUSAS)
    },

    async remuneracao(funcionarioId) {
      const [linha] = await executar<Linha[]>((cliente, sinal) => cliente.from('remuneracoes')
        .select(Object.values(COLUNAS_REMUNERACAO).join(', ')).eq('empresa_id', empresaId).eq('funcionario_id', funcionarioId).abortSignal(sinal))
      if (!linha) return null
      return Object.fromEntries(Object.entries(COLUNAS_REMUNERACAO).map(([campo, coluna]) => [campo, linha[coluna]])) as unknown as Remuneracao
    },
    async definirRemuneracao(funcionarioId, valores) {
      const linha = Object.fromEntries(Object.entries(COLUNAS_REMUNERACAO).map(([campo, coluna]) => [coluna, valores[campo as keyof Remuneracao]]))
      const alteradas = await executar<unknown[]>((cliente, sinal) => cliente.from('remuneracoes')
        .update(linha).eq('empresa_id', empresaId).eq('funcionario_id', funcionarioId).select('id').abortSignal(sinal), RECUSAS)
      if (alteradas.length > 0) return
      await executar((cliente, sinal) => cliente.from('remuneracoes')
        .insert({ empresa_id: empresaId, funcionario_id: funcionarioId, ...linha }).abortSignal(sinal), RECUSAS)
    },

    async codigosDoMaterial(materialId) {
      const linhas = await executar<{ id: string; fornecedor_id: string; codigo: string; descricao: string | null; fornecedores: { nome: string } | null }[]>(
        (cliente, sinal) => cliente.from('materiais_fornecedores').select('id, fornecedor_id, codigo, descricao, fornecedores (nome)')
          .eq('empresa_id', empresaId).eq('material_id', materialId).order('codigo').abortSignal(sinal))
      return linhas.map((linha) => ({
        id: linha.id, fornecedorId: linha.fornecedor_id, fornecedorNome: linha.fornecedores?.nome ?? '', codigo: linha.codigo, descricao: linha.descricao ?? '',
      }))
    },
    async adicionarCodigo(materialId, { fornecedorId, codigo, descricao }) {
      await executar((cliente, sinal) => cliente.from('materiais_fornecedores')
        .insert({ empresa_id: empresaId, material_id: materialId, fornecedor_id: fornecedorId, codigo, descricao: descricao || null }).abortSignal(sinal), RECUSAS)
    },
    removerCodigo: (id) => alterarUma((cliente, sinal) =>
      cliente.from('materiais_fornecedores').delete().eq('empresa_id', empresaId).eq('id', id).select('id').abortSignal(sinal)),
  }
}

import { palavrasDaBusca, normalizarBusca } from '@/domain/calculations/cadastros'
import type { CodigoNoFornecedor, ConsultaCadastro, FichaCliente, Interacao, Registro, Remuneracao } from '@/domain/types'
import type { GestaoCadastros, RepositorioCadastro } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'

export const FICHA_DE_CLIENTE: FichaCliente = {
  tipo: 'pessoa_fisica', nome: 'Cliente Fictício', nomeFantasia: '', documento: '', telefone: '', whatsapp: '', email: '',
  cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', observacoes: '',
}
export const CLIENTE: Registro<FichaCliente> = { ...FICHA_DE_CLIENTE, id: 'c1', ativo: true }

/** Cadastro em memória, com a mesma semântica do banco: pesquisa, filtros, ordem, páginas e chave única. */
export function cadastroFalso<F extends object, K extends keyof F>(iniciais: Registro<F>[] = [], unico?: keyof F) {
  const itens = [...iniciais]
  let proximo = 1
  const exigirUnico = (ficha: F, exceto?: string) => {
    if (unico && ficha[unico] && itens.some((item) => item.id !== exceto && item[unico] === ficha[unico])) throw new ErroDeAcesso('cadastro_repetido')
  }
  const repositorio: RepositorioCadastro<F, K> = {
    async pagina({ termo, situacao, filtros, ordem, crescente, pagina, porPagina }: ConsultaCadastro) {
      const achados = itens
        .filter((item) => situacao === 'todos' || item.ativo === (situacao === 'ativos'))
        .filter((item) => Object.entries(filtros).every(([campo, valor]) => !valor || item[campo as keyof F] === valor))
        .filter((item) => palavrasDaBusca(termo).every((palavra) => normalizarBusca(Object.values(item).join(' ')).includes(palavra)))
        .sort((a, b) => String(a[ordem as keyof F]).localeCompare(String(b[ordem as keyof F])) * (crescente ? 1 : -1))
      return { itens: achados.slice((pagina - 1) * porPagina, pagina * porPagina), total: achados.length, pagina }
    },
    obter: async (id) => itens.find((item) => item.id === id) ?? null,
    async criar(ficha) {
      exigirUnico(ficha)
      const id = `novo-${proximo++}`
      itens.push({ ...ficha, id, ativo: true })
      return id
    },
    async atualizar(id, ficha) {
      exigirUnico(ficha, id)
      const indice = itens.findIndex((item) => item.id === id)
      itens[indice] = { ...itens[indice]!, ...ficha }
    },
    async alterarSituacao(id, ativo) {
      const indice = itens.findIndex((item) => item.id === id)
      itens[indice] = { ...itens[indice]!, ativo }
    },
  }
  return repositorio
}

export function gestaoFalsa(alterar: Partial<GestaoCadastros> = {}): GestaoCadastros {
  const interacoes: Interacao[] = []
  const valores = new Map<string, Remuneracao>()
  let codigos: CodigoNoFornecedor[] = []
  return {
    clientes: cadastroFalso([], 'documento'),
    fornecedores: cadastroFalso([], 'documento'),
    funcionarios: cadastroFalso(),
    materiais: cadastroFalso([], 'codigo'),
    categorias: cadastroFalso([], 'nome'),
    interacoes: async () => [...interacoes],
    registrarInteracao: async (_, interacao) => { interacoes.unshift({ ...interacao, id: `i${interacoes.length}` }) },
    remuneracao: async (id) => valores.get(id) ?? null,
    definirRemuneracao: async (id, novos) => { valores.set(id, novos) },
    codigosDoMaterial: async () => [...codigos],
    adicionarCodigo: async (_, codigo) => { codigos.push({ ...codigo, id: `c${codigos.length}`, fornecedorNome: 'Fornecedor' }) },
    removerCodigo: async (id) => { codigos = codigos.filter((codigo) => codigo.id !== id) },
    ...alterar,
  }
}

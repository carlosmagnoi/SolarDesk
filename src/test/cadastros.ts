import { palavrasDaBusca, normalizarBusca } from '@/domain/calculations/cadastros'
import { statusDaObra } from '@/domain/calculations/obras'
import type {
  AndamentoObra, CodigoNoFornecedor, ConsultaCadastro, EventoDaObra, FichaCliente, FichaObra, Interacao, Obra, Registro, Remuneracao,
} from '@/domain/types'
import type { FichasDeObra, GestaoCadastros, GestaoDeObras, RepositorioCadastro, RepositorioLeitura } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'
import { pedidosFalsos } from './compras'
import { notasFalsas } from './notas'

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

/** Obras em memória: leitura e gravação sobre os mesmos registros, como no banco. */
export function obrasFalsas() {
  const registros = new Map<string, { ficha: FichaObra; andamento: AndamentoObra; arquivada: boolean; historico: EventoDaObra[] }>()
  const obraDe = (id: string): Obra => {
    const { ficha, andamento: { etapa, situacao, dataConclusao }, arquivada } = registros.get(id)!
    return {
      id, empresaId: 'a', codigo: `OB-2026-${id.slice(1).padStart(3, '0')}`, nome: ficha.nome, clienteId: ficha.clienteId, contratoId: null,
      status: statusDaObra(etapa, situacao), etapa, situacao, arquivada, potenciaWp: ficha.potenciaWp, cidade: ficha.cidade, uf: ficha.uf,
      dataInicio: ficha.dataInicio, dataPrevistaConclusao: ficha.dataPrevistaConclusao, dataConclusao,
    }
  }
  const anotar = (id: string, evento: EventoDaObra) => registros.get(id)!.historico.unshift(evento)
  const novo = () => ({ id: crypto.randomUUID(), em: new Date().toISOString(), autor: 'Pessoa Fictícia' })
  const leitura: RepositorioLeitura<Obra> = {
    listar: async () => [...registros.keys()].map(obraDe),
    obterPorId: async (id) => (registros.has(id) ? obraDe(id) : null),
  }
  const fichas: FichasDeObra = {
    async obter(id) {
      const registro = registros.get(id)
      if (!registro) return null
      const ids = [registro.ficha.responsavelTecnicoId, ...registro.ficha.equipe]
      return {
        ficha: { ...registro.ficha, dataConclusao: registro.andamento.dataConclusao }, motivo: registro.andamento.motivo,
        pessoas: [...new Set(ids)].filter(Boolean).map((pessoa) => ({ id: pessoa, nome: `Pessoa ${pessoa}`, funcao: 'Instalador' })),
      }
    },
    historico: async (id) => [...(registros.get(id)?.historico ?? [])],
  }
  const envios = new Map<string, string>()
  const gestao: GestaoDeObras = {
    async criar(ficha, envio) {
      const gravada = envios.get(envio)
      if (gravada) return gravada
      const id = `o${registros.size + 1}`
      envios.set(envio, id)
      registros.set(id, { ficha, andamento: { etapa: 'planejamento', situacao: 'ativa', motivo: '', dataConclusao: null }, arquivada: false, historico: [] })
      anotar(id, { ...novo(), tipo: 'criacao', para: 'planejamento' })
      return id
    },
    async atualizar(id, ficha) { registros.get(id)!.ficha = ficha },
    async mudarAndamento(id, andamento) {
      const registro = registros.get(id)!
      const { etapa, situacao } = registro.andamento
      registro.andamento = andamento
      if (etapa !== andamento.etapa) anotar(id, { ...novo(), tipo: 'etapa', de: etapa, para: andamento.etapa })
      if (situacao !== andamento.situacao) anotar(id, { ...novo(), tipo: 'situacao', de: situacao, para: andamento.situacao, motivo: andamento.motivo })
    },
    async arquivar(id, arquivada) { registros.get(id)!.arquivada = arquivada },
  }
  return { leitura, fichas, gestao }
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
    obras: obrasFalsas().gestao,
    notas: notasFalsas().notas,
    pedidos: pedidosFalsos().pedidos,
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

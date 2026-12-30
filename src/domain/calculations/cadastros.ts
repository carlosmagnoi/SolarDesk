import type {
  ClassificacaoCusto, FichaCategoria, FichaCliente, FichaFornecedor, FichaFuncionario, FichaMaterial, GrupoDeCusto, Interacao,
  PerfilAcesso, Remuneracao,
} from '../types'
import { cnpjValido, digitoVerificador, emailValido, normalizarCnpj, normalizarEmail } from './acesso'
import { centavos, milesimos, pontosBase } from './dinheiro'

// ---------------------------------------------------------------- Permissões

export type RecursoCadastro =
  | 'clientes' | 'fornecedores' | 'funcionarios' | 'materiais' | 'categorias_custo'
  | 'interacoes_cliente' | 'remuneracoes' | 'materiais_fornecedores' | 'obras' | 'obras_equipe' | 'obras_valores' | 'notas_fiscais'
  | 'pedidos_compra' | 'pedidos_aprovacao'
export type AcaoCadastro = 'ler' | 'criar' | 'atualizar'

const DIRECAO: PerfilAcesso[] = ['proprietario', 'administrador']
const LEITURA_GERAL: PerfilAcesso[] = [...DIRECAO, 'financeiro', 'gestor_obras', 'contador']
const GESTAO_DE_OBRAS: PerfilAcesso[] = [...DIRECAO, 'gestor_obras']
const COMPRAS: PerfilAcesso[] = [...DIRECAO, 'financeiro', 'gestor_obras', 'almoxarife']

/** Espelha a matriz do banco (RN-19), só para não oferecer o que ele recusaria. Um teste compara as duas. */
export const PERMISSOES: Record<RecursoCadastro, Record<AcaoCadastro, PerfilAcesso[]>> = {
  clientes: {
    ler: [...LEITURA_GERAL, 'comercial'], criar: [...DIRECAO, 'financeiro', 'comercial'], atualizar: [...DIRECAO, 'financeiro', 'comercial'],
  },
  fornecedores: { ler: [...LEITURA_GERAL, 'almoxarife'], criar: [...DIRECAO, 'financeiro'], atualizar: [...DIRECAO, 'financeiro'] },
  funcionarios: { ler: LEITURA_GERAL, criar: DIRECAO, atualizar: DIRECAO },
  materiais: {
    ler: [...LEITURA_GERAL, 'comercial', 'almoxarife', 'instalador'], criar: [...DIRECAO, 'almoxarife'], atualizar: [...DIRECAO, 'almoxarife'],
  },
  categorias_custo: { ler: LEITURA_GERAL, criar: [...DIRECAO, 'financeiro'], atualizar: [...DIRECAO, 'financeiro'] },
  interacoes_cliente: { ler: [...DIRECAO, 'financeiro', 'comercial', 'gestor_obras'], criar: [...DIRECAO, 'financeiro', 'comercial'], atualizar: [] },
  remuneracoes: { ler: [...DIRECAO, 'financeiro'], criar: DIRECAO, atualizar: DIRECAO },
  materiais_fornecedores: { ler: [...LEITURA_GERAL, 'almoxarife'], criar: [...DIRECAO, 'almoxarife'], atualizar: [] },
  obras: { ler: [...LEITURA_GERAL, 'comercial', 'almoxarife', 'instalador'], criar: GESTAO_DE_OBRAS, atualizar: GESTAO_DE_OBRAS },
  obras_equipe: { ler: LEITURA_GERAL, criar: GESTAO_DE_OBRAS, atualizar: [] },
  obras_valores: { ler: [...LEITURA_GERAL, 'comercial'], criar: GESTAO_DE_OBRAS, atualizar: GESTAO_DE_OBRAS },
  notas_fiscais: { ler: [...DIRECAO, 'financeiro', 'contador'], criar: [...DIRECAO, 'financeiro'], atualizar: [...DIRECAO, 'financeiro'] },
  pedidos_compra: { ler: [...LEITURA_GERAL, 'almoxarife'], criar: COMPRAS, atualizar: COMPRAS },
  /** Assumir o compromisso em nome da empresa, ou desfazê-lo (RN-33). */
  pedidos_aprovacao: { ler: [], criar: [], atualizar: DIRECAO },
}

export const pode = (perfil: PerfilAcesso, acao: AcaoCadastro, recurso: RecursoCadastro) => PERMISSOES[recurso][acao].includes(perfil)

// ---------------------------------------------------------------- Textos e números digitados

export const soDigitos = (texto: string) => texto.replace(/\D/g, '')

/** Sem acento e em minúsculas, como a coluna `busca` do banco. */
export const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Palavras a procurar. Um documento ou telefone completo digitado com pontuação vira só números, como está gravado. */
export const palavrasDaBusca = (termo: string) => {
  const texto = normalizarBusca(termo)
  if (/^[\d\s().+/-]+$/.test(texto) && soDigitos(texto).length >= 8) return [soDigitos(texto)]
  return texto.split(/\s+/).filter(Boolean)
    // CNPJ alfanumérico com pontuação.
    .map((palavra) => (/^[0-9a-z]{2}\.[0-9a-z]{3}\.[0-9a-z]{3}\/[0-9a-z]{4}-\d{2}$/.test(palavra) ? palavra.replace(/[./-]/g, '') : palavra))
}

/** Confere tamanho e dígitos verificadores. Não diz se o documento existe. */
export function cpfValido(texto: string): boolean {
  const cpf = soDigitos(texto)
  if (cpf.length !== 11 || /^(.)\1+$/.test(cpf)) return false
  const digito = (base: string) => digitoVerificador([...base].reduce((soma, numero, indice) => soma + Number(numero) * (base.length + 1 - indice), 0))
  const primeiro = digito(cpf.slice(0, 9))
  return cpf.endsWith(primeiro + digito(cpf.slice(0, 9) + primeiro))
}

/**
 * Número digitado em português ("1.234,56") para inteiro com `casas` decimais (RN-10).
 * Não passa por ponto flutuante. null = não é um número aceito.
 */
export function lerDecimal(texto: string, casas: number): number | null {
  const limpo = texto.replace(/R\$|%|\s/g, '')
  const partes = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(limpo) ?? /^(\d+)\.(\d{1,2})$/.exec(limpo)
  if (!partes) return null
  const fracao = partes[2] ?? ''
  if (fracao.length > casas) return null
  const valor = Number(partes[1]!.replaceAll('.', '') + fracao.padEnd(casas, '0'))
  return Number.isSafeInteger(valor) ? valor : null
}

/** O inverso, para preencher o campo: 123456 com 2 casas vira "1234,56". */
export function escreverDecimal(valor: number | null, casas: number, minimo = casas): string {
  if (valor === null) return ''
  const texto = String(valor).padStart(casas + 1, '0')
  let fracao = texto.slice(-casas)
  while (fracao.length > minimo && fracao.endsWith('0')) fracao = fracao.slice(0, -1)
  return texto.slice(0, -casas) + (fracao && `,${fracao}`)
}

// ---------------------------------------------------------------- Conferência das fichas

export type Erros<T> = Partial<Record<keyof T, string>>
/** `dados` já sem espaços nas pontas e sem pontuação. Só devem ser gravados se `erros` estiver vazio. */
export interface Conferencia<T, D = T> { dados: D; erros: Erros<T> }

const aparar = <T extends object>(ficha: T): T =>
  Object.fromEntries(Object.entries(ficha).map(([campo, valor]) => [campo, typeof valor === 'string' ? valor.trim() : valor])) as T

interface Contato { telefone: string; whatsapp: string; email: string }
const normalizarContato = ({ telefone, whatsapp, email }: Contato): Contato => ({
  telefone: soDigitos(telefone), whatsapp: soDigitos(whatsapp), email: normalizarEmail(email),
})
function errosDeContato({ telefone, whatsapp, email }: Contato): Erros<Contato> {
  const erros: Erros<Contato> = {}
  if (telefone && !/^\d{10,13}$/.test(telefone)) erros.telefone = 'Informe o telefone com DDD.'
  if (whatsapp && !/^\d{10,13}$/.test(whatsapp)) erros.whatsapp = 'Informe o WhatsApp com DDD.'
  if (email && !emailValido(email)) erros.email = 'Informe um e-mail completo, como contato@empresa.com.br.'
  return erros
}
const erroDeCep = (cep: string) => (cep && cep.length !== 8 ? { cep: 'O CEP tem oito números.' } : {})

export function conferirCliente(ficha: FichaCliente): Conferencia<FichaCliente> {
  const fisica = ficha.tipo === 'pessoa_fisica'
  const aparada = aparar(ficha)
  const dados: FichaCliente = {
    ...aparada, ...normalizarContato(aparada), cep: soDigitos(ficha.cep),
    documento: fisica ? soDigitos(ficha.documento) : normalizarCnpj(ficha.documento),
    nomeFantasia: fisica ? '' : aparada.nomeFantasia,
  }
  const erros: Erros<FichaCliente> = { ...errosDeContato(dados), ...erroDeCep(dados.cep) }
  if (!dados.nome) erros.nome = fisica ? 'Informe o nome.' : 'Informe a razão social.'
  if (ficha.documento.trim() && !(fisica ? cpfValido(dados.documento) : cnpjValido(dados.documento))) {
    erros.documento = `Este ${fisica ? 'CPF' : 'CNPJ'} não é válido. Confira os números.`
  }
  if (!dados.cidade) erros.cidade = 'Informe o município.'
  if (!dados.uf) erros.uf = 'Escolha o estado.'
  return { dados, erros }
}

export function conferirFornecedor(ficha: FichaFornecedor): Conferencia<FichaFornecedor> {
  const aparada = aparar(ficha)
  const dados: FichaFornecedor = {
    ...aparada, ...normalizarContato(aparada), cep: soDigitos(ficha.cep), documento: normalizarCnpj(ficha.documento),
    inscricaoEstadual: aparada.inscricaoEstadual.toUpperCase(),
  }
  const erros: Erros<FichaFornecedor> = { ...errosDeContato(dados), ...erroDeCep(dados.cep) }
  // Produtor rural e autônomo emitem nota com CPF.
  const documentoValido = dados.documento.length === 11 ? cpfValido(dados.documento) : cnpjValido(dados.documento)
  if (!dados.nome) erros.nome = 'Informe a razão social.'
  if (ficha.documento.trim() && !documentoValido) erros.documento = 'Este documento não é válido. Confira os números.'
  if (!dados.segmento) erros.segmento = 'Escolha a categoria.'
  return { dados, erros }
}

export function conferirFuncionario(ficha: FichaFuncionario): Conferencia<FichaFuncionario> {
  const aparada = aparar(ficha)
  const dados: FichaFuncionario = { ...aparada, ...normalizarContato(aparada) }
  const erros: Erros<FichaFuncionario> = errosDeContato(dados)
  if (!dados.nome) erros.nome = 'Informe o nome.'
  if (!dados.funcao) erros.funcao = 'Informe a função.'
  return { dados, erros }
}

/** A ficha como é digitada: a quantidade ainda é texto. */
export type MaterialDigitado = Omit<FichaMaterial, 'estoqueMinimo'> & { estoqueMinimo: string }

export function conferirMaterial(ficha: MaterialDigitado): Conferencia<MaterialDigitado, FichaMaterial> {
  const aparada = aparar(ficha)
  const minimo = aparada.estoqueMinimo ? lerDecimal(aparada.estoqueMinimo, 3) : 0
  const dados: FichaMaterial = {
    ...aparada, codigo: aparada.codigo.toUpperCase(), ncm: soDigitos(ficha.ncm), estoqueMinimo: milesimos(minimo ?? 0),
  }
  const erros: Erros<MaterialDigitado> = {}
  if (!dados.codigo) erros.codigo = 'Informe o código interno.'
  if (!dados.descricao) erros.descricao = 'Informe a descrição.'
  if (!dados.classificacao) erros.classificacao = 'Escolha a categoria.'
  if (aparada.ncm && dados.ncm.length !== 8) erros.ncm = 'O NCM tem oito números.'
  if (minimo === null) erros.estoqueMinimo = 'Informe um número, com até três casas decimais.'
  return { dados, erros }
}

/** Classificações que não contradizem a linha do resultado do grupo (RN-24). */
export const classificacoesDoGrupo = (grupo: GrupoDeCusto | ''): ClassificacaoCusto[] => {
  if (!grupo) return []
  const daObra = ['materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica', 'pos_obra'].includes(grupo)
  return daObra ? ['custo_direto', 'custo_indireto'] : ['despesa_fixa', 'despesa_variavel', 'custo_indireto']
}

export function conferirCategoria(ficha: FichaCategoria): Conferencia<FichaCategoria> {
  const dados = aparar(ficha)
  const erros: Erros<FichaCategoria> = {}
  if (!dados.nome) erros.nome = 'Informe o nome.'
  if (!dados.grupo) erros.grupo = 'Escolha onde a categoria entra no resultado.'
  if (!dados.classificacao || (dados.grupo && !classificacoesDoGrupo(dados.grupo).includes(dados.classificacao))) {
    erros.classificacao = 'Escolha a classificação.'
  }
  return { dados, erros }
}

/** Código estável da categoria, a partir do nome e sem repetir os que já existem. */
export function codigoDaCategoria(nome: string, existentes: readonly string[]): string {
  const base = normalizarBusca(nome).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50)
  const codigo = /^[a-z][a-z0-9_]/.test(base) ? base : `cat_${base}`
  for (let numero = 1; ; numero += 1) {
    const candidato = numero === 1 ? codigo : `${codigo}_${numero}`
    if (!existentes.includes(candidato)) return candidato
  }
}

export type RemuneracaoDigitada = Record<keyof Remuneracao, string>

export function conferirRemuneracao(textos: RemuneracaoDigitada): Conferencia<RemuneracaoDigitada, Remuneracao> {
  const erros: Erros<RemuneracaoDigitada> = {}
  const ler = <T>(campo: keyof Remuneracao, marcar: (valor: number) => T): T | null => {
    if (!textos[campo].trim()) return null
    const valor = lerDecimal(textos[campo], 2)
    if (valor === null) {
      erros[campo] = 'Informe um número com até duas casas, como 1.250,00.'
      return null
    }
    return marcar(valor)
  }
  const dados: Remuneracao = {
    valorDiaria: ler('valorDiaria', centavos), valorHora: ler('valorHora', centavos), valorModulo: ler('valorModulo', centavos),
    salarioMensal: ler('salarioMensal', centavos), encargos: ler('encargos', pontosBase), beneficiosMensais: ler('beneficiosMensais', centavos),
  }
  if (dados.encargos !== null && dados.encargos > 100_000) erros.encargos = 'Os encargos vão até 1.000%.'
  return { dados, erros }
}

export function conferirInteracao(interacao: Omit<Interacao, 'id'>, hoje: string): Conferencia<Omit<Interacao, 'id'>> {
  const dados = aparar(interacao)
  const erros: Erros<Omit<Interacao, 'id'>> = {}
  if (!dados.descricao) erros.descricao = 'Descreva o que aconteceu.'
  if (!dados.ocorridoEm) erros.ocorridoEm = 'Informe a data.'
  else if (dados.ocorridoEm > hoje) erros.ocorridoEm = 'A data não pode ser futura.'
  return { dados, erros }
}

import type { DadosEmpresa, PerfilAcesso } from '../types'

export const PERFIS: PerfilAcesso[] = [
  'proprietario', 'administrador', 'financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador',
]

/** Espelha a matriz do banco (RN-19) só para não oferecer o que ele recusaria. */
export const ehDirecao = (perfil: PerfilAcesso) => perfil === 'proprietario' || perfil === 'administrador'

/** Perfis que alguém pode convidar, alterar ou desativar. */
export const perfisGerenciaveis = (perfil: PerfilAcesso): PerfilAcesso[] =>
  perfil === 'proprietario' ? PERFIS : perfil === 'administrador' ? PERFIS.filter((item) => !ehDirecao(item)) : []

export const normalizarCnpj = (texto: string) => texto.toUpperCase().replace(/[^0-9A-Z]/g, '')

/** Módulo 11, comum a CPF e CNPJ. */
export function digitoVerificador(soma: number): string {
  const resto = soma % 11
  return String(resto < 2 ? 0 : 11 - resto)
}

const PESOS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
function digito(base: string): string {
  const pesos = PESOS.slice(PESOS.length - base.length)
  // Letras valem o código ASCII menos 48, como nos algarismos.
  return digitoVerificador(pesos.reduce((total, peso, indice) => total + peso * (base.charCodeAt(indice) - 48), 0))
}

/** Confere formato e dígitos verificadores, inclusive do CNPJ alfanumérico. Não diz se a empresa existe. */
export function cnpjValido(texto: string): boolean {
  const cnpj = normalizarCnpj(texto)
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false
  const base = cnpj.slice(0, 12)
  const primeiro = digito(base)
  return cnpj.endsWith(primeiro + digito(base + primeiro))
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const normalizarEmail = (texto: string) => texto.trim().toLowerCase()
export const emailValido = (texto: string) => EMAIL.test(texto.trim()) && texto.trim().length <= 254

/** Remove espaços das pontas e pontuação dos códigos. */
export const normalizarEmpresa = (dados: DadosEmpresa): DadosEmpresa => ({
  razaoSocial: dados.razaoSocial.trim(),
  nomeFantasia: dados.nomeFantasia.trim(),
  cnpj: normalizarCnpj(dados.cnpj),
  telefone: dados.telefone.trim(),
  email: normalizarEmail(dados.email),
  cep: dados.cep.replace(/\D/g, ''),
  endereco: dados.endereco.trim(),
  cidade: dados.cidade.trim(),
  uf: dados.uf,
  regimeTributario: dados.regimeTributario,
})

export type ErrosEmpresa = Partial<Record<keyof DadosEmpresa, string>>

/** O que falta corrigir antes de gravar (RN-20). Recebe dados já normalizados. */
export function validarEmpresa(dados: DadosEmpresa): ErrosEmpresa {
  const erros: ErrosEmpresa = {}
  if (!dados.razaoSocial) erros.razaoSocial = 'Informe a razão social.'
  if (!dados.cnpj) erros.cnpj = 'Informe o CNPJ.'
  else if (!cnpjValido(dados.cnpj)) erros.cnpj = 'Este CNPJ não é válido. Confira os números.'
  if (dados.email && !emailValido(dados.email)) erros.email = 'Informe um e-mail completo, como contato@empresa.com.br.'
  if (dados.cep && dados.cep.length !== 8) erros.cep = 'O CEP tem oito números.'
  if (!dados.cidade) erros.cidade = 'Informe o município.'
  if (!dados.uf) erros.uf = 'Escolha o estado.'
  return erros
}

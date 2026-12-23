import { describe, expect, it } from 'vitest'
import type { DadosEmpresa } from '../types'
import { cnpjValido, normalizarEmpresa, perfisGerenciaveis, validarEmpresa } from './acesso'

const dados: DadosEmpresa = {
  razaoSocial: ' Empresa Fictícia ', nomeFantasia: '', cnpj: '12.abc.345/01de-35', telefone: '', email: ' Contato@Exemplo.test ',
  cep: '01000-000', endereco: '', cidade: 'Cidade', uf: 'SP', regimeTributario: '',
}

describe('RN-20: dados da empresa', () => {
  it('confere os dígitos do CNPJ numérico e alfanumérico', () => {
    // Exemplo publicado pela Receita Federal para o formato alfanumérico.
    expect(cnpjValido('12.ABC.345/01DE-35')).toBe(true)
    expect(cnpjValido('12.ABC.345/01DE-36')).toBe(false)
    expect(cnpjValido('11.222.333/0001-81')).toBe(true)
    expect(cnpjValido('11.222.333/0001-80')).toBe(false)
    expect(cnpjValido('00.000.000/0000-00')).toBe(false)
    expect(cnpjValido('123')).toBe(false)
  })

  it('normaliza antes de validar', () => {
    const normalizados = normalizarEmpresa(dados)
    expect(normalizados).toMatchObject({ razaoSocial: 'Empresa Fictícia', cnpj: '12ABC34501DE35', email: 'contato@exemplo.test', cep: '01000000' })
    expect(validarEmpresa(normalizados)).toEqual({})
  })

  it('aponta cada campo a corrigir', () => {
    const erros = validarEmpresa(normalizarEmpresa({ ...dados, razaoSocial: ' ', cnpj: '1', email: 'x', cep: '1', cidade: '', uf: '' }))
    expect(Object.keys(erros).sort()).toEqual(['cep', 'cidade', 'cnpj', 'email', 'razaoSocial', 'uf'])
  })
})

it('RN-19: só o proprietário gerencia a direção', () => {
  expect(perfisGerenciaveis('proprietario')).toHaveLength(8)
  expect(perfisGerenciaveis('administrador')).toHaveLength(6)
  expect(perfisGerenciaveis('administrador')).not.toContain('administrador')
  expect(perfisGerenciaveis('financeiro')).toEqual([])
})

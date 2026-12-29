import { describe, expect, it } from 'vitest'
import type { FichaCategoria, FichaCliente, FichaFornecedor } from '../types'
import {
  classificacoesDoGrupo, codigoDaCategoria, conferirCategoria, conferirCliente, conferirFornecedor, conferirFuncionario, conferirInteracao,
  conferirMaterial, conferirRemuneracao, cpfValido, escreverDecimal, lerDecimal, type MaterialDigitado, palavrasDaBusca, pode,
  type RemuneracaoDigitada,
} from './cadastros'

/** CNPJ do exemplo publicado pela Receita Federal; CPF gerado só para teste. */
const CNPJ = '12.ABC.345/01DE-35'
const CPF = '529.982.247-25'

const cliente: FichaCliente = {
  tipo: 'pessoa_fisica', nome: ' Pessoa Fictícia ', nomeFantasia: '', documento: '', telefone: '', whatsapp: '', email: '',
  cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', observacoes: '',
}
const fornecedor: FichaFornecedor = {
  nome: 'Distribuidora', nomeFantasia: '', documento: '', inscricaoEstadual: 'isento', segmento: 'equipamentos', contato: '', telefone: '', whatsapp: '',
  email: '', cep: '', endereco: '', cidade: '', uf: '', condicoesPagamento: '', observacoes: '',
}
const material: MaterialDigitado = {
  codigo: ' mod-1 ', descricao: 'Módulo', classificacao: 'modulos', fabricante: '', modelo: '', unidade: 'un', ncm: '', especificacoes: '', estoqueMinimo: '',
}
const valores: RemuneracaoDigitada = { valorDiaria: '', valorHora: '', valorModulo: '', salarioMensal: '', encargos: '', beneficiosMensais: '' }

describe('RN-10: números digitados viram inteiros, sem ponto flutuante', () => {
  it.each([
    ['1.234,56', 2, 123_456], ['1234,5', 2, 123_450], ['R$ 1.250', 2, 125_000], ['68,5%', 2, 6_850], ['0,07', 2, 7], ['1,005', 3, 1_005], ['10.50', 2, 1_050],
    // "1.234" é mil duzentos e trinta e quatro, e não 1,234.
    ['1.234', 2, 123_400],
  ])('"%s" com %i casas', (texto, casas, esperado) => expect(lerDecimal(texto, casas)).toBe(esperado))

  it.each(['', 'abc', '1,234', '-5', '1.23,4', '12,', '99999999999999999'])('recusa "%s"', (texto) => expect(lerDecimal(texto, 2)).toBeNull())

  it('escreve de volta o que leu', () => {
    for (const valor of [0, 7, 70, 123_456]) expect(lerDecimal(escreverDecimal(valor, 2), 2)).toBe(valor)
    expect(escreverDecimal(40_500, 3, 0)).toBe('40,5')
    expect(escreverDecimal(40_000, 3, 0)).toBe('40')
    expect(escreverDecimal(null, 2)).toBe('')
  })
})

describe('documentos', () => {
  it.each([[CPF, true], ['52998224725', true], ['529.982.247-26', false], ['111.111.111-11', false], ['123', false]])('CPF %s: %s', (cpf, valido) =>
    expect(cpfValido(cpf)).toBe(valido))

  it('o documento segue o tipo do cliente e é gravado sem pontuação', () => {
    expect(conferirCliente({ ...cliente, documento: CPF })).toMatchObject({ dados: { nome: 'Pessoa Fictícia', documento: '52998224725' }, erros: {} })
    expect(conferirCliente({ ...cliente, documento: CNPJ }).erros.documento).toContain('CPF')
    expect(conferirCliente({ ...cliente, tipo: 'pessoa_juridica', documento: CNPJ })).toMatchObject({ dados: { documento: '12ABC34501DE35' }, erros: {} })
    expect(conferirCliente({ ...cliente, documento: '---' }).erros.documento).toBeDefined()
  })

  it('o fornecedor é identificado por CNPJ, ou por CPF se for pessoa física', () => {
    expect(conferirFornecedor({ ...fornecedor, documento: CNPJ })).toMatchObject({ dados: { documento: '12ABC34501DE35', inscricaoEstadual: 'ISENTO' }, erros: {} })
    expect(conferirFornecedor({ ...fornecedor, documento: CPF }).erros).toEqual({})
    expect(conferirFornecedor({ ...fornecedor, documento: '123.456.789-00' }).erros.documento).toBeDefined()
  })
})

describe('conferência das fichas', () => {
  it('exige só o essencial e normaliza os contatos', () => {
    expect(conferirCliente({ ...cliente, telefone: '(11) 90000-0000', email: ' A@Exemplo.test ', cep: '01000-000' })).toMatchObject({
      dados: { telefone: '11900000000', email: 'a@exemplo.test', cep: '01000000' }, erros: {},
    })
    expect(Object.keys(conferirCliente({ ...cliente, nome: ' ', cidade: '', uf: '', telefone: '123', whatsapp: '9', email: 'x', cep: '1' }).erros).sort())
      .toEqual(['cep', 'cidade', 'email', 'nome', 'telefone', 'uf', 'whatsapp'])
    expect(Object.keys(conferirFornecedor({ ...fornecedor, nome: '', segmento: '' }).erros)).toEqual(['nome', 'segmento'])
    const pessoa = { nome: '', tipoContratacao: 'proprio' as const, funcao: '', especialidade: '', telefone: '', whatsapp: '', email: '', observacoes: '' }
    expect(Object.keys(conferirFuncionario(pessoa).erros)).toEqual(['nome', 'funcao'])
  })

  it('material: código em maiúsculas, NCM com oito números e quantidade em milésimos', () => {
    expect(conferirMaterial({ ...material, ncm: '8541.43.00', estoqueMinimo: '40,5' })).toMatchObject({
      dados: { codigo: 'MOD-1', ncm: '85414300', estoqueMinimo: 40_500 }, erros: {},
    })
    expect(Object.keys(conferirMaterial({ ...material, codigo: '', descricao: '', classificacao: '', ncm: '12', estoqueMinimo: 'x' }).erros).sort())
      .toEqual(['classificacao', 'codigo', 'descricao', 'estoqueMinimo', 'ncm'])
  })

  it('contato com o cliente não pode ter data futura', () => {
    const contato = { tipo: 'visita' as const, descricao: 'Visita técnica', ocorridoEm: '2026-03-10' }
    expect(conferirInteracao(contato, '2026-03-10').erros).toEqual({})
    expect(conferirInteracao(contato, '2026-03-09').erros.ocorridoEm).toBeDefined()
    expect(Object.keys(conferirInteracao({ ...contato, descricao: ' ', ocorridoEm: '' }, '2026-03-10').erros)).toEqual(['descricao', 'ocorridoEm'])
  })
})

describe('RN-23: valores de mão de obra', () => {
  it('vazio é "não informado", e não zero', () => {
    expect(conferirRemuneracao({ ...valores, valorDiaria: '250', encargos: '68,5', valorHora: '0' })).toEqual({
      dados: { valorDiaria: 25_000, valorHora: 0, valorModulo: null, salarioMensal: null, encargos: 6_850, beneficiosMensais: null }, erros: {},
    })
  })
  it('recusa texto e percentual fora do limite', () => {
    expect(Object.keys(conferirRemuneracao({ ...valores, salarioMensal: 'dois mil', encargos: '1.000,01' }).erros)).toEqual(['salarioMensal', 'encargos'])
  })
  it('só direção e financeiro leem, e só a direção altera', () => {
    expect((['proprietario', 'administrador', 'financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'] as const)
      .filter((perfil) => pode(perfil, 'ler', 'remuneracoes'))).toEqual(['proprietario', 'administrador', 'financeiro'])
    expect(pode('financeiro', 'atualizar', 'remuneracoes')).toBe(false)
  })
})

describe('RN-24: a classificação não contradiz a linha do resultado', () => {
  const categoria: FichaCategoria = { nome: 'Guindaste', grupo: 'logistica', classificacao: 'custo_direto' }
  it('grupo da obra aceita custo; grupo da empresa aceita despesa', () => {
    expect(classificacoesDoGrupo('materiais')).toEqual(['custo_direto', 'custo_indireto'])
    expect(classificacoesDoGrupo('financeira')).toEqual(['despesa_fixa', 'despesa_variavel', 'custo_indireto'])
    expect(classificacoesDoGrupo('')).toEqual([])
    expect(conferirCategoria(categoria).erros).toEqual({})
    expect(conferirCategoria({ ...categoria, classificacao: 'despesa_fixa' }).erros.classificacao).toBeDefined()
  })
  it('gera um código estável e sem repetição', () => {
    expect(codigoDaCategoria('Locação de guindaste', [])).toBe('locacao_de_guindaste')
    expect(codigoDaCategoria('Frete', ['frete', 'frete_2'])).toBe('frete_3')
    expect(codigoDaCategoria('4x4', [])).toBe('cat_4x4')
  })
})

describe('pesquisa', () => {
  it.each([
    ['São  João', ['sao', 'joao']], [CPF, ['52998224725']], ['(11) 90000-0000', ['11900000000']], ['12.ABC.345/01DE-35', ['12abc34501de35']],
    ['MOD-585', ['mod-585']], ['  ', []],
  ])('"%s"', (termo, palavras) => expect(palavrasDaBusca(termo)).toEqual(palavras))
})

import { describe, expect, it } from 'vitest'
import { fornecedoresParecidos } from './notas'

describe('RN-25: fornecedor cadastrado sem documento', () => {
  const cadastro = (nome: string, nomeFantasia = '', documento = '') => ({ nome, nomeFantasia, documento })
  const parecidos = (nome: string, nomeFantasia: string | null, ...cadastros: ReturnType<typeof cadastro>[]) => fornecedoresParecidos({ nome, nomeFantasia }, cadastros).map((item) => item.nome)

  it('ignora acento, caixa, forma jurídica e palavras que toda empresa tem', () => {
    expect(parecidos('SOLAR FICTÍCIA COMERCIO DE MATERIAIS LTDA', null, cadastro('Solar Ficticia'), cadastro('Solar Fictícia Materiais S.A.'))).toHaveLength(2)
  })

  it('compara também o nome fantasia, dos dois lados', () => {
    expect(parecidos('Razão Social Um Ltda', 'Fictícia Energia', cadastro('Fictícia Energia'), cadastro('Outra', 'Razão Social Um'))).toEqual(['Fictícia Energia', 'Outra'])
  })

  it('não sugere quem já tem documento, nem quem só divide palavras comuns ou parte do nome', () => {
    expect(parecidos('Solar Fictícia Ltda', null, cadastro('Solar Fictícia', '', '11222333000181'), cadastro('Comércio Ltda'), cadastro('Solar Modelo'), cadastro('', ''))).toEqual([])
  })
})

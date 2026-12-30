import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import type { FichaFornecedor, Obra, PerfilAcesso, PreviaDaNota } from '@/domain/types'
import type { GestaoCadastros } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'
import { acessoFalso, autenticacaoFalsa, cadastrosVazios, PESSOA } from '@/test/acesso'
import { cadastroFalso, gestaoFalsa } from '@/test/cadastros'
import { notasFalsas, PREVIA } from '@/test/notas'
import { renderizar } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const texto = (conteudo: string | RegExp) => screen.findByText(conteudo, {}, ESPERA)
const clicar = async (nome: string | RegExp) => userEvent.click(await screen.findByRole('button', { name: nome }, ESPERA))
const XML = new File(['<NFe/>'], 'nota.xml', { type: 'text/xml' })
const enviar = async (arquivo = XML) => userEvent.upload(await screen.findByLabelText('Arquivo XML da nota', {}, ESPERA), arquivo)

const OBRA = { id: 'o1', empresaId: 'a', codigo: 'OB-2026-001', nome: 'Residência Um', arquivada: false } as Obra

function abrir(caminho: string, { previa = PREVIA, perfil = 'financeiro', gestao = {} }: { previa?: PreviaDaNota; perfil?: PerfilAcesso; gestao?: Partial<GestaoCadastros> } = {}) {
  const falsas = notasFalsas(previa)
  const cadastros = () => ({ ...cadastrosVazios, obras: { listar: async () => [OBRA], obterPorId: async () => OBRA } })
  const acesso = acessoFalso([{ empresaId: 'a', empresaNome: 'Empresa A', perfil, logotipoEm: null }], cadastros, gestaoFalsa({ notas: falsas.notas, ...gestao }))
  return { ...falsas, ...renderizar(`/empresa/a${caminho}`, { autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso, leitorDeNotas: falsas.leitor }) }
}
async function semViolacoes(container: Element) {
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([])
}

describe('importação de nota', () => {
  it('mostra a prévia, exige a conferência e grava só depois de confirmar', async () => {
    const { leitor, router, container } = abrir('/notas-fiscais')
    const confirmar = vi.spyOn(leitor, 'confirmar')
    await texto('Nenhum registro ainda')
    await userEvent.click(screen.getAllByRole('link', { name: 'Importar XML' })[0]!)
    await titulo('Importar nota fiscal')
    await enviar()
    await titulo('Conferir nota 1234')
    expect(confirmar).not.toHaveBeenCalled()
    const produtos = screen.getByRole('table', { name: 'Produtos da nota' })
    expect(produtos).toHaveTextContent('R$ 333,3333333333')
    // RN-31: ausente e zero não se confundem.
    expect(within(produtos).queryByText('Desconto')).not.toBeInTheDocument()
    expect(screen.getByText('Frete').closest('div')).toHaveTextContent('R$ 0,00')
    expect(screen.getByText('Seguro').closest('div')).toHaveTextContent('Não informado')
    expect(screen.getByText(/Informados com valor zero: IPI/)).toBeInTheDocument()
    await clicar(/Tributos por produto/)
    expect(await screen.findByRole('table', { name: 'Tributos do item 1' })).toHaveTextContent('18%')
    await semViolacoes(container)

    await clicar('Cadastrar fornecedor e importar')
    await texto('Escolha a categoria para cadastrar o fornecedor.')
    expect(screen.getByLabelText('Categoria de fornecimento')).toHaveFocus()
    await userEvent.selectOptions(screen.getByLabelText('Categoria de fornecimento'), 'equipamentos')
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'obra')
    await clicar('Cadastrar fornecedor e importar')
    await texto('Escolha a obra.')
    expect(confirmar).not.toHaveBeenCalled()
    await userEvent.selectOptions(screen.getByLabelText('Obra'), 'o1')
    await clicar('Cadastrar fornecedor e importar')

    await titulo('Nota 1234')
    expect(screen.getByText('Nota importada')).toBeInTheDocument()
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('a', XML, { destinacao: 'obra', obraId: 'o1', cadastrarFornecedor: 'equipamentos' })
    await waitFor(() => expect(router.state.location.state).toBeNull())
    await semViolacoes(container)

    await clicar('Corrigir')
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'estoque')
    await userEvent.selectOptions(screen.getByLabelText('Obra (opcional)'), '')
    await clicar('Salvar destinação')
    await texto('Destinação corrigida')
    await texto('Sem obra')

    await userEvent.click(screen.getByRole('link', { name: 'Notas fiscais', current: false }))
    expect(await screen.findByRole('table', { name: 'Notas importadas' }, ESPERA)).toHaveTextContent('Distribuidora Fictícia Ltda')
    await userEvent.click(screen.getByRole('link', { name: 'Histórico' }))
    expect(await screen.findByRole('table', { name: 'Histórico de importações' }, ESPERA)).toHaveTextContent('nota.xml')
  }, 20_000)

  it('RN-13: nota repetida leva à gravada e não oferece confirmar', async () => {
    abrir('/notas-fiscais/importar', { previa: { ...PREVIA, notaExistente: 'n9' } })
    await enviar()
    await texto('Esta nota já foi importada')
    expect(screen.getByRole('link', { name: 'Abrir a nota gravada' })).toHaveAttribute('href', '/empresa/a/notas-fiscais/n9')
    expect(screen.queryByRole('button', { name: /importa/i })).not.toBeInTheDocument()
  })

  it('fornecedor reconhecido dispensa a categoria', async () => {
    const { leitor } = abrir('/notas-fiscais/importar', { previa: { ...PREVIA, fornecedor: { id: 'f1', nome: 'Distribuidora', ativo: true } } })
    const confirmar = vi.spyOn(leitor, 'confirmar')
    await enviar()
    await texto('Reconhecido pelo documento do emitente.')
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'estoque')
    await clicar('Confirmar importação')
    await titulo('Nota 1234')
    expect(confirmar).toHaveBeenCalledWith('a', XML, { destinacao: 'estoque', obraId: null, cadastrarFornecedor: null })
  })

  it('RN-25: completa o cadastro sem CNPJ em vez de criar outro', async () => {
    const vazia: FichaFornecedor = {
      nome: '', nomeFantasia: '', documento: '', inscricaoEstadual: '', segmento: 'equipamentos', contato: 'Fulano', telefone: '', whatsapp: '', email: '', cep: '', endereco: '', cidade: '', uf: '', condicoesPagamento: '', observacoes: '',
    }
    const fornecedores = cadastroFalso([
      { ...vazia, id: 'f7', ativo: true, nome: 'DISTRIBUIDORA FICTICIA' }, { ...vazia, id: 'f8', ativo: true, nome: 'Outra Loja' },
      { ...vazia, id: 'f9', ativo: true, nome: 'Distribuidora Fictícia Ltda', documento: '11222333000181' },
    ], 'documento') as GestaoCadastros['fornecedores']
    const { leitor, container } = abrir('/notas-fiscais/importar', { gestao: { fornecedores } })
    vi.spyOn(leitor, 'analisar').mockImplementation(async () => {
      const { itens } = await fornecedores.pagina({ termo: '', situacao: 'todos', filtros: { documento: PREVIA.nota.emitente.documento! }, ordem: 'nome', crescente: true, pagina: 1, porPagina: 1 })
      return { ...PREVIA, fornecedor: itens[0] ? { id: itens[0].id, nome: itens[0].nome, ativo: true } : null }
    })
    const confirmar = vi.spyOn(leitor, 'confirmar')
    await enviar()
    const parecidos = await screen.findByRole('list', { name: 'Cadastros parecidos' }, ESPERA)
    // Só o parecido e sem documento.
    expect(within(parecidos).getAllByRole('listitem')).toHaveLength(1)
    await semViolacoes(container)
    await clicar('Usar DISTRIBUIDORA FICTICIA e completar o CNPJ')
    await texto('Reconhecido pelo documento do emitente.')
    expect(await fornecedores.obter('f7')).toMatchObject({ documento: 'TESTE000000161', contato: 'Fulano', nome: 'DISTRIBUIDORA FICTICIA' })
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'estoque')
    await clicar('Confirmar importação')
    await titulo('Nota 1234')
    expect(confirmar).toHaveBeenCalledWith('a', XML, { destinacao: 'estoque', obraId: null, cadastrarFornecedor: null })
  })

  it('RN-31: avisa quando o total da nota não fecha', async () => {
    abrir('/notas-fiscais/importar', { previa: { ...PREVIA, nota: { ...PREVIA.nota, avisos: ['total_divergente'] } } })
    await enviar()
    await texto('O total da nota não fecha')
  })

  it('RN-32: mostra os avisos da leitura e não promete autenticidade', async () => {
    abrir('/notas-fiscais/importar', { previa: { ...PREVIA, nota: { ...PREVIA.nota, avisos: ['homologacao', 'destinatario_diferente', 'codigo_novo'] } } })
    await enviar()
    await texto('Nota de teste, sem valor fiscal')
    expect(screen.getByText('O destinatário não é esta empresa')).toBeInTheDocument()
    expect(screen.getByText(/não consultou a SEFAZ/)).toBeInTheDocument()
  })

  it('explica a recusa e deixa escolher outro arquivo', async () => {
    const { leitor } = abrir('/notas-fiscais/importar')
    const analisar = vi.spyOn(leitor, 'analisar').mockRejectedValueOnce(new ErroDeAcesso('nao_e_nfe'))
    await enviar(new File([new Uint8Array(1024 * 1024 + 1)], 'grande.xml', { type: 'text/xml' }))
    await texto(/passa do limite de 1 MB/)
    expect(analisar).not.toHaveBeenCalled()
    await enviar()
    await texto(/Este XML não é de uma NF-e/)
    await enviar()
    await titulo('Conferir nota 1234')
  })

  it('contador consulta, mas não importa; instalador nem vê o módulo', async () => {
    const contador = abrir('/notas-fiscais/importar', { perfil: 'contador' })
    await texto('A importação não faz parte do seu perfil nesta empresa.')
    contador.unmount()
    const lista = abrir('/notas-fiscais', { perfil: 'contador' })
    await titulo('Notas fiscais')
    expect(screen.queryByRole('link', { name: 'Importar XML' })).not.toBeInTheDocument()
    lista.unmount()
    abrir('/notas-fiscais/n1', { perfil: 'instalador' })
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), ESPERA)
    expect(screen.queryByText('Nota não encontrada')).not.toBeInTheDocument()
  })
})

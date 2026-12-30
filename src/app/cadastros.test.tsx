import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import type { FichaCliente, PerfilAcesso, Registro } from '@/domain/types'
import type { GestaoCadastros } from '@/repositories/contratos'
import { ErroDeConexao } from '@/repositories/erros'
import { acessoFalso, autenticacaoFalsa, cadastrosVazios, PESSOA } from '@/test/acesso'
import { cadastroFalso, CLIENTE, gestaoFalsa } from '@/test/cadastros'
import { renderizar } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const texto = (conteudo: string) => screen.findByText(conteudo, {}, ESPERA)
const clicar = (nome: string) => userEvent.click(screen.getByRole('button', { name: nome }))
const preencher = async (campos: Record<string, string>) => {
  for (const [rotulo, valor] of Object.entries(campos)) {
    const campo = screen.getByLabelText(new RegExp(`^${rotulo}( \\(opcional\\))?$`))
    await userEvent.clear(campo)
    await userEvent.type(campo, valor)
  }
}
const escolher = (rotulo: string, opcao: string) => userEvent.selectOptions(screen.getByLabelText(rotulo), opcao)

function abrir(caminho: string, gestao: GestaoCadastros = gestaoFalsa(), perfil: PerfilAcesso = 'proprietario') {
  const acesso = acessoFalso([{ empresaId: 'a', empresaNome: 'Empresa A', perfil, logotipoEm: null }], () => cadastrosVazios, gestao)
  return renderizar(`/empresa/a${caminho}`, { autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso })
}
const clientes = (...itens: Partial<Registro<FichaCliente>>[]) =>
  cadastroFalso(itens.map((item, indice): Registro<FichaCliente> => ({ ...CLIENTE, id: `c${indice}`, ...item })), 'documento')

describe('ciclo de um cadastro', () => {
  it('cria, consulta, edita, inativa e reativa um cliente', async () => {
    const gestao = gestaoFalsa()
    const { router } = abrir('/clientes', gestao)
    await texto('Nenhum registro ainda')
    await userEvent.click(screen.getAllByRole('link', { name: 'Novo cliente' })[0]!)
    await titulo('Novo cliente')
    await preencher({ 'Nome completo': 'Pessoa Um', CPF: '529.982.247-25', 'Município': 'Cidade' })
    await escolher('Estado', 'SP')
    await clicar('Cadastrar cliente')
    await titulo('Pessoa Um')
    expect(screen.getByText('Cadastro criado')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/empresa/a/clientes/novo-1')
    // Consumido: recarregar a página não o mostra de novo.
    await waitFor(() => expect(router.state.location.state).toBeNull())

    await preencher({ 'Endereço': 'Rua Fictícia, 10' })
    await clicar('Salvar alterações')
    await texto('Alterações salvas')
    expect(await gestao.clientes.obter('novo-1')).toMatchObject({ endereco: 'Rua Fictícia, 10', documento: '52998224725' })

    await clicar('Inativar')
    expect((await gestao.clientes.obter('novo-1'))?.ativo).toBe(true)
    await clicar('Confirmar')
    await texto('Cadastro inativado')
    expect((await gestao.clientes.obter('novo-1'))?.ativo).toBe(false)
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Clientes' }))
    await texto('Nenhum registro ainda')
    await escolher('Situação', 'inativos')
    await userEvent.click(await screen.findByRole('link', { name: 'Pessoa Um' }, ESPERA))
    await titulo('Pessoa Um')
    await clicar('Reativar')
    await texto('Cadastro reativado')
  }, 20_000)

  it('mostra o que falta e leva ao primeiro campo com erro, sem gravar', async () => {
    const gestao = gestaoFalsa()
    const criar = vi.spyOn(gestao.clientes, 'criar')
    abrir('/clientes/novo', gestao)
    await titulo('Novo cliente')
    await preencher({ CPF: '111.111.111-12' })
    await clicar('Cadastrar cliente')
    expect(await texto('Informe o nome.')).toBeInTheDocument()
    expect(screen.getByText('Este CPF não é válido. Confira os números.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome completo')).toHaveFocus()
    expect(criar).not.toHaveBeenCalled()
  })

  it('documento repetido é recusado, e o que foi digitado continua na tela', async () => {
    abrir('/clientes/novo', gestaoFalsa({ clientes: clientes({ documento: '52998224725' }) }))
    await titulo('Novo cliente')
    await preencher({ 'Nome completo': 'Outra', CPF: '52998224725', 'Município': 'Cidade' })
    await escolher('Estado', 'SP')
    await clicar('Cadastrar cliente')
    expect(await screen.findByRole('alert', {}, ESPERA)).toHaveTextContent('Já existe um registro')
    expect(screen.getByLabelText('Nome completo')).toHaveValue('Outra')
  })

  it('registra o histórico do cliente', async () => {
    abrir('/clientes/c0', gestaoFalsa({ clientes: clientes({}) }))
    await texto('Nenhum contato registrado')
    await preencher({ 'O que aconteceu': 'Pediu orçamento.' })
    await clicar('Registrar contato')
    expect(within(await screen.findByRole('list', { name: 'Contatos com o cliente' }, ESPERA)).getByText('Pediu orçamento.')).toBeInTheDocument()
    expect(screen.getByLabelText('O que aconteceu')).toHaveValue('')
  })

  it('RN-23: grava valores de mão de obra em centavos', async () => {
    const gestao = gestaoFalsa()
    abrir('/mao-de-obra/pessoas/novo', gestao)
    await titulo('Nova pessoa')
    await preencher({ Nome: 'Instalador', 'Função': 'Instalador' })
    await clicar('Cadastrar pessoa')
    await screen.findByRole('button', { name: 'Salvar valores' }, ESPERA)
    await preencher({ 'Valor da diária \\(R\\$\\)': '250,50' })
    await clicar('Salvar valores')
    await texto('Valores salvos')
    expect(await gestao.remuneracao('novo-1')).toMatchObject({ valorDiaria: 25_050, salarioMensal: null })
  })
})

describe('lista', () => {
  it('pesquisa sem acento, pagina e ordena, sem pôr o termo no endereço', async () => {
    const gestao = gestaoFalsa({ clientes: clientes({ nome: 'Águeda' }, ...Array.from({ length: 24 }, (_, n) => ({ nome: `Cliente ${String(n + 10)}` }))) })
    const { router } = abrir('/clientes', gestao)
    await texto('1 a 20 de 25')
    await clicar('Próxima')
    await texto('21 a 25 de 25')
    expect(router.state.location.search).toBe('?pagina=2')
    const cabecalho = screen.getByRole('columnheader', { name: 'Cliente' })
    expect(cabecalho).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(within(cabecalho).getByRole('button'))
    await texto('1 a 20 de 25')
    expect(screen.getByRole('columnheader', { name: 'Cliente' })).toHaveAttribute('aria-sort', 'descending')
    await userEvent.type(screen.getByLabelText('Pesquisar'), 'agueda')
    await texto('1 a 1 de 1')
    expect(screen.getByRole('link', { name: 'Águeda' })).toBeInTheDocument()
    expect(router.state.location.search).not.toContain('agueda')
    await userEvent.type(screen.getByLabelText('Pesquisar'), 'zzz')
    await texto('Nada encontrado com estes filtros')
    await clicar('Limpar filtros')
    await texto('1 a 20 de 25')
  })

  it('falha de rede oferece tentar de novo', async () => {
    const cadastro = clientes({})
    const pagina = vi.fn(cadastro.pagina).mockRejectedValueOnce(new ErroDeConexao('sem_rede'))
    abrir('/clientes', gestaoFalsa({ clientes: { ...cadastro, pagina } }))
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }, ESPERA))
    expect(await screen.findByRole('link', { name: 'Cliente Fictício' }, ESPERA)).toBeInTheDocument()
  })
})

describe('RN-19: o perfil decide o que aparece', () => {
  it('quem só consulta não cria, não edita e não inativa', async () => {
    const gestao = gestaoFalsa({ clientes: clientes({}) })
    const { unmount } = abrir('/clientes/c0', gestao, 'contador')
    await titulo('Cliente Fictício')
    expect(screen.getByLabelText('Nome completo')).toBeDisabled()
    for (const nome of ['Salvar alterações', 'Inativar', 'Registrar contato']) expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument()
    unmount()
    abrir('/clientes/novo', gestao, 'contador')
    await texto('Sem acesso')
  })

  it('RN-23: gestor de obras vê a pessoa, e a tela nem pede os valores', async () => {
    const gestao = gestaoFalsa()
    const pessoa = await gestao.funcionarios.criar({ nome: 'Instalador', tipoContratacao: 'proprio', funcao: 'Instalador', especialidade: '', telefone: '', whatsapp: '', email: '', observacoes: '' })
    const remuneracao = vi.spyOn(gestao, 'remuneracao')
    abrir(`/mao-de-obra/pessoas/${pessoa}`, gestao, 'gestor_obras')
    await titulo('Instalador')
    expect(screen.queryByText('Valores')).not.toBeInTheDocument()
    expect(remuneracao).not.toHaveBeenCalled()
  })
})

describe('primeiros passos', () => {
  it('marca o que já foi cadastrado e mantém o link do que falta', async () => {
    abrir('', gestaoFalsa({ clientes: clientes({ ativo: false }) }))
    await texto('Primeiros passos')
    expect(screen.getByText('Cadastrar o primeiro cliente')).toHaveTextContent('concluído')
    expect(screen.getByText('Cadastrar o primeiro fornecedor')).toHaveTextContent('a fazer')
    expect(screen.queryByRole('link', { name: 'Cadastrar o primeiro cliente: abrir' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cadastrar o primeiro fornecedor: abrir' })).toHaveAttribute('href', '/empresa/a/compras?secao=fornecedores')
  })
})

describe('todas as telas', () => {
  it.each([
    ['/clientes/novo', 'Novo cliente', 'Clientes'], ['/compras/fornecedores/novo', 'Novo fornecedor', 'Compras e fornecedores'],
    ['/mao-de-obra/pessoas/novo', 'Nova pessoa', 'Mão de obra'], ['/estoque/materiais/novo', 'Novo material', 'Materiais e estoque'],
    ['/configuracoes/categorias/novo', 'Nova categoria', 'Categorias de custo'],
  ])('%s é acessível e volta para a lista', async (caminho, nome, lista) => {
    const { container } = abrir(caminho)
    await titulo(nome)
    expect((await axe.run(container)).violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: lista }))
    await titulo(lista)
    await texto('Nenhum registro ainda')
    expect((await axe.run(container)).violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  })

  it('a demonstração não tem cadastro', async () => {
    renderizar('/demo/clientes')
    await titulo('Clientes')
    expect(screen.queryByRole('link', { name: 'Novo cliente' })).not.toBeInTheDocument()
  })
})

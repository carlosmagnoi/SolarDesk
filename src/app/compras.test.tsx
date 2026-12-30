import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { centavos, milesimos } from '@/domain/calculations/dinheiro'
import type { FichaFornecedor, FichaMaterial, FichaObra, FichaPedido, NotaDoPedido, PerfilAcesso, StatusPedido } from '@/domain/types'
import { ErroDeConexao } from '@/repositories/erros'
import { acessoFalso, autenticacaoFalsa, cadastrosVazios, PESSOA } from '@/test/acesso'
import { cadastroFalso, gestaoFalsa, obrasFalsas } from '@/test/cadastros'
import { pedidosFalsos } from '@/test/compras'
import { renderizar } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const texto = (conteudo: string | RegExp) => screen.findByText(conteudo, {}, ESPERA)
const clicar = async (nome: string | RegExp) => userEvent.click(await screen.findByRole('button', { name: nome }, ESPERA))
const link = async (nome: string | RegExp) => userEvent.click((await screen.findAllByRole('link', { name: nome }, ESPERA))[0]!)
async function semViolacoes(container: Element) {
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([])
}

const FICHA_DE_OBRA: FichaObra = {
  nome: 'Residência Um', clienteId: 'c1', cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', responsavelTecnicoId: '', responsavelComercialId: '', equipe: [],
  potenciaWp: 5850, modulos: null, inversorModelo: '', inversores: null, estrutura: 'solo', telhado: '', valorContrato: null, custoEstimado: centavos(50_000),
  dataInicio: '2026-01-10', dataPrevistaConclusao: '2099-02-10', dataConclusao: null, observacoes: '',
}
const FICHA: FichaPedido = {
  fornecedorId: 'f1', destinacao: 'obra', obraId: 'o1', categoria: 'materiais', dataPedido: '2026-03-01', previsaoEntrega: '2026-03-05', condicoesPagamento: '', observacoes: '',
  valorFrete: centavos(0), valorOutras: centavos(0), valorDesconto: centavos(0), itens: [{ materialId: 'm1', descricao: 'Cabo solar', unidade: 'm', quantidade: milesimos(100_000), valorUnitario: centavos(650) }],
}
const NOTA: NotaDoPedido = { id: 'n1', numero: '9001', emissao: '2026-03-10', valorTotal: centavos(40_000), ambiente: 'producao', destinacao: 'obra', obraId: 'o1' }

async function abrir(caminho: string, { perfil = 'proprietario', pedidos: iniciais = [], nota = NOTA }: { perfil?: PerfilAcesso; pedidos?: StatusPedido[]; nota?: NotaDoPedido } = {}) {
  const falsos = pedidosFalsos({ notas: [nota] })
  for (const status of iniciais) {
    const id = await falsos.pedidos.criar(FICHA, crypto.randomUUID())
    if (status !== 'rascunho') await falsos.pedidos.mudar({ id, versao: 1 }, status, 'Motivo')
  }
  const obras = obrasFalsas()
  await obras.gestao.criar(FICHA_DE_OBRA, 'e1')
  const fornecedor = (id: string, nome: string, ativo: boolean) => ({ id, ativo, nome, nomeFantasia: '', documento: '', inscricaoEstadual: '', segmento: 'material_eletrico', contato: '', telefone: '', whatsapp: '', email: '', cep: '', endereco: '', cidade: '', uf: '', condicoesPagamento: '', observacoes: '' }) as FichaFornecedor & { id: string; ativo: boolean }
  const material = { id: 'm1', ativo: true, codigo: 'CB-6', descricao: 'Cabo solar 6 mm²', classificacao: 'cabos', fabricante: '', modelo: '', unidade: 'm', ncm: '', especificacoes: '', estoqueMinimo: milesimos(0) } as FichaMaterial & { id: string; ativo: boolean }
  const gestao = gestaoFalsa({
    pedidos: falsos.pedidos, obras: obras.gestao, materiais: cadastroFalso([material]), fornecedores: cadastroFalso([fornecedor('f1', 'Fornecedor f1', true), fornecedor('f2', 'Parado', false)]),
  })
  const cadastros = () => ({ ...cadastrosVazios, obras: obras.leitura, fichasDeObra: obras.fichas, pedidos: falsos.leitura })
  const acesso = acessoFalso([{ empresaId: 'a', empresaNome: 'Empresa A', perfil, logotipoEm: null }], cadastros, gestao)
  return { ...falsos, ...renderizar(`/empresa/a${caminho}`, { autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso }) }
}

describe('pedido de compra', () => {
  it('cria o rascunho, edita, aprova, confere a nota e encerra', async () => {
    const { pedidos, router, container } = await abrir('/compras')
    await texto('Nenhum registro ainda')
    await link('Novo pedido')
    await titulo('Novo pedido')
    const fornecedor = await screen.findByLabelText('Fornecedor', {}, ESPERA)
    // RN-22: o inativo não entra em pedido novo.
    expect(within(fornecedor).queryByText(/Parado/)).not.toBeInTheDocument()
    await clicar('Criar rascunho')
    expect(await texto('Escolha o fornecedor.')).toBeInTheDocument()
    expect(fornecedor).toHaveFocus()
    await userEvent.selectOptions(fornecedor, 'f1')
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'obra')
    await userEvent.selectOptions(screen.getByLabelText('Obra'), 'o1')

    const primeiro = within(screen.getByRole('group', { name: 'Item 1' }))
    await userEvent.selectOptions(primeiro.getByLabelText('Material do catálogo (opcional)'), 'm1')
    expect(primeiro.getByLabelText('Descrição')).toHaveValue('Cabo solar 6 mm²')
    expect(primeiro.getByLabelText('Unidade')).toHaveAttribute('readonly')
    await userEvent.type(primeiro.getByLabelText('Quantidade'), '100')
    await userEvent.type(primeiro.getByLabelText('Preço unitário (R$)'), '6,50')
    await clicar('Adicionar item')
    const segundo = within(screen.getByRole('group', { name: 'Item 2' }))
    expect(segundo.getByLabelText('Material do catálogo (opcional)')).toHaveFocus()
    expect(screen.getByRole('group', { name: 'Total do pedido' })).toHaveTextContent('Total até aquiR$ 650,00')
    await clicar('Criar rascunho')
    expect(await texto('Descreva o item.')).toBeInTheDocument()
    expect(segundo.getByLabelText('Descrição')).toHaveFocus()
    await userEvent.type(segundo.getByLabelText('Descrição'), 'Conector')
    expect(screen.queryByText('Descreva o item.')).not.toBeInTheDocument()
    await clicar('Remover item 2')
    expect(screen.getByRole('button', { name: 'Adicionar item' })).toHaveFocus()
    await userEvent.type(screen.getByLabelText(/^Frete/), '50')
    expect(screen.getByRole('group', { name: 'Total do pedido' })).toHaveTextContent('TotalR$ 700,00')
    await semViolacoes(container)
    await clicar('Criar rascunho')

    await titulo('PC-2026-001')
    expect(screen.getByText('Rascunho criado', { selector: '[role=status] p' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect((await pedidos.obter('p1'))?.ficha).toMatchObject({ obraId: 'o1', valorFrete: 5_000, itens: [{ materialId: 'm1', quantidade: 100_000, valorUnitario: 650 }] })

    await link('Editar')
    await titulo('Editar pedido')
    expect(await screen.findByLabelText(/^Frete/, {}, ESPERA)).toHaveValue('50,00')
    await userEvent.clear(screen.getByLabelText(/^Frete/))
    await clicar('Salvar rascunho')
    await titulo('PC-2026-001')
    await semViolacoes(container)

    await clicar('Aprovar')
    expect(screen.getByRole('form', { name: 'Aprovar' })).toHaveTextContent('custo comprometido da obra')
    await clicar('Confirmar aprovação')
    await texto('Pedido aprovado')
    expect(await screen.findByRole('list', { name: 'Histórico do pedido' })).toHaveTextContent('Aprovado com total de R$ 650,00')
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()

    await userEvent.selectOptions(await screen.findByLabelText('Vincular nota importada', {}, ESPERA), 'n1')
    await clicar('Vincular')
    await texto('Nota vinculada')
    expect(screen.getByText('Faltam R$ 250,00')).toBeInTheDocument()
    // RN-33: com nota, só resta encerrar.
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument()
    await semViolacoes(container)
    await clicar('Desvincular nota 9001')
    await texto('Nota desvinculada')

    await clicar('Encerrar')
    await clicar('Confirmar encerramento')
    await texto('Pedido encerrado')
    expect((await pedidos.obter('p1'))?.status).toBe('encerrado')
  }, 30_000)

  it('cancelar exige motivo', async () => {
    const { pedidos } = await abrir('/compras/pedidos/p1', { pedidos: ['aprovado'] })
    await titulo('PC-2026-001')
    await clicar('Cancelar pedido')
    await clicar('Confirmar cancelamento')
    await texto('Escreva o motivo.')
    await userEvent.type(screen.getByLabelText('Motivo'), 'Sem estoque no fornecedor')
    await clicar('Confirmar cancelamento')
    expect(await screen.findAllByText('Sem estoque no fornecedor', {}, ESPERA)).toHaveLength(2)
    expect((await pedidos.obter('p1'))?.status).toBe('cancelado')
  })

  it('RN-33: avisa quando o pedido mudou depois de aberto', async () => {
    const { pedidos } = await abrir('/compras/pedidos/p1', { pedidos: ['rascunho'] })
    await titulo('PC-2026-001')
    await clicar('Aprovar')
    await pedidos.atualizar({ id: 'p1', versao: 1 }, FICHA)
    await clicar('Confirmar aprovação')
    await texto(/foi alterado depois que você o abriu/)
    expect((await pedidos.obter('p1'))?.status).toBe('rascunho')
  })

  it('pedido aprovado não abre para edição', async () => {
    await abrir('/compras/pedidos/p1/editar', { pedidos: ['aprovado'] })
    await texto('Este pedido não pode ser editado')
  })
})

describe('RN-35: o que a nota diz e o pedido não', () => {
  const abrirCom = (nota: Partial<NotaDoPedido>) => abrir('/compras/pedidos/p1', { pedidos: ['aprovado'], nota: { ...NOTA, ...nota } })
  const escolher = async () => userEvent.selectOptions(await screen.findByLabelText('Vincular nota importada', {}, ESPERA), 'n1')

  it.each([
    [{ obraId: 'o2' }, 'A nota foi importada para outra obra', 'Outra obra'],
    [{ destinacao: 'estoque', obraId: null }, 'A nota foi importada com outra destinação', 'Outra destinação'],
  ] as const)('avisa antes, permite e continua mostrando depois: %o', async (mudanca, aviso, selo) => {
    const { container } = await abrirCom(mudanca)
    await escolher()
    await texto(aviso)
    await semViolacoes(container)
    await clicar('Vincular')
    await texto('Nota vinculada')
    expect(within(screen.getByRole('list', { name: 'Notas vinculadas' })).getByText(selo)).toBeInTheDocument()
  })

  it('nota igual ao pedido não gera aviso', async () => {
    await abrirCom({})
    await escolher()
    expect(screen.queryByText(/A nota foi importada/)).not.toBeInTheDocument()
  })
})

describe('RN-36: a resposta se perdeu', () => {
  it('tentar de novo leva ao mesmo pedido, sem criar outro', async () => {
    const { pedidos, router } = await abrir('/compras/pedidos/novo')
    const criar = pedidos.criar
    const espiao = vi.spyOn(pedidos, 'criar').mockImplementationOnce(async (ficha, envio) => {
      await criar(ficha, envio)
      throw new ErroDeConexao('tempo_esgotado')
    })
    await userEvent.selectOptions(await screen.findByLabelText('Fornecedor', {}, ESPERA), 'f1')
    await userEvent.selectOptions(screen.getByLabelText('Destinação da compra'), 'estoque')
    await userEvent.type(screen.getByLabelText('Descrição'), 'Conector')
    await userEvent.type(screen.getByLabelText('Quantidade'), '1')
    await userEvent.type(screen.getByLabelText('Preço unitário (R$)'), '1')
    await clicar('Criar rascunho')
    await screen.findByRole('alert', {}, ESPERA)
    await clicar('Criar rascunho')
    await titulo('PC-2026-001')
    expect(espiao.mock.calls.map(([, envio]) => envio)).toEqual([expect.any(String), espiao.mock.calls[0]![1]])
    expect((await pedidos.pagina({ termo: '', filtros: { status: '', fornecedorId: '', obraId: '' }, pagina: 1, porPagina: 20 })).total).toBe(1)
    expect(router.state.location.pathname).toBe('/empresa/a/compras/pedidos/p1')
  })
})

describe('RN-19: perfis', () => {
  it('quem compra não aprova, e o almoxarife não vê notas', async () => {
    await abrir('/compras/pedidos/p1', { perfil: 'almoxarife', pedidos: ['rascunho'] })
    await titulo('PC-2026-001')
    expect(screen.getByText(/A aprovação é do proprietário ou do administrador/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Aprovar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Notas fiscais' })).not.toBeInTheDocument()
  })

  it('o contador só consulta', async () => {
    await abrir('/compras/pedidos/p1', { perfil: 'contador', pedidos: ['aprovado'] })
    await titulo('PC-2026-001')
    for (const nome of ['Encerrar', 'Aprovar', 'Vincular']) expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument()
  })

  it('o comercial vê a obra sem o comprometido, em vez de um zero falso', async () => {
    await abrir('/obras/o1?aba=custos', { perfil: 'comercial', pedidos: ['aprovado'] })
    await texto('Custos realizados')
    expect(screen.queryByText('Compras da obra')).not.toBeInTheDocument()
  })
})

describe('onde o pedido aparece', () => {
  it('RN-02: na obra, o aprovado compromete, o encerrado aguarda custo, e passar da estimativa é avisado', async () => {
    const { container } = await abrir('/obras/o1?aba=custos', { pedidos: ['aprovado', 'rascunho', 'encerrado'] })
    expect(await screen.findByRole('table', { name: 'Compras da obra por categoria' }, ESPERA)).toHaveTextContent('MateriaisR$ 650,00R$ 650,00')
    expect(screen.getByText('R$ 1.300,00')).toBeInTheDocument()
    expect(screen.getByText('As compras passam do custo estimado')).toBeInTheDocument()
    expect(screen.getByText('Acima do orçamento')).toBeInTheDocument()
    await semViolacoes(container)
    await link('Ver os pedidos desta obra')
    expect(await screen.findByRole('table', { name: 'Pedidos de compra' }, ESPERA)).toHaveTextContent('PC-2026-003')
  })

  it('na lista, com previsão vencida, no fornecedor e no material', async () => {
    const { router } = await abrir('/compras', { pedidos: ['aprovado', 'rascunho'] })
    const linhas = within(await screen.findByRole('table', { name: 'Pedidos de compra' }, ESPERA)).getAllByRole('row')
    expect(linhas[1]).not.toHaveTextContent('Previsão vencida')
    expect(linhas[2]).toHaveTextContent('Previsão vencida')
    await link('Fornecedores')
    await screen.findByRole('table', { name: 'Fornecedores' }, ESPERA)
    await link('Fornecedor f1')
    expect(await screen.findByRole('table', { name: 'Pedidos do fornecedor' }, ESPERA)).toHaveTextContent('PC-2026-002')
    await router.navigate('/empresa/a/estoque/materiais/m1')
    const compras = await screen.findByRole('table', { name: 'Últimas compras do material' }, ESPERA)
    expect(compras).toHaveTextContent('R$ 6,50')
    expect(compras).not.toHaveTextContent('PC-2026-002')
  })
})

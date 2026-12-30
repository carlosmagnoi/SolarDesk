import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PerfilAcesso } from '@/domain/types'
import { acessoFalso, autenticacaoFalsa, cadastrosVazios, PESSOA } from '@/test/acesso'
import { cadastroFalso, CLIENTE, gestaoFalsa } from '@/test/cadastros'
import { renderizar, renderizarApp } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const barra = () => within(screen.getByRole('navigation', { name: 'Principal' }))
const textos = (elementos: HTMLElement[]) => elementos.map((elemento) => elemento.textContent)

function abrir(caminho: string, perfil: PerfilAcesso = 'proprietario', gestao = gestaoFalsa()) {
  const acesso = acessoFalso([{ empresaId: 'a', empresaNome: 'Empresa A', perfil, logotipoEm: null }], () => cadastrosVazios, gestao)
  return renderizar(`/empresa/a${caminho}`, { autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso })
}

// Nenhuma largura mínima é atendida: tela de celular.
beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({ matches: false, media, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList)
})

describe('barra inferior', () => {
  it('tem as cinco opções no lugar do menu lateral e destaca a atual', async () => {
    renderizarApp()
    await titulo('Dashboard')
    expect(screen.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()
    expect(textos(barra().getAllByRole('link'))).toEqual(['Início', 'Obras', 'Notas', 'Financeiro', 'Mais'])
    for (const [opcao, pagina] of [['Obras', 'Obras'], ['Notas', 'Notas fiscais'], ['Financeiro', 'Financeiro'], ['Mais', 'Mais'], ['Início', 'Dashboard']] as const) {
      await userEvent.click(barra().getByRole('link', { name: opcao }))
      await titulo(pagina)
      expect(barra().getByRole('link', { name: opcao })).toHaveAttribute('aria-current', 'page')
    }
  })

  it('mantém a área destacada nas páginas internas', async () => {
    renderizarApp('/tributario')
    await titulo('Tributário')
    expect(barra().getByRole('link', { name: 'Financeiro' })).toHaveAttribute('aria-current', 'true')
  })

  it('RN-19: só oferece o que o perfil pode abrir', async () => {
    abrir('/mais', 'instalador')
    await titulo('Mais')
    expect(textos(barra().getAllByRole('link'))).toEqual(['Obras', 'Mais'])
    const pagina = within(screen.getByRole('main'))
    expect(pagina.getByRole('link', { name: 'Materiais e estoque' })).toBeInTheDocument()
    for (const nome of ['Clientes', 'Compras e fornecedores', 'Usuários e permissões']) expect(pagina.queryByRole('link', { name: nome })).not.toBeInTheDocument()
  })
})

describe('página Mais', () => {
  it('leva às configurações certas e permite sair', async () => {
    abrir('/mais')
    await titulo('Mais')
    await userEvent.click(screen.getByRole('link', { name: 'Usuários e permissões' }))
    expect(await screen.findByText('Convidar pessoa', {}, ESPERA)).toBeInTheDocument()
    await userEvent.click(barra().getByRole('link', { name: 'Mais' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }, ESPERA))
    await titulo('Entrar')
  })
})

describe('dashboard', () => {
  it('mostra o essencial na ordem definida e deixa o restante recolhido', async () => {
    renderizarApp()
    await screen.findByRole('heading', { name: 'Pendências e alertas' }, ESPERA)
    const texto = screen.getByRole('main').textContent
    const ordem = ['Resultado líquido gerencial', 'de margem líquida', 'Receitas', 'Custos totais', 'Obras em andamento', 'Pendências e alertas', 'Mais indicadores', 'Gráficos']
    const posicoes = ordem.map((trecho) => texto.indexOf(trecho))
    expect(posicoes).not.toContain(-1)
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b))
    expect(screen.queryByText('Impostos devidos')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Mais indicadores/ }))
    expect(screen.getByText('Impostos devidos')).toBeInTheDocument()
  })

  it('mostra um gráfico por vez, à escolha', async () => {
    renderizarApp()
    await userEvent.click(await screen.findByRole('button', { name: /^Gráficos/ }, ESPERA))
    await userEvent.selectOptions(await screen.findByLabelText('Gráfico', {}, ESPERA), 'Margem')
    expect(screen.getAllByRole('button', { name: /^Tabela/ })).toHaveLength(1)
  })

  it('ações rápidas: só o que funciona e o perfil pode fazer', async () => {
    const { unmount } = abrir('')
    const acoes = (await screen.findByRole('heading', { name: 'Ações rápidas' }, ESPERA)).closest('section')!
    expect(textos(within(acoes).getAllByRole('link'))).toEqual(['Nova obra', 'Importar nota fiscal', 'Novo pedido', 'Novo cliente'])
    unmount()
    abrir('', 'contador')
    await screen.findByRole('heading', { name: 'Pendências e alertas' }, ESPERA)
    expect(screen.queryByRole('heading', { name: 'Ações rápidas' })).not.toBeInTheDocument()
  })
})

describe('listas', () => {
  it('tabela vira cartões, com todos os campos e a mesma ordenação', async () => {
    const itens = ['Ana', 'Bia'].map((nome, indice) => ({ ...CLIENTE, id: `c${indice}`, nome }))
    abrir('/clientes', 'proprietario', gestaoFalsa({ clientes: cadastroFalso(itens) }))
    const lista = await screen.findByRole('list', { name: 'Carteira de clientes' }, ESPERA)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(textos(within(lista).getAllByRole('link'))).toEqual(['Ana', 'Bia'])
    expect(within(lista).getAllByText('Situação')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Ordem crescente. Inverter' }))
    await waitFor(() => expect(textos(within(screen.getByRole('list', { name: 'Carteira de clientes' })).getAllByRole('link'))).toEqual(['Bia', 'Ana']), ESPERA)
  })

  it('filtros ficam recolhidos e dizem quantos estão em uso', async () => {
    renderizarApp('/?periodo=3m')
    const botao = await screen.findByRole('button', { name: /^Filtros/ }, ESPERA)
    expect(botao).toHaveTextContent('1 em uso')
    expect(screen.getByLabelText('Período')).not.toBeVisible()
    await userEvent.click(botao)
    expect(screen.getByRole('group', { name: 'Filtros do dashboard' })).toBeInTheDocument()
  })

  it('nota abre em tela própria e volta à lista', async () => {
    const { router } = renderizarApp('/notas-fiscais')
    const lista = await screen.findByRole('list', { name: 'Documentos' }, ESPERA)
    await userEvent.click(within(lista).getAllByRole('button')[0]!)
    expect(await screen.findByRole('heading', { name: /^Nota / })).toBeInTheDocument()
    expect(router.state.location.search).toMatch(/^\?nota=/)
    await userEvent.click(screen.getByRole('button', { name: 'Voltar às notas' }))
    expect(await screen.findByRole('list', { name: 'Documentos' })).toBeInTheDocument()
  })
})

describe('acessibilidade no celular', () => {
  it.each(['/', '/mais', '/obras', '/obras?visao=cards', '/obras?visao=kanban', '/obras/obra-07?aba=custos', '/notas-fiscais', '/financeiro?secao=resultado', '/relatorios', '/configuracoes'])('%s não tem violações do axe', async (rota) => {
    const { container } = renderizarApp(rota)
    await screen.findByRole('heading', { level: 1 }, ESPERA)
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), ESPERA)
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.map((violacao) => `${violacao.id}: ${violacao.nodes[0]?.html}`)).toEqual([])
  })
})

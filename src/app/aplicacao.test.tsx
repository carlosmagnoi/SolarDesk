import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { modulos } from '@/modules/catalogo'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { renderizarApp } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const carregado = () => waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), ESPERA)

describe('navegação', () => {
  it('leva a todos os módulos pelo menu', async () => {
    const usuario = userEvent.setup()
    renderizarApp()
    const menu = screen.getByRole('navigation', { name: 'Módulos' })
    expect(within(menu).getAllByRole('link')).toHaveLength(13)
    for (const modulo of modulos) {
      const link = within(menu).getByRole('link', { name: modulo.titulo })
      await usuario.click(link)
      await titulo(modulo.titulo)
      expect(link).toHaveAttribute('aria-current', 'page')
    }
  }, 20_000)

  it('mostra página própria para endereço desconhecido e obra inexistente', async () => {
    const { unmount } = renderizarApp('/nao-existe')
    await titulo('Página não encontrada')
    unmount()
    renderizarApp('/obras/nao-existe')
    await titulo('Obra não encontrada')
  })
})

describe('acessibilidade', () => {
  it.each([...modulos.map((modulo) => modulo.rota), '/obras/obra-07'])('%s não tem violações do axe', async (rota) => {
    const { container } = renderizarApp(rota)
    await screen.findByRole('heading', { level: 1 }, ESPERA)
    await carregado()
    // Contraste depende de renderização real e é conferido no navegador.
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.map((violacao) => `${violacao.id}: ${violacao.nodes[0]?.html}`)).toEqual([])
  })
})

describe('estados de dados', () => {
  it('mostra o erro e recupera ao tentar novamente', async () => {
    const { obras } = criarRepositoriosDemo()
    const listar = vi.fn(obras.listar).mockRejectedValueOnce(new Error('falha'))
    renderizarApp('/obras', { obras: { ...obras, listar } })
    expect(await screen.findByRole('alert', {}, ESPERA)).toHaveTextContent('Não foi possível carregar')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('table', { name: 'Obras' }, ESPERA)).toBeInTheDocument()
  })

  it('mostra carregamento enquanto os dados não chegam', async () => {
    const { clientes } = criarRepositoriosDemo()
    renderizarApp('/clientes', { clientes: { ...clientes, listar: () => new Promise(() => {}) } })
    await titulo('Clientes')
    expect(screen.getByRole('status')).toHaveTextContent('Carregando dados')
  })

  it('mostra estado vazio', async () => {
    const { titulos } = criarRepositoriosDemo()
    renderizarApp('/financeiro', { titulos: { ...titulos, listar: async () => [] } })
    expect(await screen.findByText('Nenhum título em aberto', {}, ESPERA)).toBeInTheDocument()
  })
})

describe('dashboard', () => {
  it('recalcula os indicadores quando o período muda', async () => {
    renderizarApp()
    const demonstrativo = async () =>
      (await screen.findByText('Faturamento bruto', { selector: 'dt:not(:has(a))' }, ESPERA)).parentElement!.textContent
    const doAno = await demonstrativo()
    await userEvent.click(screen.getByRole('radio', { name: '3 meses' }))
    await waitFor(async () => expect(await demonstrativo()).not.toBe(doAno), ESPERA)
  })

  it('oferece tabela equivalente para cada gráfico', async () => {
    renderizarApp()
    const botoes = await screen.findAllByRole('button', { name: /^Tabela/ }, ESPERA)
    expect(botoes).toHaveLength(6)
    for (const botao of botoes) await userEvent.click(botao)
    expect(screen.getAllByRole('table')).toHaveLength(6)
  })
})

describe('central de notas fiscais', () => {
  it('declara que a leitura não existe e não aceita arquivos', async () => {
    const { container } = renderizarApp('/notas-fiscais')
    expect(await screen.findByText('A leitura automática ainda não está implementada', {}, ESPERA)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Selecionar arquivos' })).toBeDisabled()
    expect(container.querySelector('input[type=file]')).toBeNull()
  })

  it('filtra e mostra fornecedor, classificação e vínculo da nota', async () => {
    renderizarApp('/notas-fiscais')
    await userEvent.selectOptions(await screen.findByLabelText('Validação', {}, ESPERA), 'em_conferencia')
    expect(within(screen.getByRole('list', { name: 'Documentos' })).getAllByRole('button')).toHaveLength(1)
    expect(screen.getByText('Sem classificação')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Vínculos da nota 7340' })).toHaveTextContent('Condomínio Mirante — bloco B')
  })
})

describe('preferências', () => {
  it('alterna o tema e guarda a escolha', async () => {
    renderizarApp('/configuracoes')
    await userEvent.click(await screen.findByRole('radio', { name: 'Escuro' }, ESPERA))
    expect(document.documentElement).toHaveAttribute('data-tema', 'escuro')
    expect(localStorage.getItem('solardesk:tema')).toBe('escuro')
  })

  it('recolhe o menu sem esconder os nomes de leitores de tela', async () => {
    renderizarApp('/configuracoes')
    await userEvent.click(screen.getByRole('button', { name: 'Recolher menu' }))
    expect(screen.getByRole('button', { name: 'Expandir menu' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Gestão de obras' })).toBeInTheDocument()
  })
})

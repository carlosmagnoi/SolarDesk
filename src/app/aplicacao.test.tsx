import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { GRUPOS, modulos } from '@/modules/catalogo'
import { criarRepositoriosDemo } from '@/repositories/demo'
import type { VinculoEmpresa } from '@/domain/types'
import type { FonteApi } from '@/repositories/contratos'
import { ErroDeAcesso, ErroDeConexao } from '@/repositories/erros'
import { acessoFalso, autenticacaoFalsa, PESSOA } from '@/test/acesso'
import { fonteApiFalsa } from '@/test/fonteApi'
import { fonteRemotaFalsa } from '@/test/fonteRemota'
import { renderizar, renderizarApp } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const carregado = () => waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), ESPERA)

describe('navegação', () => {
  it('leva a todos os módulos pelo menu, abrindo um departamento por vez', async () => {
    const usuario = userEvent.setup()
    renderizarApp()
    const menu = screen.getByRole('navigation', { name: 'Módulos' })
    expect(new Set(modulos.map((modulo) => modulo.id)).size).toBe(14)
    for (const modulo of modulos) {
      const departamento = within(menu).queryByRole('button', { name: modulo.grupo })
      if (departamento?.getAttribute('aria-expanded') === 'false') await usuario.click(departamento)
      expect(within(menu).queryAllByRole('button', { expanded: true }).length).toBeLessThanOrEqual(1)
      const link = within(menu).getByRole('link', { name: modulo.tituloNoMenu ?? modulo.titulo })
      await usuario.click(link)
      await titulo(modulo.titulo)
      expect(link).toHaveAttribute('aria-current', 'page')
    }
  }, 20_000)

  it('começa com o departamento da página aberto', async () => {
    renderizarApp('/tributario')
    await titulo('Tributário')
    const menu = screen.getByRole('navigation', { name: 'Módulos' })
    expect(within(menu).getByRole('button', { name: 'Financeiro' })).toHaveAttribute('aria-expanded', 'true')
    expect(within(menu).getAllByRole('link').map((link) => link.textContent)).toEqual(['Notas fiscais', 'Contas e caixa', 'Tributário', 'Lucratividade', 'Configurações'])
    expect(within(menu).getAllByRole('button').map((botao) => botao.textContent)).toEqual(GRUPOS.filter((grupo) => !['Notas fiscais', 'Configurações'].includes(grupo)))
  })

  it('avisa em cada módulo o que ainda está em desenvolvimento', async () => {
    for (const modulo of modulos.filter((item) => item.previsto)) {
      const { unmount } = renderizarApp(modulo.rota)
      await titulo(modulo.titulo)
      expect(screen.getByText(/^Em desenvolvimento:/)).toBeInTheDocument()
      unmount()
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
  it.each([...modulos.map((modulo) => modulo.rota), '/mais', '/obras?visao=cards', '/obras?visao=kanban', '/obras/obra-07', '/obras/obra-07?aba=materiais', '/obras/obra-13?aba=cronograma', '/obras/obra-07?aba=financeiro', '/financeiro?secao=caixa', '/notas-fiscais?secao=importar', '/?periodo=3m&obra=obra-14'])('%s não tem violações do axe', async (rota) => {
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
    await userEvent.selectOptions(screen.getByLabelText('Período'), '3m')
    await waitFor(async () => expect(await demonstrativo()).not.toBe(doAno), ESPERA)
  })

  it('filtra por obra, mostra o que é só da empresa como ausente e limpa o filtro', async () => {
    renderizarApp()
    await userEvent.selectOptions(await screen.findByLabelText('Obra', {}, ESPERA), 'obra-07')
    expect(await screen.findByRole('heading', { name: 'Resultado da obra no período' }, ESPERA)).toBeInTheDocument()
    expect(screen.getByText('Despesas operacionais', { selector: 'a' }).closest('div')).toHaveTextContent('—')
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(await screen.findByRole('heading', { name: 'Resultado líquido gerencial' }, ESPERA)).toBeInTheDocument()
  })

  it('lê o filtro do endereço', async () => {
    renderizarApp('/?periodo=2026-05&obra=obra-07')
    expect(await screen.findByLabelText('Período', {}, ESPERA)).toHaveValue('2026-05')
    expect(screen.getByLabelText('Obra')).toHaveValue('obra-07')
  })

  it('troca o tipo mostrado na central de alertas', async () => {
    renderizarApp()
    await userEvent.click(await screen.findByRole('button', { name: /^Notas aguardando conferência/ }, ESPERA))
    const lista = screen.getByRole('list', { name: 'Alertas: Notas aguardando conferência' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(3)
  })

  it('oferece tabela equivalente para cada gráfico', async () => {
    renderizarApp()
    const botoes = await screen.findAllByRole('button', { name: /^Tabela/ }, ESPERA)
    expect(botoes).toHaveLength(8)
    for (const botao of botoes) await userEvent.click(botao)
    expect(screen.getAllByRole('table')).toHaveLength(8)
  })
})

describe('central de notas fiscais', () => {
  it('declara que a leitura não existe e não aceita arquivos', async () => {
    const { container } = renderizarApp('/notas-fiscais?secao=importar')
    expect(await screen.findByText('A leitura automática ainda não está implementada', {}, ESPERA)).toBeInTheDocument()
    for (const forma of [/^Arquivo XML/, /^Arquivo PDF/, /^Foto da nota/]) expect(screen.getByRole('button', { name: forma })).toBeDisabled()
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

describe('conexão com o Supabase', () => {
  const testar = async () => userEvent.click(await screen.findByRole('button', { name: 'Testar conexão' }, ESPERA))

  it('só chama o Supabase quando o usuário pede e mostra o resultado', async () => {
    const verificarAcesso = vi.fn(async () => {})
    renderizarApp('/configuracoes', {}, fonteRemotaFalsa({ verificarAcesso }))
    await screen.findByRole('button', { name: 'Testar conexão' }, ESPERA)
    expect(verificarAcesso).not.toHaveBeenCalled()
    await testar()
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(screen.getAllByText(/^Respondeu em/)).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Testar novamente' })).toHaveFocus()
  })

  it('explica a falha sem afetar os módulos', async () => {
    const recusar = async () => { throw new ErroDeConexao('chave_recusada', 'HTTP 401') }
    renderizarApp('/configuracoes', {}, fonteRemotaFalsa({ verificarAcesso: recusar, verificarDados: recusar }))
    await testar()
    expect(await screen.findByText('Sem conexão')).toBeInTheDocument()
    expect(screen.getAllByText(/recusou a chave.*HTTP 401/)).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Obras' }))
    await userEvent.click(screen.getByRole('link', { name: 'Todas as obras' }))
    expect(await screen.findByRole('table', { name: 'Obras' }, ESPERA)).toBeInTheDocument()
  })

  it('avisa quando faltam as variáveis', async () => {
    renderizarApp('/configuracoes', {}, fonteRemotaFalsa({ endereco: () => { throw new ErroDeConexao('nao_configurado') } }))
    await testar()
    expect(await screen.findByText('A conexão não está configurada corretamente')).toBeInTheDocument()
  })
})

describe('API em Python', () => {
  const testar = async () => userEvent.click(await screen.findByRole('button', { name: 'Testar API' }, ESPERA))
  const EMPRESA: VinculoEmpresa = { empresaId: 'empresa-1', empresaNome: 'Empresa Fictícia', perfil: 'contador', logotipoEm: null }
  const naEmpresa = (fonteApi: FonteApi) =>
    renderizar('/empresa/empresa-1/configuracoes?secao=preferencias', {
      autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso: acessoFalso([EMPRESA]), fonteApi,
    })

  it('na demonstração, confere só se está no ar', async () => {
    const verificarAcesso = vi.fn(async () => {})
    renderizar('/demo/configuracoes', { fonteApi: fonteApiFalsa({ verificarAcesso }) })
    await testar()
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(screen.getAllByText(/^Respondeu em/)).toHaveLength(1)
    expect(verificarAcesso).not.toHaveBeenCalled()
  })

  it('na empresa, confere também a sessão e o acesso a ela', async () => {
    const verificarAcesso = vi.fn(async () => {})
    naEmpresa(fonteApiFalsa({ verificarAcesso }))
    await testar()
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(verificarAcesso).toHaveBeenCalledWith('empresa-1')
  })

  it('explica quando a sessão não é aceita', async () => {
    naEmpresa(fonteApiFalsa({ verificarAcesso: async () => { throw new ErroDeAcesso('nao_permitido') } }))
    await testar()
    expect(await screen.findByText('Conexão parcial')).toBeInTheDocument()
    expect(screen.getByText(/não aceitou a sua sessão/)).toBeInTheDocument()
  })

  it('sem VITE_API_URL, diz que nada depende dela', async () => {
    renderizar('/demo/configuracoes', { fonteApi: fonteApiFalsa({ endereco: () => { throw new ErroDeConexao('nao_configurado') } }) })
    await testar()
    expect(await screen.findByText(/Nada do que funciona hoje depende dela/)).toBeInTheDocument()
  })
})

describe('preferências', () => {
  it('alterna o tema e guarda a escolha', async () => {
    renderizarApp('/configuracoes')
    await userEvent.click(await screen.findByRole('radio', { name: 'Escuro' }, ESPERA))
    expect(document.documentElement).toHaveAttribute('data-tema', 'escuro')
    expect(localStorage.getItem('solardesk:tema')).toBe('escuro')
  })

  it('recolhido, o menu mantém os nomes e abre o departamento em um painel que fecha com Esc', async () => {
    renderizarApp('/configuracoes')
    await userEvent.click(screen.getByRole('button', { name: 'Recolher menu' }))
    expect(screen.getByRole('button', { name: 'Expandir menu' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Notas fiscais' })).toBeInTheDocument()
    const obras = screen.getByRole('button', { name: 'Obras' })
    await userEvent.click(obras)
    expect(screen.getByRole('link', { name: 'Todas as obras' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('link', { name: 'Todas as obras' })).not.toBeInTheDocument()
    expect(obras).toHaveFocus()
  })
})

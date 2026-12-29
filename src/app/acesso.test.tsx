import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import type { PerfilAcesso, VinculoEmpresa } from '@/domain/types'
import { ErroDeAcesso, ErroDeConexao } from '@/repositories/erros'
import { acessoFalso, administracaoFalsa, autenticacaoFalsa, PESSOA } from '@/test/acesso'
import { cadastroFalso, CLIENTE, gestaoFalsa } from '@/test/cadastros'
import { renderizar } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const vinculo = (empresaId: string, empresaNome: string, perfil: PerfilAcesso = 'proprietario'): VinculoEmpresa => ({ empresaId, empresaNome, perfil, logotipoEm: null })
const autenticado = () => autenticacaoFalsa(PESSOA).autenticacao
const preencher = async (campos: Record<string, string>) => {
  for (const [rotulo, texto] of Object.entries(campos)) await userEvent.type(screen.getByLabelText(new RegExp(`^${rotulo}`)), texto)
}

describe('proteção das rotas', () => {
  it.each(['/', '/empresas', '/empresas/nova', '/empresa/a', '/empresa/a/financeiro'])('%s exige login e não consulta nada', async (caminho) => {
    const vinculos = vi.fn(async () => [])
    renderizar(caminho, { acesso: { ...acessoFalso(), vinculos } })
    await titulo('Entrar')
    expect(vinculos).not.toHaveBeenCalled()
  })

  it('depois de entrar, volta ao endereço pedido', async () => {
    const { router } = renderizar('/empresa/a/obras', { acesso: acessoFalso([vinculo('a', 'Empresa A')]) })
    await titulo('Entrar')
    await preencher({ 'E-mail': 'pessoa@exemplo.test', Senha: 'uma-senha' })
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await titulo('Obras')
    expect(router.state.location.pathname).toBe('/empresa/a/obras')
  })

  it('recusa empresa sem vínculo', async () => {
    renderizar('/empresa/b', { autenticacao: autenticado(), acesso: acessoFalso([vinculo('a', 'Empresa A')]) })
    await titulo('Você não tem acesso a esta empresa')
  })

  it('a demonstração não depende de sessão', async () => {
    const observar = vi.fn(() => () => {})
    renderizar('/demo', { autenticacao: { ...autenticado(), observar } })
    await titulo('Dashboard')
    expect(screen.getByText('Demonstração com dados fictícios')).toBeInTheDocument()
    expect(observar).not.toHaveBeenCalled()
  })

  it('explica quando o acesso não está configurado', async () => {
    const observar = (_: unknown, aoFalhar: (erro: unknown) => void) => { aoFalhar(new ErroDeConexao('nao_configurado')); return () => {} }
    renderizar('/', { autenticacao: { ...autenticado(), observar } })
    await titulo('O acesso está indisponível')
    expect(screen.getByRole('link', { name: 'Abrir a demonstração' })).toHaveAttribute('href', '/demo')
  })
})

describe('sessão', () => {
  it('encerrada em outra aba, retira a pessoa e avisa', async () => {
    const { autenticacao, mudar } = autenticacaoFalsa(PESSOA)
    renderizar('/empresa/a', { autenticacao, acesso: acessoFalso([vinculo('a', 'Empresa A')]) })
    await titulo('Dashboard')
    act(() => mudar(null))
    await titulo('Entrar')
    expect(screen.getByText('Sua sessão terminou')).toBeInTheDocument()
  })

  it('sai pelo menu da conta', async () => {
    renderizar('/empresa/a', { autenticacao: autenticado(), acesso: acessoFalso([vinculo('a', 'Empresa A')]) })
    await userEvent.click(await screen.findByRole('button', { name: /Empresa A.*Abrir menu da conta/ }, ESPERA))
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await titulo('Entrar')
    expect(screen.queryByText('Sua sessão terminou')).not.toBeInTheDocument()
  })
})

describe('conta', () => {
  it('cadastra, pede a confirmação e permite reenviar', async () => {
    const cadastrar = vi.fn(async () => {})
    const reenviarConfirmacao = vi.fn(async () => {})
    renderizar('/cadastro', { autenticacao: autenticacaoFalsa(null, { cadastrar, reenviarConfirmacao }).autenticacao })
    await titulo('Criar conta')
    await preencher({ 'Seu nome': ' Pessoa ', 'E-mail': 'Pessoa@Exemplo.test', Senha: 'uma-senha-longa' })
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await titulo('Confira seu e-mail')).toHaveFocus()
    expect(cadastrar).toHaveBeenCalledWith({ nome: 'Pessoa', email: 'pessoa@exemplo.test', senha: 'uma-senha-longa' })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar outro link' }))
    expect(await screen.findByText('Pedido recebido')).toBeInTheDocument()
    expect(reenviarConfirmacao).toHaveBeenCalledWith('pessoa@exemplo.test')
  })

  it('mostra o erro de entrada e oferece outro link a quem não confirmou', async () => {
    const entrar = vi.fn(async () => {}).mockRejectedValueOnce(new ErroDeAcesso('credenciais_invalidas')).mockRejectedValueOnce(new ErroDeAcesso('email_nao_confirmado'))
    renderizar('/entrar', { autenticacao: autenticacaoFalsa(null, { entrar }).autenticacao })
    await titulo('Entrar')
    await preencher({ 'E-mail': 'pessoa@exemplo.test', Senha: 'errada' })
    const botao = screen.getByRole('button', { name: 'Entrar' })
    await userEvent.click(botao)
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    await userEvent.click(botao)
    expect(await screen.findByRole('button', { name: 'Enviar outro link de confirmação' })).toBeInTheDocument()
  })

  it('usa o código do link uma única vez e o tira do endereço', async () => {
    const usarLink = vi.fn(async () => {})
    const { router } = renderizar('/auth/confirmar?code=abc', { autenticacao: autenticacaoFalsa(null, { usarLink }).autenticacao })
    await titulo('E-mail confirmado')
    expect(usarLink).toHaveBeenCalledExactlyOnceWith({ codigo: 'abc' })
    expect(router.state.location.search).toBe('')
  })

  it('token do link espera o clique da pessoa', async () => {
    const usarLink = vi.fn(async () => {})
    renderizar('/auth/confirmar?token_hash=xyz', { autenticacao: autenticacaoFalsa(null, { usarLink }).autenticacao })
    await titulo('Confirme seu e-mail')
    expect(usarLink).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar e-mail' }))
    await titulo('E-mail confirmado')
    expect(usarLink).toHaveBeenCalledWith({ token: 'xyz', tipo: 'email' })
  })

  it('explica link vencido e link aberto em outro navegador', async () => {
    const { unmount } = renderizar('/auth/confirmar?error=access_denied&error_code=otp_expired')
    await titulo('Não foi possível confirmar')
    unmount()
    const usarLink = async () => { throw new ErroDeAcesso('outro_navegador') }
    renderizar('/auth/confirmar?code=abc', { autenticacao: autenticacaoFalsa(null, { usarLink }).autenticacao })
    await titulo('Quase pronto')
  })

  it('redefine a senha pelo link, exigindo que as duas sejam iguais', async () => {
    const definirSenha = vi.fn(async () => {})
    renderizar('/auth/nova-senha?code=abc', { autenticacao: autenticacaoFalsa(null, { definirSenha }).autenticacao })
    await titulo('Criar nova senha')
    await preencher({ 'Nova senha': 'senha-nova-1', 'Repita a nova senha': 'outra' })
    await userEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
    expect(await screen.findByText('As duas senhas precisam ser iguais.')).toBeInTheDocument()
    expect(definirSenha).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('Repita a nova senha'))
    await preencher({ 'Repita a nova senha': 'senha-nova-1' })
    await userEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
    await titulo('Senha alterada')
    expect(definirSenha).toHaveBeenCalledWith('senha-nova-1')
  })

  it('link de senha recusado não abre a troca da conta que estiver conectada', async () => {
    renderizar('/auth/nova-senha?error=access_denied', { autenticacao: autenticado() })
    await titulo('Não foi possível continuar')
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
  })
})

describe('empresas', () => {
  it('valida e cadastra a empresa, e abre o dashboard zerado', async () => {
    const vinculos: VinculoEmpresa[] = []
    const criar = vi.fn(async () => { vinculos.push(vinculo('nova', 'Sol Fictício')); return 'nova' })
    renderizar('/', { autenticacao: autenticado(), acesso: acessoFalso(vinculos), administracao: administracaoFalsa({ criar }) })
    await userEvent.click(await screen.findByRole('link', { name: 'Cadastrar empresa' }, ESPERA))
    await titulo('Cadastrar empresa')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar empresa' }))
    expect(screen.getByLabelText('Razão social')).toHaveFocus()
    expect(screen.getByLabelText('Razão social')).toBeInvalid()
    expect(criar).not.toHaveBeenCalled()
    await preencher({ 'Razão social': 'Sol Fictício Ltda', CNPJ: '12.ABC.345/01DE-35', Município: 'Cidade' })
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'SP')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar empresa' }))
    await titulo('Dashboard')
    expect(criar).toHaveBeenCalledWith(expect.objectContaining({ razaoSocial: 'Sol Fictício Ltda', cnpj: '12ABC34501DE35', uf: 'SP' }))
    expect(await screen.findByText('Primeiros passos', {}, ESPERA)).toBeInTheDocument()
    expect((await screen.findAllByText('R$ 0,00', {}, ESPERA)).length).toBeGreaterThan(5)
    expect(screen.queryByText(/fictícios/)).not.toBeInTheDocument()
  }, 15_000)

  it('mostra o convite e abre a empresa ao aceitar', async () => {
    const vinculos: VinculoEmpresa[] = []
    const aceitarConvite = vi.fn(async () => { vinculos.push(vinculo('c', 'Empresa C', 'comercial')); return 'c' })
    const convite = { id: 'convite-1', empresaNome: 'Empresa C', perfil: 'comercial' as const, expiraEm: '2030-01-01T12:00:00Z' }
    renderizar('/', { autenticacao: autenticado(), acesso: acessoFalso(vinculos), administracao: administracaoFalsa({ aceitarConvite }, [convite]) })
    await userEvent.click(await screen.findByRole('button', { name: 'Aceitar convite de Empresa C' }, ESPERA))
    // Sem dashboard no perfil, começa no primeiro módulo permitido.
    await titulo('Clientes')
    expect(aceitarConvite).toHaveBeenCalledWith('convite-1')
  })

  it('troca de empresa sem levar dados de uma para a outra', async () => {
    const lidas: string[] = []
    const acesso = {
      ...acessoFalso([vinculo('a', 'Empresa A'), vinculo('b', 'Empresa B')]),
      gestao: (id: string) => {
        lidas.push(id)
        return gestaoFalsa({ clientes: cadastroFalso([{ ...CLIENTE, id, nome: `Cliente de ${id}` }]) })
      },
    }
    const { router } = renderizar('/empresa/a/clientes', { autenticacao: autenticado(), acesso })
    expect(await screen.findByText('Cliente de a', {}, ESPERA)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Empresa A.*Abrir menu da conta/ }))
    await userEvent.click(screen.getByRole('link', { name: /^Empresa B/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/empresa/b'))
    await userEvent.click(await screen.findByRole('button', { name: 'Comercial' }, ESPERA))
    await userEvent.click(screen.getByRole('link', { name: 'Clientes' }))
    expect(await screen.findByText('Cliente de b', {}, ESPERA)).toBeInTheDocument()
    expect(screen.queryByText('Cliente de a')).not.toBeInTheDocument()
    expect(lidas).toContain('b')
  })

  it('RN-19: o menu e as rotas seguem o perfil', async () => {
    renderizar('/empresa/a/financeiro', { autenticacao: autenticado(), acesso: acessoFalso([vinculo('a', 'Empresa A', 'instalador')]) })
    expect(await screen.findByText('Sem acesso a este módulo', {}, ESPERA)).toBeInTheDocument()
    const menu = within(screen.getByRole('navigation', { name: 'Módulos' }))
    await userEvent.click(menu.getByRole('button', { name: 'Obras' }))
    expect(menu.getAllByRole('button').map((botao) => botao.textContent)).toEqual(['Obras'])
    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual(['Todas as obras', 'Pós-obra e manutenção', 'Materiais e estoque', 'Configurações'])
  })

  it('só a direção administra a equipe, e o administrador não oferece perfis de direção', async () => {
    const membros = async () => [
      { id: 'm1', usuarioId: PESSOA.id, nome: 'Pessoa Fictícia', email: PESSOA.email, perfil: 'administrador' as const, ativo: true },
      { id: 'm2', usuarioId: 'u2', nome: 'Dona', email: 'dona@exemplo.test', perfil: 'proprietario' as const, ativo: true },
      { id: 'm3', usuarioId: 'u3', nome: 'Colega', email: 'colega@exemplo.test', perfil: 'comercial' as const, ativo: true },
    ]
    const alterarMembro = vi.fn(async () => {})
    const abrir = (perfil: PerfilAcesso) => renderizar('/empresa/a/configuracoes?secao=usuarios', {
      autenticacao: autenticado(), acesso: acessoFalso([vinculo('a', 'Empresa A', perfil)]), administracao: administracaoFalsa({ membros, alterarMembro }),
    })
    const { unmount } = abrir('administrador')
    const lista = await screen.findByRole('list', { name: 'Membros' }, ESPERA)
    expect(within(lista).getAllByRole('combobox')).toHaveLength(1)
    const perfil = within(lista).getByRole('combobox', { name: 'Perfil de Colega' })
    expect(within(perfil).queryByRole('option', { name: 'Proprietário' })).not.toBeInTheDocument()
    await userEvent.click(within(lista).getByRole('button', { name: 'Desativar acesso de Colega' }))
    expect(alterarMembro).toHaveBeenCalledWith('m3', { ativo: false })
    unmount()
    abrir('financeiro')
    expect(await screen.findByText('Só proprietários e administradores podem alterar.', {}, ESPERA)).toBeInTheDocument()
    expect(screen.queryByText('Convidar pessoa')).not.toBeInTheDocument()
  })
})

describe('acessibilidade', () => {
  it.each<[string, boolean]>([
    ['/entrar', false], ['/cadastro', false], ['/recuperar-senha', false], ['/auth/confirmar', false], ['/auth/nova-senha', true],
    ['/empresas', true], ['/empresas/nova', true], ['/empresa/a', true], ['/empresa/a/configuracoes', true], ['/empresa/a/configuracoes?secao=usuarios', true],
  ])('%s não tem violações do axe', async (caminho, comSessao) => {
    const { container } = renderizar(caminho, {
      ...(comSessao && { autenticacao: autenticado() }), acesso: acessoFalso([vinculo('a', 'Empresa A')]),
    })
    await screen.findByRole('heading', { level: 1 }, ESPERA)
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), ESPERA)
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.map((violacao) => `${violacao.id}: ${violacao.nodes[0]?.html}`)).toEqual([])
  })
})

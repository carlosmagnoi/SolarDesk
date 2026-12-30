import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { centavos } from '@/domain/calculations/dinheiro'
import type { Cliente, FichaObra, PerfilAcesso } from '@/domain/types'
import type { RepositoriosCadastro } from '@/repositories/contratos'
import { ErroDeConexao } from '@/repositories/erros'
import { acessoFalso, autenticacaoFalsa, cadastrosVazios, PESSOA } from '@/test/acesso'
import { cadastroFalso, CLIENTE, gestaoFalsa, obrasFalsas } from '@/test/cadastros'
import { renderizar } from '@/test/renderizar'

const ESPERA = { timeout: 5000 }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome }, ESPERA)
const texto = (conteudo: string) => screen.findByText(conteudo, {}, ESPERA)
const clicar = (nome: string | RegExp) => userEvent.click(screen.getByRole('button', { name: nome }))
const preencher = async (campos: Record<string, string>) => {
  for (const [rotulo, valor] of Object.entries(campos)) {
    const campo = screen.getByLabelText(new RegExp(`^${rotulo}( \\(opcional\\))?$`))
    await userEvent.clear(campo)
    await userEvent.type(campo, valor)
  }
}
const FICHA: FichaObra = {
  nome: 'Residência Um', clienteId: 'c1', cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', responsavelTecnicoId: 'p1', responsavelComercialId: '', equipe: ['p1'],
  potenciaWp: 5850, modulos: 10, inversorModelo: '', inversores: 1, estrutura: 'mini_trilho', telhado: 'ceramico', valorContrato: centavos(4_500_000), custoEstimado: centavos(3_000_000),
  dataInicio: '2026-01-10', dataPrevistaConclusao: '2099-02-10', dataConclusao: null, observacoes: '',
}

async function abrir(caminho: string, { fichas = [], perfil = 'proprietario' }: { fichas?: Partial<FichaObra>[]; perfil?: PerfilAcesso } = {}) {
  const { leitura, fichas: fichasDeObra, gestao } = obrasFalsas()
  for (const ficha of fichas) await gestao.criar({ ...FICHA, ...ficha }, crypto.randomUUID())
  const pessoa = { nome: 'Pessoa p1', tipoContratacao: 'proprio', funcao: 'Instalador', especialidade: '', telefone: '', whatsapp: '', email: '', observacoes: '', id: 'p1', ativo: true } as const
  const completa = gestaoFalsa({
    clientes: cadastroFalso([{ ...CLIENTE, cep: '13560000', endereco: 'Rua Fictícia, 10' }]), funcionarios: cadastroFalso([pessoa]), obras: gestao,
  })
  const cliente: Cliente = { id: 'c1', empresaId: 'a', nome: CLIENTE.nome, tipo: 'pessoa_fisica', cidade: 'Cidade', uf: 'SP' }
  const cadastros = (): RepositoriosCadastro => ({
    ...cadastrosVazios, clientes: { listar: async () => [cliente], obterPorId: async () => cliente }, obras: leitura, fichasDeObra,
  })
  const acesso = acessoFalso([{ empresaId: 'a', empresaNome: 'Empresa A', perfil, logotipoEm: null }], cadastros, completa)
  return { gestao, fichasDeObra, leitura, ...renderizar(`/empresa/a${caminho}`, { autenticacao: autenticacaoFalsa(PESSOA).autenticacao, acesso }) }
}

describe('cadastro da obra', () => {
  it('cria a obra com o endereço do cliente, equipe e valores em centavos, e depois edita', async () => {
    const { fichasDeObra, router } = await abrir('/obras')
    await texto('Nenhuma obra ainda')
    await userEvent.click(screen.getAllByRole('link', { name: 'Nova obra' })[0]!)
    await titulo('Nova obra')
    await preencher({ 'Nome da obra': 'Residência Dois' })
    await userEvent.selectOptions(screen.getByLabelText('Cliente'), 'c1')
    await clicar('Usar o endereço do cliente')
    await waitFor(() => expect(screen.getByLabelText('Município')).toHaveValue('Cidade'))
    await preencher({ 'Data de início': '2026-01-10', 'Previsão de conclusão': '2026-02-10', 'Potência do sistema \\(kWp\\)': '5,85', 'Valor do contrato \\(R\\$\\)': '45.000,00' })
    await userEvent.click(screen.getByRole('checkbox', { name: /Pessoa p1/ }))
    await clicar('Criar obra')
    await titulo('Residência Dois')
    expect(screen.getByText('Obra criada')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect((await fichasDeObra.obter('o1'))?.ficha).toMatchObject({ endereco: 'Rua Fictícia, 10', cep: '13560000', potenciaWp: 5850, valorContrato: 4_500_000, custoEstimado: null, equipe: ['p1'] })

    await userEvent.click(screen.getByRole('link', { name: 'Editar' }))
    await titulo('Editar obra')
    expect(screen.getByLabelText('Potência do sistema (kWp)')).toHaveValue('5,85')
    await preencher({ 'Nome da obra': 'Outro nome' })
    await clicar('Salvar alterações')
    await titulo('Outro nome')
  }, 20_000)

  it('aponta o que falta sem gravar', async () => {
    const { gestao } = await abrir('/obras/novo')
    const criar = vi.spyOn(gestao, 'criar')
    await titulo('Nova obra')
    await clicar('Criar obra')
    await texto('Informe o nome da obra.')
    expect(screen.getByText('Escolha o cliente.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome da obra')).toHaveFocus()
    expect(criar).not.toHaveBeenCalled()
  })
})

describe('RN-26 e RN-27: andamento', () => {
  it('avança, suspende com motivo, retoma, cancela e arquiva', async () => {
    const { leitura } = await abrir('/obras/o1', { fichas: [{}] })
    const obra = () => leitura.obterPorId('o1')
    await titulo('Residência Um')
    await clicar('Avançar para Projeto e engenharia')
    await texto('A obra passou para Projeto e engenharia')
    expect(await obra()).toMatchObject({ etapa: 'projeto', status: 'em_andamento' })
    expect(screen.queryByRole('button', { name: 'Arquivar' })).not.toBeInTheDocument()

    await clicar('Suspender')
    await clicar('Suspender')
    await texto('Informe o motivo.')
    await preencher({ Motivo: 'Aguardando o cliente' })
    await clicar('Suspender')
    await texto('Aguardando o cliente')
    expect(await obra()).toMatchObject({ etapa: 'projeto', status: 'suspensa' })
    await clicar('Retomar obra')
    await screen.findByRole('button', { name: 'Avançar para Homologação' }, ESPERA)
    expect(screen.getByText('Obra retomada em Projeto e engenharia')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Cronograma' }))
    expect(screen.queryByText('Obra retomada em Projeto e engenharia')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Visão geral' }))

    await clicar('Cancelar obra')
    await preencher({ Motivo: 'Desistência' })
    await clicar('Confirmar cancelamento')
    await userEvent.click(await screen.findByRole('button', { name: 'Arquivar' }, ESPERA))
    await screen.findByRole('button', { name: 'Desarquivar' }, ESPERA)
    await userEvent.click(screen.getByRole('link', { name: 'Histórico' }))
    const historico = within(await screen.findByRole('list', { name: 'Histórico da obra' }, ESPERA))
    for (const item of ['Obra criada', 'Planejamento → Projeto e engenharia', 'Obra suspensa', 'Obra retomada', 'Obra cancelada', 'Desistência']) expect(historico.getByText(item)).toBeInTheDocument()
  }, 20_000)

  it('concluir pede a data e recusa a anterior ao início', async () => {
    const { leitura } = await abrir('/obras/o1', { fichas: [{}] })
    await titulo('Residência Um')
    await clicar('Mudar etapa')
    await userEvent.selectOptions(screen.getByLabelText('Nova etapa'), 'concluida')
    await preencher({ 'Data de conclusão': '2026-01-01' })
    await clicar('Salvar etapa')
    await texto('A conclusão não pode ser anterior ao início da obra.')
    await preencher({ 'Data de conclusão': '2026-01-20' })
    await clicar('Salvar etapa')
    await texto('A obra passou para Concluída')
    expect(await leitura.obterPorId('o1')).toMatchObject({ status: 'concluida', dataConclusao: '2026-01-20' })
  })
})

describe('lista, cards e Kanban', () => {
  it('filtra por texto, cliente e situação, sem pôr o texto no endereço', async () => {
    const { router } = await abrir('/obras', { fichas: [{}, { nome: 'Comércio Dois', dataPrevistaConclusao: '2026-01-20' }] })
    await texto('2 obras')
    await userEvent.type(screen.getByLabelText('Pesquisar'), 'comercio')
    await texto('1 obra')
    expect(router.state.location.search).toBe('')
    await userEvent.clear(screen.getByLabelText('Pesquisar'))
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'atrasada')
    await texto('1 obra')
    expect(screen.getByRole('link', { name: 'Comércio Dois' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?situacao=atrasada')
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'arquivada')
    await texto('Nada encontrado com estes filtros')
    await clicar('Limpar filtros')
    await userEvent.click(screen.getByRole('radio', { name: 'Cards' }))
    expect(within(await screen.findByRole('list', { name: 'Obras' }, ESPERA)).getAllByRole('progressbar')).toHaveLength(2)
  })

  it('o quadro move pelo botão, avisa e leva o foco junto', async () => {
    const { leitura } = await abrir('/obras?visao=kanban', { fichas: [{}] })
    await userEvent.click(await screen.findByRole('button', { name: 'Avançar Residência Um para Projeto e engenharia' }, ESPERA))
    await texto('Residência Um passou para Projeto e engenharia.')
    expect(await leitura.obterPorId('o1')).toMatchObject({ etapa: 'projeto' })
    const coluna = await screen.findByRole('region', { name: 'Projeto e engenharia, 1 obra' }, ESPERA)
    await waitFor(() => expect(within(coluna).getByRole('link', { name: 'Residência Um' })).toHaveFocus())
  })

  it('falha ao mover é avisada, e a obra fica onde estava', async () => {
    const { gestao } = await abrir('/obras?visao=kanban', { fichas: [{}] })
    vi.spyOn(gestao, 'mudarAndamento').mockRejectedValue(new ErroDeConexao('sem_rede'))
    await userEvent.click(await screen.findByRole('button', { name: /^Avançar/ }, ESPERA))
    expect(await screen.findByRole('alert', {}, ESPERA)).toHaveTextContent('A etapa não foi alterada')
    expect(screen.getByRole('region', { name: 'Planejamento, 1 obra' })).toBeInTheDocument()
  })
})

describe('página da obra em uma empresa real', () => {
  it('RN-29: painel e lucratividade avisam que o zero não é resultado', async () => {
    const { unmount } = await abrir('', { fichas: [{}] })
    await texto('Ainda não há resultado para apurar')
    unmount()
    await abrir('/lucratividade', { fichas: [{}] })
    await texto('Ainda não há resultado para apurar')
  })

  it('RN-29: não chama de lucro o que ainda é orçamento, e diz o que não existe', async () => {
    await abrir('/obras/o1?aba=financeiro', { fichas: [{}] })
    await texto('Isto não é o lucro da obra')
    expect(screen.getByText('0,0%')).toBeInTheDocument()
    expect(screen.queryByText(/Resultado acumulado|Margem da obra/)).not.toBeInTheDocument()
    for (const aba of ['Materiais', 'Mão de obra', 'Documentos', 'Pós-obra', 'Custos']) {
      await userEvent.click(within(screen.getByRole('navigation', { name: 'Áreas da obra' })).getByRole('link', { name: aba }))
      await texto('Ainda não implementado')
    }
  })

  it('RN-28: instalador não vê valores nem equipe, e não altera', async () => {
    const { unmount } = await abrir('/obras/o1?aba=custos', { fichas: [{}], perfil: 'instalador' })
    await titulo('Residência Um')
    const abas = within(screen.getByRole('navigation', { name: 'Áreas da obra' })).getAllByRole('link').map((link) => link.textContent)
    expect(abas).toEqual(['Visão geral', 'Dados técnicos', 'Cronograma', 'Materiais', 'Mão de obra', 'Documentos', 'Histórico', 'Pós-obra'])
    expect(screen.queryByText('Valor contratado')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Avançar|Suspender/ })).not.toBeInTheDocument()
    unmount()
    await abrir('/obras/novo', { perfil: 'instalador' })
    await texto('Sem acesso')
  })

  it.each(['/obras/novo', '/obras?visao=kanban', '/obras/o1', '/obras/o1?aba=equipe'])('%s não tem violações do axe', async (caminho) => {
    const { container } = await abrir(caminho, { fichas: [{}] })
    await screen.findByRole('heading', { level: 1 }, ESPERA)
    await waitFor(() => expect(screen.queryByText('Carregando dados…')).not.toBeInTheDocument(), ESPERA)
    expect((await axe.run(container)).violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
  })
})

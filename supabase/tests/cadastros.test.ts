// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { classificacoesDoGrupo, normalizarBusca, PERMISSOES } from '../../src/domain/calculations/cadastros'
import type { GrupoDeCusto } from '../../src/domain/types'
import { abrirBanco, type Banco, lerSql, migrations } from './banco'

const uuid = (numero: number) => `bbbbbbbb-0000-4000-8000-${String(numero).padStart(12, '0')}`
const DONA = uuid(1)
const DONO = uuid(2)
const CNPJ = '12ABC34501DE35'
const NEGADO = '42501'
const DUPLICADO = '23505'
const RESTRICAO = '23514'
const CHAVE_ESTRANGEIRA = '23503'
/** O código de ON DELETE RESTRICT mudou no PostgreSQL 18. */
const EM_USO = /^(23503|23001)$/
/** O primeiro arquivo dos cadastros. Antes dele, o banco estava como nos projetos já publicados. */
const ANTES = migrations.findIndex((nome) => nome.endsWith('_cadastros_fundamentais.sql'))

let banco: Banco
let empresaA: string
let empresaB: string

const valor = async (sql: string) => Object.values((await banco.consultar(sql))[0] ?? {})[0]
const incluir = async (tabela: string, dados: Record<string, unknown>) =>
  String(await valor(`insert into public.${tabela} (${Object.keys(dados).join(', ')}) values (${
    Object.values(dados).map((dado) => (dado === null ? 'null' : `'${String(dado)}'`)).join(', ')}) returning id`))
/** Código do erro, ou null se passou. Desfaz só o comando. */
async function erroDe(acao: () => Promise<unknown>): Promise<string | null> {
  await banco.executar('savepoint tentativa')
  try {
    await acao()
    return null
  } catch (erro) {
    await banco.executar('rollback to savepoint tentativa')
    return (erro as { code: string }).code
  }
}
async function como(pessoa: string) {
  await banco.executar('reset role')
  await banco.consultar(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: 'authenticated', sub: pessoa })])
  await banco.executar('set local role authenticated')
}

beforeAll(async () => {
  // Uma empresa com registros anteriores ao arquivo, para provar que ele os preserva.
  banco = await abrirBanco(ANTES)
  for (const [pessoa, email] of [[DONA, 'a@exemplo.test'], [DONO, 'b@exemplo.test']]) {
    await banco.consultar('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())', [pessoa, email])
  }
  empresaA = String(await valor(`select privado.nova_empresa('Empresa A', '${DONA}')`))
  empresaB = String(await valor(`select privado.nova_empresa('Empresa B', '${DONO}')`))
  await banco.executar(`
    update public.categorias_custo set nome = 'Garantia e assistência' where empresa_id = '${empresaA}' and codigo = 'garantia';
    insert into public.clientes (empresa_id, tipo, nome, cidade, uf) values ('${empresaA}', 'pessoa_fisica', 'Cliente antigo', 'Cidade', 'SP');
    insert into public.fornecedores (empresa_id, nome, segmento) values ('${empresaA}', 'Fornecedor antigo', 'Módulos e afins');
    insert into public.funcionarios (empresa_id, nome, funcao, custo_hora) values ('${empresaA}', 'Pessoa antiga', 'Instalador', 4500);
    insert into public.materiais (empresa_id, codigo, descricao, unidade, classificacao) values
      ('${empresaA}', 'M-1', 'Módulo antigo', 'un', 'gerador'), ('${empresaA}', 'M-2', 'Cabo antigo', 'm', 'eletrico')`)
  for (const nome of migrations.slice(ANTES)) await banco.executar(lerSql(`migrations/${nome}`))
}, 60_000)
afterAll(() => banco.fechar())
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

describe('aplicação sobre um banco em uso', () => {
  it('passa em todas as conferências do roteiro manual', async () => {
    const linhas = await banco.consultar(lerSql('verificacao/conferir_cadastros.sql').replace(/;\s*$/, ''))
    expect(linhas).toHaveLength(7)
    expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
  })

  it('preserva os registros anteriores, com o texto e os valores nos campos novos', async () => {
    expect(await valor(`select nome from public.clientes where empresa_id = '${empresaA}'`)).toBe('Cliente antigo')
    expect(await banco.consultar('select segmento, observacoes from public.fornecedores')).toEqual([
      { segmento: 'outros', observacoes: 'Segmento anterior: Módulos e afins' },
    ])
    expect(await banco.consultar('select classificacao from public.materiais order by codigo')).toEqual([{ classificacao: 'modulos' }, { classificacao: 'diversos' }])
    expect(await valor(`select valor_hora::int from public.remuneracoes where empresa_id = '${empresaA}'`)).toBe(4500)
    expect(await valor('select count(custo_hora)::int from public.funcionarios')).toBe(0)
  })

  it('completa as 15 categorias sem mexer nas que a empresa já renomeou', async () => {
    const daEmpresa = `public.categorias_custo where empresa_id = '${empresaA}'`
    const nova = String(await valor(`select privado.nova_empresa('Empresa C', '${DONA}')`))
    const faltando = `select codigo from public.categorias_custo where empresa_id = '${nova}' except select codigo from ${daEmpresa}`
    expect(await valor(`select count(*)::int from public.categorias_custo where empresa_id = '${nova}'`)).toBe(15)
    expect(await banco.consultar(faltando)).toEqual([])
    expect(await valor(`select nome from public.categorias_custo where empresa_id = '${empresaA}' and codigo = 'garantia'`)).toBe('Garantia e assistência')
  })
})

it('RN-19: a matriz da interface é a mesma do banco', async () => {
  const doBanco = await banco.consultar(`select recurso, acao, perfil from privado.permissoes
    where recurso in (${Object.keys(PERMISSOES).map((recurso) => `'${recurso}'`).join(', ')}) and acao <> 'excluir'`)
  const chaves = doBanco.map(({ recurso, acao, perfil }) => `${String(recurso)} ${String(acao)} ${String(perfil)}`)
  const daInterface = Object.entries(PERMISSOES).flatMap(([recurso, acoes]) =>
    Object.entries(acoes).flatMap(([acao, perfis]) => perfis.map((perfil) => `${recurso} ${acao} ${perfil}`)))
  expect(chaves.sort()).toEqual(daInterface.sort())
})

describe('RN-18: registros de empresas diferentes não se ligam', () => {
  it('contato, valores e código de fornecedor exigem os dois lados na mesma empresa', async () => {
    const material = await incluir('materiais', { empresa_id: empresaB, codigo: 'M', descricao: 'M', unidade: 'un', classificacao: 'cabos' })
    const cliente = await valor(`select id from public.clientes where empresa_id = '${empresaA}'`)
    const pessoa = await valor(`select id from public.funcionarios where empresa_id = '${empresaA}'`)
    const fornecedor = await valor(`select id from public.fornecedores where empresa_id = '${empresaA}'`)
    await como(DONO)
    expect(await erroDe(() => incluir('interacoes_cliente', {
      empresa_id: empresaB, cliente_id: cliente, tipo: 'visita', descricao: 'X', ocorrido_em: '2026-01-01',
    }))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(() => incluir('remuneracoes', { empresa_id: empresaB, funcionario_id: pessoa, valor_hora: 1 }))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(() => incluir('materiais_fornecedores', {
      empresa_id: empresaB, material_id: material, fornecedor_id: fornecedor, codigo: 'X',
    }))).toBe(CHAVE_ESTRANGEIRA)
  })
})

describe('repetição dentro da empresa', () => {
  it('fornecedor: um CNPJ por empresa, e um nome quando não há CNPJ', async () => {
    await como(DONA)
    await incluir('fornecedores', { empresa_id: empresaA, nome: 'Distribuidora', segmento: 'outros', documento: CNPJ })
    expect(await erroDe(() => incluir('fornecedores', { empresa_id: empresaA, nome: 'Outra', segmento: 'outros', documento: CNPJ }))).toBe(DUPLICADO)
    expect(await erroDe(() => incluir('fornecedores', { empresa_id: empresaA, nome: ' FORNECEDOR ANTIGO', segmento: 'outros' }))).toBe(DUPLICADO)
    expect(await erroDe(() => incluir('fornecedores', { empresa_id: empresaA, nome: 'Distribuidora', segmento: 'outros' }))).toBeNull()
    await como(DONO)
    expect(await erroDe(() => incluir('fornecedores', { empresa_id: empresaB, nome: 'Distribuidora', segmento: 'outros', documento: CNPJ }))).toBeNull()
  })

  it('RN-25: um código do fornecedor aponta para um só material', async () => {
    await como(DONA)
    const fornecedor = await valor('select id from public.fornecedores')
    const [primeiro, segundo] = await banco.consultar('select id from public.materiais order by codigo')
    const associar = (material: unknown, codigo: string) => () =>
      incluir('materiais_fornecedores', { empresa_id: empresaA, material_id: material, fornecedor_id: fornecedor, codigo })
    expect(await erroDe(associar(primeiro?.id, 'X-1'))).toBeNull()
    expect(await erroDe(associar(primeiro?.id, 'X-2'))).toBeNull()
    expect(await erroDe(associar(segundo?.id, 'X-1'))).toBe(DUPLICADO)
  })
})

it('RN-03 e RN-23: a API não oferece saldo nem o antigo custo da hora', async () => {
  const colunas = await banco.consultar(`select column_name as nome from information_schema.columns where table_schema = 'public' and table_name = 'materiais'`)
  expect(colunas.filter(({ nome }) => /saldo|quantidade|custo/.test(String(nome)))).toEqual([])
  await como(DONA)
  expect(await erroDe(() => banco.consultar('select custo_hora from public.funcionarios'))).toBe(NEGADO)
  expect(await erroDe(() => banco.consultar('update public.funcionarios set custo_hora = 1'))).toBe(NEGADO)
})

it('RN-22: o histórico de contatos só cresce, e cliente com histórico não é excluído', async () => {
  await como(DONA)
  const cliente = await valor('select id from public.clientes')
  await incluir('interacoes_cliente', { empresa_id: empresaA, cliente_id: cliente, tipo: 'visita', descricao: 'Visita', ocorrido_em: '2026-01-01' })
  expect(await erroDe(() => banco.consultar(`update public.interacoes_cliente set descricao = 'Outra'`))).toBe(NEGADO)
  expect(await erroDe(() => banco.consultar('delete from public.interacoes_cliente'))).toBe(NEGADO)
  await banco.executar('reset role')
  expect(await erroDe(() => banco.consultar(`delete from public.clientes where id = '${String(cliente)}'`))).toMatch(EM_USO)
})

it('RN-24: o banco aceita as mesmas classificações que a interface oferece em cada grupo', async () => {
  const grupos: GrupoDeCusto[] = [
    'materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica', 'pos_obra', 'administrativa', 'comercial', 'veiculos', 'tecnologia', 'financeira', 'tributos',
  ]
  await como(DONA)
  for (const grupo of grupos) {
    const aceitas: string[] = []
    for (const classificacao of ['custo_direto', 'custo_indireto', 'despesa_fixa', 'despesa_variavel']) {
      const erro = await erroDe(() => incluir('categorias_custo', { empresa_id: empresaA, codigo: `t_${grupo}_${classificacao}`, nome: 'T', grupo, classificacao }))
      if (erro === null) aceitas.push(classificacao)
      else expect(erro).toBe(RESTRICAO)
    }
    expect(aceitas.sort(), grupo).toEqual([...classificacoesDoGrupo(grupo)].sort())
  }
})

it('a pesquisa ignora acentos do mesmo jeito no banco e na aplicação', async () => {
  const texto = 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ áàâãäéèêëíìîïóòôõöúùûüçñ Módulo 585 W'
  expect((await banco.consultar('select privado.normalizar($1) as texto', [texto]))[0]?.texto).toBe(normalizarBusca(texto))
})

it('RN-12: a auditoria registra a alteração sem repetir o texto de pesquisa', async () => {
  await como(DONA)
  await banco.executar(`update public.clientes set nome = 'Nome novo'`)
  const [evento] = await banco.consultar(`select antes, depois, usuario_id from public.eventos_auditoria where tabela = 'clientes' and operacao = 'UPDATE'`)
  expect(evento).toEqual({ antes: { nome: 'Cliente antigo' }, depois: { nome: 'Nome novo' }, usuario_id: DONA })
})

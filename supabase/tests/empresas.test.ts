// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco, lerSql } from './banco'

const uuid = (numero: number) => `aaaaaaaa-0000-4000-8000-${String(numero).padStart(12, '0')}`
const PESSOAS = ['dona_a', 'dono_b', 'administradora', 'financeiro', 'convidada', 'outra', 'sem_confirmar'] as const
type Pessoa = (typeof PESSOAS)[number]
const id = (pessoa: Pessoa) => uuid(PESSOAS.indexOf(pessoa) + 1)
const email = (pessoa: Pessoa) => `${pessoa}@exemplo.test`

/** CNPJ alfanumérico do exemplo publicado pela Receita Federal; não pertence a nenhuma empresa. */
const CNPJ = '12ABC34501DE35'
const NEGADO = '42501'
const RESTRICAO = '23514'

let banco: Banco
let empresaA: string
let empresaB: string

async function como(pessoa: Pessoa | null) {
  const papel = pessoa ? 'authenticated' : 'anon'
  await banco.executar('reset role')
  await banco.consultar(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: papel, ...(pessoa && { sub: id(pessoa) }) })])
  await banco.executar(`set local role ${papel}`)
}
const comoAdministradorDoBanco = () => banco.executar('reset role')

/** Motivo (HINT) ou código do erro, ou null se passou. Desfaz só o comando. */
async function erroDe(sql: string): Promise<string | null> {
  await banco.executar('savepoint tentativa')
  try {
    await banco.executar(sql)
    await banco.executar('release savepoint tentativa')
    return null
  } catch (erro) {
    await banco.executar('rollback to savepoint tentativa')
    const { hint, code } = erro as { hint?: string; code: string }
    return hint ?? code
  }
}
const valor = async (sql: string) => Object.values((await banco.consultar(sql))[0] ?? {})[0]
const contar = (origem: string) => valor(`select count(*)::int from ${origem}`)

const cadastrar = (alterar: Record<string, string> = {}) => {
  const dados: Record<string, string> = { razao_social: 'Empresa Fictícia Ltda', documento: CNPJ, cidade: 'Cidade', uf: 'SP', ...alterar }
  return `select public.cadastrar_empresa(${Object.entries(dados).map(([nome, texto]) => `p_${nome} => '${texto}'`).join(', ')})`
}
const convidar = (empresa: string, destino: string, perfil: string) =>
  `insert into public.convites (empresa_id, email, perfil) values ('${empresa}', '${destino}', '${perfil}')`
const aceitar = (convite: unknown) => `select public.aceitar_convite('${String(convite)}')`
const conviteDe = (pessoa: Pessoa) => valor(`select id from public.convites where email = '${email(pessoa)}'`)

beforeAll(async () => {
  banco = await abrirBanco()
  for (const pessoa of PESSOAS) {
    await banco.consultar(
      `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, $3, $4)`,
      [id(pessoa), email(pessoa), pessoa === 'sem_confirmar' ? null : '2026-01-01', JSON.stringify({ nome: pessoa, perfil: 'proprietario' })],
    )
  }
  await banco.executar('begin')
  await como('dona_a')
  empresaA = String(await valor(cadastrar({ nome_fantasia: 'Empresa A' })))
  await como('dono_b')
  empresaB = String(await valor(cadastrar({ nome_fantasia: 'Empresa B' })))
  await comoAdministradorDoBanco()
  await banco.executar(`insert into public.membros_empresa (empresa_id, usuario_id, perfil) values
    ('${empresaA}', '${id('administradora')}', 'administrador'), ('${empresaA}', '${id('financeiro')}', 'financeiro')`)
  await banco.executar('commit')
}, 60_000)
afterAll(() => banco.fechar())
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

it('passa em todas as conferências do roteiro manual', async () => {
  const linhas = await banco.consultar(lerSql('verificacao/conferir_autenticacao.sql').replace(/;\s*$/, ''))
  expect(linhas).toHaveLength(8)
  expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
})

describe('RN-20: cadastro de empresa', () => {
  it('cria empresa, proprietário e categorias para quem está autenticado', async () => {
    await como('outra')
    const nova = String(await valor(cadastrar({ telefone: ' 1100000000 ', cep: '01000000', regime_tributario: 'simples_nacional' })))
    const [empresa] = await banco.consultar(`select * from public.empresas`)
    expect(empresa).toMatchObject({
      id: nova, nome: 'Empresa Fictícia Ltda', razao_social: 'Empresa Fictícia Ltda', documento: CNPJ, telefone: '1100000000',
      cep: '01000000', email: null, regime_tributario: 'simples_nacional', criado_por: id('outra'),
    })
    expect(await banco.consultar('select usuario_id, perfil, ativo from public.membros_empresa')).toEqual([
      { usuario_id: id('outra'), perfil: 'proprietario', ativo: true },
    ])
    expect(await contar('public.categorias_custo')).toBe(15)
  })

  it('desfaz tudo quando um dado é recusado', async () => {
    const antes = await contar('public.empresas')
    await como('outra')
    expect(await erroDe(cadastrar({ documento: '123' }))).toBe(RESTRICAO)
    expect(await erroDe(cadastrar({ regime_tributario: 'inventado' }))).toBe(RESTRICAO)
    expect(await erroDe(cadastrar({ cidade: ' ' }))).toBe('dados_invalidos')
    await comoAdministradorDoBanco()
    expect(await contar('public.empresas')).toBe(antes)
    expect(await contar(`public.membros_empresa where usuario_id = '${id('outra')}'`)).toBe(0)
  })

  it('exige login e e-mail confirmado', async () => {
    await como(null)
    expect(await erroDe(cadastrar())).toBe(NEGADO)
    await como('sem_confirmar')
    expect(await erroDe(cadastrar())).toBe('email_nao_confirmado')
  })

  it('recusa repetir a própria empresa sem revelar que outra pessoa usa o mesmo CNPJ', async () => {
    await como('dona_a')
    expect(await erroDe(cadastrar())).toBe('empresa_repetida')
    await como('outra')
    expect(await erroDe(cadastrar())).toBeNull()
  })

  it('limita a cinco empresas por pessoa', async () => {
    await como('outra')
    for (let numero = 0; numero < 5; numero++) expect(await erroDe(cadastrar({ documento: `1234567800010${numero}` }))).toBeNull()
    expect(await erroDe(cadastrar({ documento: '12345678000109' }))).toBe('limite_de_empresas')
  })

  it('não alcança as funções internas nem grava direto nas tabelas', async () => {
    await como('outra')
    expect(await erroDe(`select privado.nova_empresa('X', '${id('outra')}')`)).toBe(NEGADO)
    expect(await erroDe('select * from privado.convites_abertos()')).toBe(NEGADO)
    expect(await erroDe(`insert into public.empresas (nome) values ('X')`)).toBe(NEGADO)
    expect(await erroDe(`insert into public.membros_empresa (empresa_id, usuario_id, perfil) values ('${empresaA}', '${id('outra')}', 'proprietario')`)).toBe(NEGADO)
  })

  it('só a direção edita os dados da empresa', async () => {
    const editar = `with alvo as (update public.empresas set razao_social = 'Nova', cep = '02000000' returning 1) select count(*)::int from alvo`
    await como('financeiro')
    expect(await valor(editar)).toBe(0)
    await como('administradora')
    expect(await valor(editar)).toBe(1)
  })
})

describe('RN-21: convites', () => {
  it('a convidada entra com o perfil do convite, uma única vez', async () => {
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('convidada'), 'comercial'))
    await como('convidada')
    expect(await contar('public.empresas')).toBe(0)
    const [convite] = await banco.consultar('select * from public.meus_convites()')
    expect(convite).toMatchObject({ empresa_nome: 'Empresa A', perfil: 'comercial' })
    expect(await valor(aceitar(convite?.id))).toBe(empresaA)
    expect(await banco.consultar('select empresa_id, perfil from public.membros_empresa')).toEqual([{ empresa_id: empresaA, perfil: 'comercial' }])
    expect(await contar('public.meus_convites()')).toBe(0)
    expect(await erroDe(aceitar(convite?.id))).toBe('convite_invalido')
  })

  it('ninguém vê nem aceita convite de outro e-mail', async () => {
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('convidada'), 'administrador'))
    const convite = await conviteDe('convidada')
    await como('outra')
    expect(await contar('public.meus_convites()')).toBe(0)
    expect(await contar('public.convites')).toBe(0)
    expect(await erroDe(aceitar(convite))).toBe('convite_invalido')
    await como(null)
    expect(await erroDe('select * from public.meus_convites()')).toBe(NEGADO)
    expect(await erroDe(aceitar(convite))).toBe(NEGADO)
  })

  it('exige e-mail confirmado para aceitar', async () => {
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('sem_confirmar'), 'comercial'))
    const convite = await conviteDe('sem_confirmar')
    await como('sem_confirmar')
    expect(await contar('public.meus_convites()')).toBe(0)
    expect(await erroDe(aceitar(convite))).toBe('convite_invalido')
  })

  it('perde o valor ao vencer, ao ser cancelado ou se quem convidou perde o poder', async () => {
    const preparar = async () => {
      await como('administradora')
      await banco.executar(convidar(empresaA, email('convidada'), 'instalador'))
      return conviteDe('convidada')
    }
    const tentar = async (convite: unknown) => {
      await como('convidada')
      return erroDe(aceitar(convite))
    }
    await banco.executar('savepoint inicio')
    let convite = await preparar()
    await comoAdministradorDoBanco()
    await banco.executar(`alter table public.convites disable trigger antes_de_atualizar; update public.convites set expira_em = now() - interval '1 second'`)
    expect(await tentar(convite)).toBe('convite_invalido')

    await banco.executar('rollback to savepoint inicio')
    convite = await preparar()
    await banco.executar(`delete from public.convites`)
    expect(await tentar(convite)).toBe('convite_invalido')

    await banco.executar('rollback to savepoint inicio')
    convite = await preparar()
    await comoAdministradorDoBanco()
    await banco.executar(`update public.membros_empresa set perfil = 'financeiro' where usuario_id = '${id('administradora')}'`)
    expect(await tentar(convite)).toBe('convite_invalido')
  })

  it('só o proprietário convida para a direção, e só para a própria empresa', async () => {
    await como('administradora')
    expect(await erroDe(convidar(empresaA, 'a@exemplo.test', 'proprietario'))).toBe(NEGADO)
    expect(await erroDe(convidar(empresaA, 'a@exemplo.test', 'administrador'))).toBe(NEGADO)
    expect(await erroDe(convidar(empresaA, 'a@exemplo.test', 'contador'))).toBeNull()
    expect(await erroDe(convidar(empresaB, 'a@exemplo.test', 'contador'))).toBe(NEGADO)
    await como('financeiro')
    expect(await erroDe(convidar(empresaA, 'b@exemplo.test', 'instalador'))).toBe(NEGADO)
    expect(await contar('public.convites')).toBe(0)
    await como('dona_a')
    expect(await erroDe(convidar(empresaA, 'c@exemplo.test', 'administrador'))).toBeNull()
    await como('dono_b')
    expect(await contar('public.convites')).toBe(0)
  })

  it('não deixa trocar o perfil, o destino, o prazo ou a autoria', async () => {
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('convidada'), 'instalador'))
    expect(await erroDe(`update public.convites set perfil = 'proprietario'`)).toBe(NEGADO)
    expect(await erroDe(`insert into public.convites (empresa_id, email, perfil, criado_por) values ('${empresaA}', 'x@exemplo.test', 'contador', null)`)).toBe(NEGADO)
    expect(await erroDe(`insert into public.convites (empresa_id, email, perfil, expira_em) values ('${empresaA}', 'x@exemplo.test', 'contador', 'infinity')`)).toBe(NEGADO)
    await banco.executar('reset role')
    await banco.executar('set local role service_role')
    expect(await erroDe(`update public.convites set perfil = 'proprietario'`)).toBe(NEGADO)
  })

  it('não devolve o acesso a quem foi desativado', async () => {
    await banco.executar(`update public.membros_empresa set ativo = false where usuario_id = '${id('financeiro')}'`)
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('financeiro'), 'administrador'))
    const convite = await conviteDe('financeiro')
    await como('financeiro')
    expect(await erroDe(aceitar(convite))).toBe('ja_participa')
  })

  it('registra convite e entrada na auditoria', async () => {
    await como('dona_a')
    await banco.executar(convidar(empresaA, email('convidada'), 'comercial'))
    const convite = await conviteDe('convidada')
    await como('convidada')
    await banco.executar(aceitar(convite))
    await como('dona_a')
    expect(await banco.consultar(
      `select tabela, operacao from public.eventos_auditoria where usuario_id = '${id('convidada')}' order by criado_em`,
    )).toEqual([{ tabela: 'convites', operacao: 'UPDATE' }, { tabela: 'membros_empresa', operacao: 'INSERT' }])
  })
})

describe('equipe', () => {
  it('só a direção lista os membros, com e-mail, e só da própria empresa', async () => {
    for (const pessoa of ['dona_a', 'administradora'] as const) {
      await como(pessoa)
      expect(await contar(`public.membros_da_empresa('${empresaA}')`)).toBe(3)
      expect(await contar(`public.membros_da_empresa('${empresaB}')`)).toBe(0)
    }
    await como('financeiro')
    expect(await contar(`public.membros_da_empresa('${empresaA}')`)).toBe(0)
    await como(null)
    expect(await erroDe(`select * from public.membros_da_empresa('${empresaA}')`)).toBe(NEGADO)
  })
})

describe('logotipo', () => {
  const enviar = (caminho: string) => `insert into storage.objects (bucket_id, name) values ('logotipos', '${caminho}')`

  it('a direção envia só no caminho da própria empresa', async () => {
    await como('dona_a')
    expect(await erroDe(enviar(`${empresaA}/logotipo`))).toBeNull()
    expect(await erroDe(enviar(`${empresaA}/outro`))).toBe(NEGADO)
    expect(await erroDe(enviar(`${empresaB}/logotipo`))).toBe(NEGADO)
    await como('financeiro')
    expect(await contar('storage.objects')).toBe(1)
    expect(await erroDe(enviar(`${empresaA}/logotipo`))).toBe(NEGADO)
    expect(await valor(`with alvo as (delete from storage.objects returning 1) select count(*)::int from alvo`)).toBe(0)
    for (const pessoa of ['dono_b', 'outra', null] as const) {
      await como(pessoa)
      expect(await contar('storage.objects')).toBe(0)
    }
  })
})

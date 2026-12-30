// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco, lerSql } from './banco'

const PERFIS = ['proprietario', 'administrador', 'financeiro', 'comercial', 'gestor_obras', 'almoxarife', 'instalador', 'contador'] as const
type Perfil = (typeof PERFIS)[number]
type Acao = 'ler' | 'criar' | 'atualizar' | 'excluir'

const uuid = (prefixo: string, numero: number) => `${prefixo.repeat(8)}-0000-4000-8000-${String(numero).padStart(12, '0')}`
const membroDeA = (perfil: Perfil) => uuid('a', PERFIS.indexOf(perfil) + 1)
const DONO_B = uuid('b', 1)
const NAS_DUAS = uuid('c', 1)
const SEM_EMPRESA = uuid('d', 1)

const CADASTROS = [
  'clientes', 'fornecedores', 'materiais', 'funcionarios', 'categorias_custo', 'obras',
  'interacoes_cliente', 'remuneracoes', 'materiais_fornecedores', 'obras_equipe', 'obras_valores',
] as const
type Cadastro = (typeof CADASTROS)[number]
const TABELAS = ['usuarios', 'convites', 'empresas', 'membros_empresa', 'eventos_auditoria', 'obras_historico',
  'notas_fiscais', 'notas_fiscais_itens', 'notas_fiscais_tributos', 'notas_fiscais_arquivos', 'importacoes_fiscais',
  'pedidos_compra', 'pedidos_compra_itens', 'pedidos_compra_historico', ...CADASTROS]

/** A matriz documentada em docs/BANCO_DE_DADOS.md, escrita de novo para conferir a do banco. */
const direcao: Perfil[] = ['proprietario', 'administrador']
const MATRIZ: Record<Cadastro, Record<Acao, Perfil[]>> = {
  clientes: {
    ler: [...direcao, 'financeiro', 'comercial', 'gestor_obras', 'contador'],
    criar: [...direcao, 'financeiro', 'comercial'], atualizar: [...direcao, 'financeiro', 'comercial'], excluir: direcao,
  },
  fornecedores: {
    ler: [...direcao, 'financeiro', 'gestor_obras', 'almoxarife', 'contador'],
    criar: [...direcao, 'financeiro'], atualizar: [...direcao, 'financeiro'], excluir: direcao,
  },
  materiais: { ler: [...PERFIS], criar: [...direcao, 'almoxarife'], atualizar: [...direcao, 'almoxarife'], excluir: direcao },
  funcionarios: { ler: [...direcao, 'financeiro', 'gestor_obras', 'contador'], criar: direcao, atualizar: direcao, excluir: direcao },
  categorias_custo: {
    ler: [...direcao, 'financeiro', 'gestor_obras', 'contador'],
    criar: [...direcao, 'financeiro'], atualizar: [...direcao, 'financeiro'], excluir: direcao,
  },
  interacoes_cliente: {
    ler: [...direcao, 'financeiro', 'comercial', 'gestor_obras'], criar: [...direcao, 'financeiro', 'comercial'], atualizar: [], excluir: [],
  },
  remuneracoes: { ler: [...direcao, 'financeiro'], criar: direcao, atualizar: direcao, excluir: [] },
  materiais_fornecedores: {
    ler: [...direcao, 'financeiro', 'gestor_obras', 'almoxarife', 'contador'],
    criar: [...direcao, 'almoxarife'], atualizar: [], excluir: [...direcao, 'almoxarife'],
  },
  obras: { ler: [...PERFIS], criar: [...direcao, 'gestor_obras'], atualizar: [...direcao, 'gestor_obras'], excluir: direcao },
  obras_equipe: {
    ler: [...direcao, 'financeiro', 'gestor_obras', 'contador'],
    criar: [...direcao, 'gestor_obras'], atualizar: [], excluir: [...direcao, 'gestor_obras'],
  },
  obras_valores: {
    ler: [...direcao, 'financeiro', 'comercial', 'gestor_obras', 'contador'],
    criar: [...direcao, 'gestor_obras'], atualizar: [...direcao, 'gestor_obras'], excluir: [],
  },
}

let banco: Banco
let empresaA: string
let empresaB: string
/** Registros de apoio de cada empresa, criados antes dos testes. */
const idDe: Record<string, Partial<Record<Cadastro, string>>> = {}
const clienteDe: Record<string, string> = {}
/** Cada pessoa tem uma só remuneração: estes funcionários ainda não a têm. */
const semValor: Record<string, string[]> = {}
/** Cada obra tem um só registro de valores. */
const obraSemValor: Record<string, string[]> = {}
const vez = (n: number | string) => (n === 'base' ? 0 : n === 'alvo' ? 1 : 2)

/** Comando que cria um registro válido. `n` evita repetir chaves únicas. */
const inserir = (tabela: Cadastro, empresa: string, n: number | string): string => {
  const comandos: Record<Cadastro, string> = {
    clientes: `(empresa_id, nome, tipo, cidade, uf) values ('${empresa}', 'Cliente ${n}', 'pessoa_fisica', 'Cidade', 'SP')`,
    fornecedores: `(empresa_id, nome) values ('${empresa}', 'Fornecedor ${n}')`,
    materiais: `(empresa_id, codigo, descricao, unidade, classificacao) values ('${empresa}', 'MAT-${n}', 'Material', 'un', 'modulos')`,
    funcionarios: `(empresa_id, nome) values ('${empresa}', 'Pessoa ${n}')`,
    categorias_custo: `(empresa_id, codigo, nome, grupo, classificacao) values ('${empresa}', 'extra_${n}', 'Extra', 'logistica', 'custo_direto')`,
    interacoes_cliente: `(empresa_id, cliente_id, tipo, descricao, ocorrido_em) values ('${empresa}', '${clienteDe[empresa]}', 'visita', 'Conversa ${n}', '2026-01-10')`,
    remuneracoes: `(empresa_id, funcionario_id, valor_hora) values ('${empresa}', '${semValor[empresa]?.[vez(n)]}', 4500)`,
    materiais_fornecedores: `(empresa_id, material_id, fornecedor_id, codigo) values ('${empresa}', '${idDe[empresa]?.materiais}', '${idDe[empresa]?.fornecedores}', 'F-${n}')`,
    obras: `(empresa_id, nome, cliente_id, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao)
      values ('${empresa}', 'Obra ${n}', '${clienteDe[empresa]}', 5850, 'Cidade', 'SP', '2026-01-10', '2026-02-10')`,
    obras_equipe: `(empresa_id, obra_id, funcionario_id) values ('${empresa}', '${idDe[empresa]?.obras}', '${semValor[empresa]?.[vez(n)]}')`,
    obras_valores: `(empresa_id, obra_id, valor_contrato) values ('${empresa}', '${obraSemValor[empresa]?.[vez(n)]}', 100)`,
  }
  return `insert into public.${tabela} ${comandos[tabela]}`
}
const COLUNA_EDITAVEL: Record<Cadastro, string> = {
  clientes: 'nome', fornecedores: 'nome', materiais: 'descricao', funcionarios: 'nome', categorias_custo: 'nome', obras: 'nome',
  interacoes_cliente: 'descricao', remuneracoes: 'valor_hora', materiais_fornecedores: 'descricao',
  obras_equipe: 'funcionario_id', obras_valores: 'custo_estimado',
}
const NUMERICAS: Cadastro[] = ['remuneracoes', 'obras_valores']
const novoValor = (tabela: Cadastro) => `${COLUNA_EDITAVEL[tabela]} = ${NUMERICAS.includes(tabela) ? 1 : tabela === 'obras_equipe' ? 'funcionario_id' : `'Novo'`}`
/** Alteração sem permissão alguma na tabela dá erro; com permissão, mas fora do alcance do perfil, não acha a linha. */
const SEM_EDICAO: Cadastro[] = ['interacoes_cliente', 'materiais_fornecedores', 'obras_equipe']
const SEM_EXCLUSAO: Cadastro[] = ['interacoes_cliente', 'remuneracoes', 'obras_valores']

/** Troca a identidade da transação, como a Data API faz a cada chamada. */
async function como(usuario: string | null, metadados: object = {}) {
  const papel = usuario ? 'authenticated' : 'anon'
  await banco.executar('reset role')
  await banco.consultar(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify({ role: papel, ...(usuario && { sub: usuario }), user_metadata: metadados }),
  ])
  await banco.executar(`set local role ${papel}`)
}
async function comoServidor() {
  await banco.executar('reset role')
  await banco.executar(`set local role service_role`)
}
const comoAdministradorDoBanco = () => banco.executar('reset role')

/** Código do erro, ou null se o comando passou. Desfaz só o comando, e não a transação do teste. */
async function erroDe(sql: string): Promise<string | null> {
  await banco.executar('savepoint tentativa')
  try {
    await banco.executar(sql)
    await banco.executar('release savepoint tentativa')
    return null
  } catch (erro) {
    await banco.executar('rollback to savepoint tentativa')
    return (erro as { code: string }).code
  }
}
const afetadas = async (sql: string) => (await banco.consultar(`with alvo as (${sql} returning 1) select count(*)::int as n from alvo`))[0]?.n
const contar = async (tabela: string, filtro = 'true') =>
  (await banco.consultar(`select count(*)::int as n from public.${tabela} where ${filtro}`))[0]?.n
const vinculo = (empresa: string, usuario: string, perfil: string) =>
  `insert into public.membros_empresa (empresa_id, usuario_id, perfil) values ('${empresa}', '${usuario}', '${perfil}')`

const NEGADO = '42501'
const CHAVE_ESTRANGEIRA = '23503'
/** Exclusão recusada: 23503 até o PostgreSQL 17, 23001 a partir do 18. */
const EM_USO = /^(23503|23001)$/
const DUPLICADO = '23505'
const RESTRICAO = '23514'

beforeAll(async () => {
  banco = await abrirBanco()
  await banco.executar('begin')
  for (const id of [...PERFIS.map(membroDeA), DONO_B, NAS_DUAS, SEM_EMPRESA]) {
    await banco.consultar(
      `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)`,
      [id, `${id}@exemplo.test`, JSON.stringify({ nome: `Pessoa ${id.slice(0, 1)}`, perfil: 'proprietario' })],
    )
  }
  const criarEmpresa = async (nome: string, dono: string) =>
    String((await banco.consultar('select privado.criar_empresa($1, $2) as id', [nome, `${dono}@EXEMPLO.test`]))[0]?.id)
  empresaA = await criarEmpresa('Empresa A', membroDeA('proprietario'))
  empresaB = await criarEmpresa('Empresa B', DONO_B)
  for (const perfil of PERFIS.slice(1)) await banco.executar(vinculo(empresaA, membroDeA(perfil), perfil))
  await banco.executar(vinculo(empresaA, NAS_DUAS, 'instalador'))
  await banco.executar(vinculo(empresaB, NAS_DUAS, 'financeiro'))
  for (const empresa of [empresaA, empresaB]) {
    idDe[empresa] = {}
    for (const tabela of CADASTROS) {
      if (tabela === 'remuneracoes') {
        const pessoas = await banco.consultar(
          `insert into public.funcionarios (empresa_id, nome) select $1, 'Sem valor ' || n from generate_series(1, 3) n returning id`, [empresa])
        semValor[empresa] = pessoas.map((pessoa) => String(pessoa.id))
      }
      if (tabela === 'obras_valores') {
        obraSemValor[empresa] = []
        for (const n of [1, 2, 3]) obraSemValor[empresa].push(String((await banco.consultar(`${inserir('obras', empresa, `sem valor ${n}`)} returning id`))[0]?.id))
      }
      const [linha] = await banco.consultar(`${inserir(tabela, empresa, 'base')} returning id`)
      idDe[empresa][tabela] = String(linha?.id)
      if (tabela === 'clientes') clienteDe[empresa] = String(linha?.id)
    }
  }
  await banco.executar('commit')
}, 60_000)
afterAll(() => banco.fechar())

// Cada teste roda em uma transação desfeita ao final.
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

describe('estrutura', () => {
  it('passa em todas as conferências do roteiro manual', async () => {
    const linhas = await banco.consultar(lerSql('verificacao/conferir_estrutura.sql').replace(/;\s*$/, ''))
    expect(linhas).toHaveLength(9)
    expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
  })

  it('a conferência acusa a falta do arquivo 4', async () => {
    await banco.executar('drop function privado.criar_empresa(text, text)')
    const linhas = await banco.consultar(lerSql('verificacao/conferir_estrutura.sql').replace(/;\s*$/, ''))
    expect(linhas.filter((linha) => linha.resultado !== 'OK').map((linha) => linha.problemas)).toEqual(['função inexistente: execute o arquivo 4'])
  })

  it('cria perfil para novos usuários, sem acesso a empresa alguma', async () => {
    expect(await contar('usuarios', `id = '${SEM_EMPRESA}' and nome = 'Pessoa d'`)).toBe(1)
    await como(SEM_EMPRESA)
    for (const tabela of TABELAS) expect(await contar(tabela), tabela).toBe(tabela === 'usuarios' ? 1 : 0)
  })

  it('RN-09: cada empresa nasce com as categorias ligadas à linha do resultado', async () => {
    const linhas = await banco.consultar(
      `select natureza, count(*)::int as n from public.categorias_custo where empresa_id = $1 and codigo not like 'extra%' group by 1 order by 1`,
      [empresaA],
    )
    expect(linhas).toEqual([
      { natureza: 'custo_direto', n: 8 }, { natureza: 'despesa_operacional', n: 3 }, { natureza: 'pos_obra', n: 3 }, { natureza: 'tributo', n: 1 },
    ])
  })

  it('RN-10: guarda centavos sem perda e recusa fração ou valor além do inteiro exato', async () => {
    const definir = (valor: string) => `update public.remuneracoes set valor_hora = ${valor} where empresa_id = '${empresaA}'`
    expect(await erroDe(definir('9007199254740991'))).toBeNull()
    expect(await contar('remuneracoes', 'valor_hora = 9007199254740991')).toBe(1)
    expect(await erroDe(definir('9007199254740992'))).toBe(RESTRICAO)
    expect(await erroDe(definir('-1'))).toBe(RESTRICAO)
    const [coluna] = await banco.consultar(
      `select data_type from information_schema.columns where table_schema = 'public' and table_name = 'remuneracoes' and column_name = 'valor_hora'`,
    )
    expect(coluna?.data_type).toBe('bigint')
  })
})

describe('integridade dos relacionamentos', () => {
  // Como administrador do banco, que ignora o RLS: a barreira aqui são só as restrições.
  it('recusa obra ligada a cliente de outra empresa ou inexistente', async () => {
    const sql = inserir('obras', empresaA, 'x')
    expect(await erroDe(sql.replace(clienteDe[empresaA]!, clienteDe[empresaB]!))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(sql.replace(clienteDe[empresaA]!, SEM_EMPRESA))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(sql)).toBeNull()
    expect(await erroDe(`update public.obras set cliente_id = '${clienteDe[empresaB]}' where empresa_id = '${empresaA}'`)).toBe(CHAVE_ESTRANGEIRA)
  })

  it('só liga funcionário a membro da mesma empresa e o preserva quando o membro sai', async () => {
    const ligar = (usuario: string) => `update public.funcionarios set usuario_id = '${usuario}' where id = '${idDe[empresaA]?.funcionarios}'`
    expect(await erroDe(ligar(DONO_B))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(ligar(membroDeA('instalador')))).toBeNull()
    await banco.executar(`delete from public.membros_empresa where usuario_id = '${membroDeA('instalador')}'`)
    expect(await contar('funcionarios', `id = '${idDe[empresaA]?.funcionarios}' and usuario_id is null`)).toBe(1)
  })

  it('não exclui o que está em uso', async () => {
    expect(await erroDe(`delete from public.clientes where id = '${clienteDe[empresaA]}'`)).toMatch(EM_USO)
    expect(await erroDe(`delete from public.empresas where id = '${empresaA}'`)).toMatch(EM_USO)
    expect(await erroDe(`delete from auth.users where id = '${DONO_B}'`)).toMatch(EM_USO)
  })

  it('RN-01 e RN-13: códigos são únicos por empresa, e não entre empresas', async () => {
    const comCodigo = (empresa: string) => inserir('obras', empresa, 'x').replace('(empresa_id,', '(codigo, empresa_id,').replace('values (', `values ('OB-X', `)
    expect(await erroDe(comCodigo(empresaA))).toBeNull()
    expect(await erroDe(comCodigo(empresaA))).toBe(DUPLICADO)
    expect(await erroDe(comCodigo(empresaB))).toBeNull()
    expect(await erroDe(inserir('materiais', empresaA, 'base'))).toBe(DUPLICADO)
  })

  it('exige datas coerentes na obra e documento compatível com o tipo de cliente', async () => {
    const obra = (mudanca: string) => erroDe(`update public.obras set ${mudanca} where empresa_id = '${empresaA}'`)
    expect(await obra(`etapa = 'concluida'`)).toBe(RESTRICAO)
    expect(await obra(`data_prevista_conclusao = '2025-01-01'`)).toBe(RESTRICAO)
    expect(await obra(`etapa = 'concluida', data_conclusao = '2026-02-01'`)).toBeNull()
    const documento = (valor: string) => erroDe(`update public.clientes set documento = '${valor}' where empresa_id = '${empresaA}'`)
    expect(await documento('00000000000000')).toBe(RESTRICAO)
    expect(await documento('00000000000')).toBeNull()
  })
})

describe('visitante sem login', () => {
  it.each(TABELAS)('não lê nem grava em %s', async (tabela) => {
    await como(null)
    expect(await erroDe(`select * from public.${tabela}`)).toBe(NEGADO)
    expect(await erroDe(`delete from public.${tabela}`)).toBe(NEGADO)
    expect(await erroDe(`truncate public.${tabela}`)).toBe(NEGADO)
    if ((CADASTROS as readonly string[]).includes(tabela)) expect(await erroDe(inserir(tabela as Cadastro, empresaA, 'x'))).toBe(NEGADO)
  })
})

describe('RN-18: isolamento entre empresas', () => {
  it.each(CADASTROS)('%s: o proprietário de A não alcança a empresa B', async (tabela) => {
    await como(membroDeA('proprietario'))
    expect(await contar(tabela, `empresa_id = '${empresaA}'`)).toBeGreaterThan(0)
    expect(await contar(tabela, `empresa_id = '${empresaB}'`)).toBe(0)
    expect(await erroDe(inserir(tabela, empresaB, 'x'))).toBe(NEGADO)
    const alterar = `update public.${tabela} set ${novoValor(tabela)} where empresa_id = '${empresaB}'`
    const excluir = `delete from public.${tabela} where empresa_id = '${empresaB}'`
    if (SEM_EDICAO.includes(tabela)) expect(await erroDe(alterar)).toBe(NEGADO)
    else expect(await afetadas(alterar)).toBe(0)
    if (SEM_EXCLUSAO.includes(tabela)) expect(await erroDe(excluir)).toBe(NEGADO)
    else expect(await afetadas(excluir)).toBe(0)
  })

  it('não vê empresa, membros, usuários nem auditoria de B', async () => {
    await como(membroDeA('proprietario'))
    expect(await contar('empresas')).toBe(1)
    expect(await contar('membros_empresa', `empresa_id = '${empresaB}'`)).toBe(0)
    expect(await contar('usuarios', `id = '${DONO_B}'`)).toBe(0)
    expect(await contar('eventos_auditoria')).toBeGreaterThan(0)
    expect(await contar('eventos_auditoria', `empresa_id = '${empresaB}'`)).toBe(0)
    expect(await afetadas(`update public.empresas set nome = 'Invasão' where id = '${empresaB}'`)).toBe(0)
  })

  it.each(CADASTROS)('%s: não transfere registro para outra empresa', async (tabela) => {
    const mover = `update public.${tabela} set empresa_id = '${empresaB}' where empresa_id = '${empresaA}'`
    await como(membroDeA('proprietario'))
    expect(await erroDe(mover)).toBe(NEGADO)
    // Nem com permissão total sobre a tabela: o gatilho também recusa.
    await comoServidor()
    expect(await erroDe(mover)).toBe(NEGADO)
  })

  it('quem está nas duas empresas usa em cada uma só o perfil que tem nela', async () => {
    await como(NAS_DUAS)
    expect(await contar('empresas')).toBe(2)
    expect(await contar('clientes', `empresa_id = '${empresaA}'`)).toBe(0)
    expect(await contar('clientes', `empresa_id = '${empresaB}'`)).toBe(1)
    expect(await erroDe(inserir('clientes', empresaA, 'x'))).toBe(NEGADO)
    expect(await erroDe(inserir('clientes', empresaB, 'x'))).toBeNull()
    expect(await erroDe(inserir('obras', empresaB, 'x'))).toBe(NEGADO)
  })

  it('vínculo inativo ou empresa suspensa perdem o acesso na hora', async () => {
    await banco.executar(`update public.membros_empresa set ativo = false where usuario_id = '${membroDeA('financeiro')}'`)
    await como(membroDeA('financeiro'))
    expect(await contar('empresas')).toBe(0)
    expect(await contar('clientes')).toBe(0)
    await comoAdministradorDoBanco()
    await banco.executar(`update public.empresas set ativa = false where id = '${empresaA}'`)
    await como(membroDeA('proprietario'))
    expect(await contar('obras')).toBe(0)
    expect(await erroDe(inserir('clientes', empresaA, 'x'))).toBe(NEGADO)
    expect(await erroDe('update public.empresas set ativa = true')).toBe(NEGADO)
  })
})

describe('RN-19: permissões por perfil', () => {
  it.each(PERFIS.flatMap((perfil) => CADASTROS.map((tabela) => [perfil, tabela] as const)))('%s em %s', async (perfil, tabela) => {
    const pode = (acao: Acao) => MATRIZ[tabela][acao].includes(perfil)
    // Registro sem dependentes, para que a exclusão teste a permissão e não a chave estrangeira.
    const [linha] = await banco.consultar(`${inserir(tabela, empresaA, 'alvo')} returning id`)
    const alvo = `id = '${String(linha?.id)}'`
    await como(membroDeA(perfil))
    expect(await contar(tabela, alvo)).toBe(pode('ler') ? 1 : 0)
    expect(await erroDe(inserir(tabela, empresaA, 'x'))).toBe(pode('criar') ? null : NEGADO)
    const alterar = `update public.${tabela} set ${novoValor(tabela)} where ${alvo}`
    const excluir = `delete from public.${tabela} where ${alvo}`
    if (SEM_EDICAO.includes(tabela)) expect(await erroDe(alterar)).toBe(NEGADO)
    else expect(await afetadas(alterar)).toBe(pode('atualizar') ? 1 : 0)
    if (SEM_EXCLUSAO.includes(tabela)) expect(await erroDe(excluir)).toBe(NEGADO)
    else expect(await afetadas(excluir)).toBe(pode('excluir') ? 1 : 0)
  })

  it('não aceita autoria, datas de controle ou identificador enviados pela aplicação', async () => {
    await como(membroDeA('proprietario'))
    for (const coluna of ['id', 'criado_por', 'criado_em', 'atualizado_em']) {
      const valor = coluna.endsWith('_em') ? 'now()' : `'${DONO_B}'`
      expect(await erroDe(`insert into public.fornecedores (empresa_id, nome, ${coluna}) values ('${empresaA}', 'X', ${valor})`), coluna).toBe(NEGADO)
    }
    await banco.executar(inserir('fornecedores', empresaA, 'autoria'))
    expect(await contar('fornecedores', `nome = 'Fornecedor autoria' and criado_por = '${membroDeA('proprietario')}'`)).toBe(1)
  })
})

describe('RN-19: elevação de privilégios', () => {
  const mudarPerfil = (usuario: string, perfil: string) =>
    `update public.membros_empresa set perfil = '${perfil}' where empresa_id = '${empresaA}' and usuario_id = '${usuario}'`

  it.each(PERFIS)('%s não altera nem remove o próprio vínculo', async (perfil) => {
    await como(membroDeA(perfil))
    expect(await afetadas(mudarPerfil(membroDeA(perfil), 'proprietario'))).toBe(0)
    expect(await afetadas(`delete from public.membros_empresa where usuario_id = '${membroDeA(perfil)}'`)).toBe(0)
  })

  it.each(PERFIS.slice(2))('%s não gerencia membros', async (perfil) => {
    await como(membroDeA(perfil))
    expect(await contar('membros_empresa')).toBe(1)
    expect(await erroDe(vinculo(empresaA, SEM_EMPRESA, 'instalador'))).toBe(NEGADO)
    expect(await afetadas(mudarPerfil(membroDeA('contador'), 'administrador'))).toBe(0)
    expect(await afetadas(mudarPerfil(membroDeA('instalador'), 'administrador'))).toBe(0)
  })

  it('administrador gerencia a equipe, mas não cria nem altera a direção', async () => {
    await como(membroDeA('administrador'))
    expect(await erroDe(vinculo(empresaA, SEM_EMPRESA, 'proprietario'))).toBe(NEGADO)
    expect(await erroDe(vinculo(empresaA, SEM_EMPRESA, 'administrador'))).toBe(NEGADO)
    expect(await erroDe(mudarPerfil(membroDeA('instalador'), 'administrador'))).toBe(NEGADO)
    expect(await afetadas(mudarPerfil(membroDeA('proprietario'), 'instalador'))).toBe(0)
    expect(await afetadas(`delete from public.membros_empresa where usuario_id = '${membroDeA('proprietario')}'`)).toBe(0)
    expect(await afetadas(mudarPerfil(membroDeA('instalador'), 'gestor_obras'))).toBe(1)
  })

  it('proprietário gerencia a direção só da própria empresa', async () => {
    await como(membroDeA('proprietario'))
    expect(await afetadas(mudarPerfil(membroDeA('administrador'), 'proprietario'))).toBe(1)
    expect(await erroDe(vinculo(empresaB, SEM_EMPRESA, 'proprietario'))).toBe(NEGADO)
    expect(await erroDe(vinculo(empresaB, membroDeA('proprietario'), 'proprietario'))).toBe(NEGADO)
  })

  it('não move um vínculo para outra pessoa ou empresa', async () => {
    await como(membroDeA('proprietario'))
    for (const coluna of ['usuario_id', 'empresa_id']) {
      expect(await erroDe(`update public.membros_empresa set ${coluna} = '${SEM_EMPRESA}'`)).toBe(NEGADO)
    }
    await comoServidor()
    expect(await erroDe(`update public.membros_empresa set usuario_id = '${SEM_EMPRESA}' where usuario_id = '${NAS_DUAS}'`)).toBe(NEGADO)
  })

  it('metadado editável pelo usuário não concede acesso', async () => {
    await como(SEM_EMPRESA, { perfil: 'proprietario', role: 'service_role', empresa_id: empresaA })
    expect(await contar('empresas')).toBe(0)
    expect(await contar('obras')).toBe(0)
    expect(await erroDe(inserir('clientes', empresaA, 'x'))).toBe(NEGADO)
  })

  it('usuário comum não cria empresa nem alcança o esquema interno', async () => {
    await como(membroDeA('proprietario'))
    expect(await erroDe(`insert into public.empresas (nome) values ('X')`)).toBe(NEGADO)
    expect(await erroDe(`select privado.criar_empresa('X', 'x@exemplo.test')`)).toBe(NEGADO)
    expect(await erroDe('select * from privado.permissoes')).toBe(NEGADO)
    expect(await erroDe(`insert into privado.permissoes values ('instalador', 'obras', 'excluir')`)).toBe(NEGADO)
    expect(await erroDe(`insert into public.usuarios (id) values ('${empresaA}')`)).toBe(NEGADO)
  })

  it('cada pessoa edita só o próprio nome', async () => {
    await como(membroDeA('proprietario'))
    expect(await afetadas(`update public.usuarios set nome = 'Novo nome'`)).toBe(1)
    expect(await contar('usuarios', `nome = 'Novo nome' and id = '${membroDeA('proprietario')}'`)).toBe(1)
  })

  it('a empresa nunca fica sem proprietário ativo, nem por fora da aplicação', async () => {
    const dono = `empresa_id = '${empresaA}' and perfil = 'proprietario'`
    expect(await erroDe(`delete from public.membros_empresa where ${dono}`)).toBe(RESTRICAO)
    expect(await erroDe(`update public.membros_empresa set ativo = false where ${dono}`)).toBe(RESTRICAO)
    expect(await erroDe(`update public.membros_empresa set perfil = 'contador' where ${dono}`)).toBe(RESTRICAO)
  })

  it('só cria empresa para quem tem e-mail confirmado', async () => {
    await banco.executar(`update auth.users set email_confirmed_at = null where id = '${SEM_EMPRESA}'`)
    expect(await erroDe(`select privado.criar_empresa('X', '${SEM_EMPRESA}@exemplo.test')`)).toBe('P0001')
  })
})

describe('RN-12: auditoria', () => {
  it('registra autor e valores de criação, alteração e exclusão', async () => {
    const autor = membroDeA('proprietario')
    await como(autor)
    const [linha] = await banco.consultar(`${inserir('fornecedores', empresaA, 'aud')} returning id`)
    const alvo = `where id = '${String(linha?.id)}'`
    await banco.executar(`update public.fornecedores set nome = 'Outro' ${alvo}`)
    await banco.executar(`update public.fornecedores set nome = 'Outro' ${alvo}`)
    await banco.executar(`delete from public.fornecedores ${alvo}`)
    const eventos = await banco.consultar(
      `select operacao, usuario_id, antes ->> 'nome' as antes, depois ->> 'nome' as depois from public.eventos_auditoria where registro_id = $1 order by criado_em`,
      [linha?.id],
    )
    // A segunda atualização não mudou nada e por isso não aparece.
    expect(eventos).toEqual([
      { operacao: 'INSERT', usuario_id: autor, antes: null, depois: 'Fornecedor aud' },
      { operacao: 'UPDATE', usuario_id: autor, antes: 'Fornecedor aud', depois: 'Outro' },
      { operacao: 'DELETE', usuario_id: autor, antes: 'Outro', depois: null },
    ])
  })

  it('só a direção consulta', async () => {
    for (const perfil of PERFIS) {
      await como(membroDeA(perfil))
      expect((await contar('eventos_auditoria')) as number > 0, perfil).toBe(direcao.includes(perfil))
    }
  })

  it('ninguém grava, altera ou apaga, nem quem ignora o RLS', async () => {
    const comandos = [`update public.eventos_auditoria set tabela = 'x'`, 'delete from public.eventos_auditoria', 'truncate public.eventos_auditoria']
    const gravar = `insert into public.eventos_auditoria (empresa_id, tabela, registro_id, operacao) values ('${empresaA}', 'x', '${empresaA}', 'INSERT')`
    await como(membroDeA('proprietario'))
    for (const sql of [...comandos, gravar]) expect(await erroDe(sql)).toBe(NEGADO)
    await comoServidor()
    for (const sql of [...comandos, gravar]) expect(await erroDe(sql)).toBe(NEGADO)
    await comoAdministradorDoBanco()
    for (const sql of comandos) expect(await erroDe(sql)).toBe(NEGADO)
  })
})

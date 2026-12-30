// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ESTRUTURAS, ETAPAS, statusDaObra, TELHADOS } from '../../src/domain/calculations/obras'
import type { SituacaoObra } from '../../src/domain/types'
import { abrirBanco, type Banco, lerSql, type Linha, migrations } from './banco'

const uuid = (numero: number) => `cccccccc-0000-4000-8000-${String(numero).padStart(12, '0')}`
const [DONA, GESTOR, INSTALADOR, FINANCEIRO, DONO_B] = [1, 2, 3, 4, 5].map(uuid) as [string, string, string, string, string]
const NEGADO = '42501'
const RESTRICAO = '23514'
const CHAVE_ESTRANGEIRA = '23503'
const ANTES = migrations.findIndex((nome) => nome.endsWith('_gestao_de_obras.sql'))
const ANO = new Date().getFullYear()

let banco: Banco
let empresaA: string
let empresaB: string
let cliente: string
let clienteB: string
let pessoas: string[]
let pessoaB: string

const valor = async (sql: string, valores?: unknown[]) => Object.values((await banco.consultar(sql, valores))[0] ?? {})[0]
const id = async (sql: string) => String(await valor(`${sql} returning id`))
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
const ficha = (mudancas: Linha = {}): Linha => ({
  nome: 'Residência', cliente_id: cliente, cidade: 'Cidade', uf: 'SP', potencia_wp: 5850, quantidade_modulos: 10,
  data_inicio: '2026-01-10', data_prevista_conclusao: '2026-02-10', ...mudancas,
})
const salvar = async (dados: Linha, { obra = null, equipe = null, valores = null, empresa = empresaA }:
  { obra?: string | null; equipe?: string[] | null; valores?: Linha | null; empresa?: string } = {}) =>
  String(await valor('select public.salvar_obra($1, $2, $3, $4, $5)', [empresa, obra, dados, equipe, valores]))
const ler = async (obra: string) => (await banco.consultar('select * from public.obras where id = $1', [obra]))[0]
const mudar = (obra: string, sql: string) => () => banco.executar(`update public.obras set ${sql} where id = '${obra}'`)

beforeAll(async () => {
  // Obras gravadas antes do arquivo, uma em cada status, para provar que ele as preserva.
  banco = await abrirBanco(ANTES)
  for (const [n, pessoa] of [DONA, GESTOR, INSTALADOR, FINANCEIRO, DONO_B].entries()) {
    await banco.consultar('insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)',
      [pessoa, `p${n}@exemplo.test`, JSON.stringify({ nome: `Pessoa ${n}` })])
  }
  empresaA = String(await valor(`select privado.nova_empresa('Empresa A', '${DONA}')`))
  empresaB = String(await valor(`select privado.nova_empresa('Empresa B', '${DONO_B}')`))
  await banco.executar(`insert into public.membros_empresa (empresa_id, usuario_id, perfil) values
    ('${empresaA}', '${GESTOR}', 'gestor_obras'), ('${empresaA}', '${INSTALADOR}', 'instalador'), ('${empresaA}', '${FINANCEIRO}', 'financeiro')`)
  const novoCliente = (empresa: string) => id(`insert into public.clientes (empresa_id, tipo, nome, cidade, uf) values ('${empresa}', 'pessoa_fisica', 'Cliente', 'Cidade', 'SP')`)
  cliente = await novoCliente(empresaA)
  clienteB = await novoCliente(empresaB)
  const novaPessoa = (empresa: string, nome: string) => id(`insert into public.funcionarios (empresa_id, nome, funcao) values ('${empresa}', '${nome}', 'Instalador')`)
  pessoas = [await novaPessoa(empresaA, 'Um'), await novaPessoa(empresaA, 'Dois')]
  pessoaB = await novaPessoa(empresaB, 'De B')
  await banco.executar(`insert into public.obras (empresa_id, codigo, nome, cliente_id, status, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao, data_conclusao)
    select '${empresaA}', codigo, codigo, '${cliente}', status, 1000, 'Cidade', 'SP', '2026-01-01', '2026-02-01', conclusao::date
    from (values ('OB-${ANO}-001', 'planejada', null), ('OB-${ANO}-002', 'em_andamento', null), ('ANTIGA-3', 'concluida', '2026-02-01'), ('ANTIGA-4', 'cancelada', null)) as o (codigo, status, conclusao)`)
  for (const nome of migrations.slice(ANTES)) await banco.executar(lerSql(`migrations/${nome}`))
}, 60_000)
afterAll(() => banco.fechar())
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

describe('aplicação sobre um banco em uso', () => {
  it('passa em todas as conferências do roteiro manual', async () => {
    const linhas = await banco.consultar(lerSql('verificacao/conferir_obras.sql').replace(/;\s*$/, ''))
    expect(linhas).toHaveLength(8)
    expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
  })

  it('preserva as obras anteriores, sem mudar o código nem o status', async () => {
    expect(await banco.consultar('select codigo, status, etapa, situacao from public.obras order by criado_em, codigo desc')).toEqual(expect.arrayContaining([
      { codigo: `OB-${ANO}-001`, status: 'planejada', etapa: 'planejamento', situacao: 'ativa' },
      { codigo: `OB-${ANO}-002`, status: 'em_andamento', etapa: 'em_instalacao', situacao: 'ativa' },
      { codigo: 'ANTIGA-3', status: 'concluida', etapa: 'concluida', situacao: 'ativa' },
      { codigo: 'ANTIGA-4', status: 'cancelada', etapa: 'planejamento', situacao: 'cancelada' },
    ]))
  })
})

describe('RN-01: código da obra', () => {
  it('é gerado em sequência por empresa e pula o que já existia', async () => {
    await como(DONA)
    const codigos = [await salvar(ficha()), await salvar(ficha())].map(async (obra) => (await ler(obra))?.codigo)
    expect(await Promise.all(codigos)).toEqual([`OB-${ANO}-003`, `OB-${ANO}-004`])
    await como(DONO_B)
    expect((await ler(await salvar(ficha({ cliente_id: clienteB }), { empresa: empresaB })))?.codigo).toBe(`OB-${ANO}-001`)
  })

  it('uma criação recusada não gasta número, e a API não escolhe nem altera o código', async () => {
    await como(DONA)
    expect(await erroDe(() => salvar(ficha({ potencia_wp: 0 })))).toBe(RESTRICAO)
    const obra = await salvar(ficha({ codigo: 'ESCOLHIDO', status: 'concluida' }))
    expect(await ler(obra)).toMatchObject({ codigo: `OB-${ANO}-003`, status: 'planejada' })
    expect(await erroDe(mudar(obra, `codigo = 'X'`))).toBe(NEGADO)
    expect(await erroDe(mudar(obra, `status = 'concluida'`))).toBe(NEGADO)
  })
})

describe('RN-26: etapa e situação', () => {
  it('o status do banco é o mesmo que a aplicação calcula, em todas as combinações', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha())
    for (const etapa of ETAPAS) {
      for (const situacao of ['ativa', 'suspensa', 'cancelada'] as SituacaoObra[]) {
        const erro = await erroDe(mudar(obra, `etapa = '${etapa}', situacao = '${situacao}', data_conclusao = ${etapa === 'concluida' ? `'2026-02-01'` : 'null'},
          motivo_situacao = ${situacao === 'ativa' ? 'null' : `'Motivo'`}`))
        if (etapa === 'concluida' && situacao !== 'ativa') expect(erro).toBe(RESTRICAO)
        else {
          expect(erro).toBeNull()
          expect((await ler(obra))?.status).toBe(statusDaObra(etapa, situacao))
        }
      }
    }
  })

  it('exige motivo para suspender ou cancelar, e data para concluir', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha())
    expect(await erroDe(mudar(obra, `situacao = 'suspensa'`))).toBe(RESTRICAO)
    expect(await erroDe(mudar(obra, `situacao = 'cancelada', motivo_situacao = ' '`))).toBe(RESTRICAO)
    expect(await erroDe(mudar(obra, `etapa = 'concluida'`))).toBe(RESTRICAO)
    expect(await erroDe(mudar(obra, `etapa = 'concluida', data_conclusao = '2025-12-31'`))).toBe(RESTRICAO)
  })

  it('RN-27: só arquiva obra concluída ou cancelada, e a arquivada não volta a andar', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha())
    expect(await erroDe(mudar(obra, 'arquivada = true'))).toBe(RESTRICAO)
    expect(await erroDe(mudar(obra, `situacao = 'cancelada', motivo_situacao = 'Desistência'`))).toBeNull()
    expect(await erroDe(mudar(obra, 'arquivada = true'))).toBeNull()
    expect(await erroDe(mudar(obra, `situacao = 'ativa', motivo_situacao = null`))).toBe(RESTRICAO)
  })

  it('o histórico registra cada mudança com autor, e ninguém o altera', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha())
    await mudar(obra, `etapa = 'projeto'`)()
    await mudar(obra, `nome = 'Outro nome'`)()
    await mudar(obra, `situacao = 'suspensa', motivo_situacao = 'Aguardando o cliente'`)()
    await como(INSTALADOR)
    expect(await banco.consultar('select evento, de, para, motivo, autor from public.obras_historico where obra_id = $1 order by criado_em', [obra])).toEqual([
      { evento: 'criacao', de: null, para: 'planejamento', motivo: null, autor: 'Pessoa 1' },
      { evento: 'etapa', de: 'planejamento', para: 'projeto', motivo: null, autor: 'Pessoa 1' },
      { evento: 'situacao', de: 'ativa', para: 'suspensa', motivo: 'Aguardando o cliente', autor: 'Pessoa 1' },
    ])
    await como(DONA)
    for (const sql of [`update public.obras_historico set motivo = 'x'`, 'delete from public.obras_historico',
      `insert into public.obras_historico (empresa_id, obra_id, evento) values ('${empresaA}', '${obra}', 'etapa')`]) {
      expect(await erroDe(() => banco.executar(sql))).toBe(NEGADO)
    }
    await como(DONO_B)
    expect(await valor('select count(*)::int from public.obras_historico')).toBe(0)
  })
})

describe('gravação em conjunto', () => {
  it('grava obra, equipe e valores, e atualiza só o que foi enviado', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha({ responsavel_tecnico_id: pessoas[0], observacoes: 'Nota' }), { equipe: pessoas, valores: { valor_contrato: 4_500_000, custo_estimado: null } })
    const equipe = async () => (await banco.consultar('select funcionario_id from public.obras_equipe where obra_id = $1', [obra])).map((linha) => linha.funcionario_id)
    const valores = async () => (await banco.consultar('select valor_contrato::float8 as contrato, custo_estimado::float8 as custo from public.obras_valores where obra_id = $1', [obra]))[0]
    expect((await equipe()).sort()).toEqual([...pessoas].sort())
    expect(await valores()).toEqual({ contrato: 4_500_000, custo: null })

    await salvar(ficha({ nome: 'Novo nome' }), { obra })
    expect(await ler(obra)).toMatchObject({ nome: 'Novo nome', responsavel_tecnico_id: null, observacoes: null })
    expect(await equipe()).toHaveLength(2)
    await salvar(ficha(), { obra, equipe: [pessoas[1]!], valores: { valor_contrato: 1, custo_estimado: 2 } })
    expect(await equipe()).toEqual([pessoas[1]])
    expect(await valores()).toEqual({ contrato: 1, custo: 2 })
  })

  it('se uma parte falha, nada é gravado', async () => {
    await como(GESTOR)
    const antes = await valor('select count(*)::int from public.obras')
    expect(await erroDe(() => salvar(ficha(), { equipe: [pessoaB] }))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(() => salvar(ficha(), { valores: { valor_contrato: -1 } }))).toBe(RESTRICAO)
    expect(await valor('select count(*)::int from public.obras')).toBe(antes)
  })

  it('a data de conclusão só existe na obra concluída, e editar a ficha não a apaga', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha({ data_conclusao: '2026-02-01' }))
    const conclusao = () => valor(`select data_conclusao::text from public.obras where id = '${obra}'`)
    expect(await conclusao()).toBeNull()
    await mudar(obra, `etapa = 'concluida', data_conclusao = '2026-02-05'`)()
    await salvar(ficha(), { obra })
    expect(await conclusao()).toBe('2026-02-05')
    await salvar(ficha({ data_conclusao: '2026-02-07' }), { obra })
    expect(await conclusao()).toBe('2026-02-07')
  })

  it('aceita as mesmas estruturas e telhados que a tela oferece', async () => {
    await como(GESTOR)
    for (const tipo of ESTRUTURAS) expect(await erroDe(() => salvar(ficha({ tipo_estrutura: tipo }))), tipo).toBeNull()
    for (const tipo of TELHADOS) expect(await erroDe(() => salvar(ficha({ tipo_telhado: tipo }))), tipo).toBeNull()
    expect(await erroDe(() => salvar(ficha({ tipo_telhado: 'inventado' })))).toBe(RESTRICAO)
  })
})

describe('RN-18 e RN-19: quem pode', () => {
  it('RN-28: instalador vê a obra, mas não o contrato nem a equipe, e não grava', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha(), { equipe: pessoas, valores: { valor_contrato: 1, custo_estimado: 1 } })
    await como(INSTALADOR)
    expect(await ler(obra)).toBeDefined()
    expect(await valor('select count(*)::int from public.obras_valores')).toBe(0)
    expect(await valor('select count(*)::int from public.obras_equipe')).toBe(0)
    expect(await erroDe(() => salvar(ficha()))).toBe(NEGADO)
    expect(await erroDe(() => salvar(ficha(), { obra }))).toBe(NEGADO)
    await como(FINANCEIRO)
    expect(await valor('select count(*)::int from public.obras_valores')).toBe(1)
    expect(await erroDe(() => salvar(ficha(), { obra, valores: { valor_contrato: 9 } }))).toBe(NEGADO)
  })

  it('não alcança nem referencia outra empresa', async () => {
    await como(GESTOR)
    const obra = await salvar(ficha())
    expect(await erroDe(() => salvar(ficha({ cliente_id: clienteB })))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(() => salvar(ficha({ responsavel_comercial_id: pessoaB })))).toBe(CHAVE_ESTRANGEIRA)
    expect(await erroDe(() => salvar(ficha(), { empresa: empresaB }))).toBe(NEGADO)
    await como(DONO_B)
    expect(await erroDe(() => salvar(ficha({ cliente_id: clienteB }), { obra, empresa: empresaB }))).toBe(NEGADO)
    expect(await erroDe(() => salvar(ficha({ cliente_id: clienteB }), { obra, empresa: empresaA }))).toBe(NEGADO)
  })

  it('visitante não executa a gravação', async () => {
    await banco.executar('set local role anon')
    expect(await erroDe(() => salvar(ficha()))).toBe(NEGADO)
  })
})

describe('RN-36: repetir o envio não cria outra obra', () => {
  const ENVIO = uuid(501)
  const partes = () => ({ equipe: [pessoas[0]!], valores: { valor_contrato: 100, custo_estimado: 50 } })

  it('o mesmo envio devolve a mesma obra; com outros dados, avisa', async () => {
    await como(GESTOR)
    const antes = Number(await valor('select count(*) from public.obras'))
    const obra = await salvar(ficha({ envio: ENVIO }), partes())
    expect(await salvar(ficha({ envio: ENVIO }), partes())).toBe(obra)
    expect(Number(await valor('select count(*) from public.obras'))).toBe(antes + 1)
    expect(Number(await valor('select count(*) from public.obras_historico where obra_id = $1', [obra]))).toBe(1)
    for (const outra of [() => salvar(ficha({ envio: ENVIO, nome: 'Outra' }), partes()), () => salvar(ficha({ envio: ENVIO }), { ...partes(), equipe: pessoas }), () => salvar(ficha({ envio: ENVIO }))]) {
      expect(await erroDe(outra)).toBe('P0001')
    }
    // A edição não depende do código.
    await salvar(ficha({ nome: 'Corrigida', envio: ENVIO }), { ...partes(), obra })
    expect((await ler(obra))?.nome).toBe('Corrigida')
  })

  it('quem não cria obras continua sem criar, com ou sem código', async () => {
    await como(INSTALADOR)
    for (const dados of [ficha(), ficha({ envio: ENVIO })]) expect(await erroDe(() => salvar(dados))).toBe(NEGADO)
  })
})

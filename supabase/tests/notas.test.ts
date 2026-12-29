// @vitest-environment node
import { createHash } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco, lerSql, type Linha } from './banco'

const uuid = (numero: number) => `dddddddd-0000-4000-8000-${String(numero).padStart(12, '0')}`
const [DONA, FINANCEIRO, CONTADOR, GESTOR, DONO_B] = [1, 2, 3, 4, 5].map(uuid) as [string, string, string, string, string]
const NEGADO = '42501'
const RESTRICAO = '23514'
const CHAVE_ESTRANGEIRA = '23503'
const DUPLICADO = '23505'
const TABELAS = ['notas_fiscais', 'notas_fiscais_itens', 'notas_fiscais_tributos', 'notas_fiscais_arquivos', 'importacoes_fiscais']
const CHAVE = '35260112ABC34501DE35550010000012341000012340'
const CNPJ = '12ABC34501DE35'

let banco: Banco
let empresaA: string
let empresaB: string
let obraA: string
let obraB: string

const valor = async (sql: string, valores?: unknown[]) => Object.values((await banco.consultar(sql, valores))[0] ?? {})[0]
const contar = (tabela: string) => valor(`select count(*)::int from public.${tabela}`)
async function erroDe(acao: () => Promise<unknown>): Promise<{ code: string; hint?: string } | null> {
  await banco.executar('savepoint tentativa')
  try {
    await acao()
    return null
  } catch (erro) {
    await banco.executar('rollback to savepoint tentativa')
    return erro as { code: string; hint?: string }
  }
}
async function como(pessoa: string) {
  await banco.executar('reset role')
  await banco.consultar(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: 'authenticated', sub: pessoa })])
  await banco.executar('set local role authenticated')
}

const nota = (mudancas: Linha = {}): Linha => ({
  chave: CHAVE, numero: '1234', serie: '1', emissao: '2026-01-10', emitida_em: '2026-01-10T10:00:00-03:00', natureza_operacao: 'Venda',
  tipo_operacao: 'saida', finalidade: 1, ambiente: 'producao', protocolo: null, autorizada_em: null,
  emitente: { documento: CNPJ, nome: 'Distribuidora Fictícia', nome_fantasia: null, inscricao_estadual: '123', cep: '13560000', endereco: 'Rua Um, 10', municipio: 'Cidade', uf: 'SP' },
  destinatario: null, valor_produtos: 100_000, valor_desconto: 0, valor_frete: null, valor_seguro: 0, valor_outras: 0, valor_total: 100_000, avisos: ['sem_protocolo'],
  ...mudancas,
})
const item = (mudancas: Linha = {}): Linha => ({
  numero: 1, codigo: 'P1', descricao: 'Cabo', ncm: '85444900', cfop: '5102', cest: null, unidade: 'M', quantidade: '3.3333', valor_unitario: '300.0030000300',
  valor_total: 100_000, valor_desconto: null, compoe_total: true, ...mudancas,
})
interface Opcoes { empresa?: string; dados?: Linha; itens?: Linha[]; tributos?: Linha[]; xml?: string; destinacao?: string; obra?: string | null; segmento?: string | null }
const importar = async ({ empresa = empresaA, dados = nota(), itens = [item()], tributos = [], xml, destinacao = 'estoque', obra = null, segmento = 'material_eletrico' }: Opcoes = {}) =>
  await valor('select public.importar_nota($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7, $8, $9)', [
    empresa, dados, JSON.stringify(itens), JSON.stringify(tributos),
    Buffer.from(xml ?? `<NFe><infNFe Id="NFe${String(dados.chave)}"/></NFe>`).toString('base64'), 'nota.xml', destinacao, obra, segmento,
  ]) as { nota_id: string; resultado: string }

beforeAll(async () => {
  banco = await abrirBanco()
  for (const [n, pessoa] of [DONA, FINANCEIRO, CONTADOR, GESTOR, DONO_B].entries()) {
    await banco.consultar('insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)',
      [pessoa, `n${n}@exemplo.test`, JSON.stringify({ nome: `Pessoa ${n}` })])
  }
  empresaA = String(await valor(`select privado.nova_empresa('Empresa A', '${DONA}')`))
  empresaB = String(await valor(`select privado.nova_empresa('Empresa B', '${DONO_B}')`))
  await banco.executar(`insert into public.membros_empresa (empresa_id, usuario_id, perfil) values
    ('${empresaA}', '${FINANCEIRO}', 'financeiro'), ('${empresaA}', '${CONTADOR}', 'contador'), ('${empresaA}', '${GESTOR}', 'gestor_obras')`)
  const novaObra = async (empresa: string) => {
    const cliente = await valor(`insert into public.clientes (empresa_id, tipo, nome, cidade, uf) values ('${empresa}', 'pessoa_fisica', 'Cliente', 'Cidade', 'SP') returning id`)
    return String(await valor(`insert into public.obras (empresa_id, nome, cliente_id, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao)
      values ('${empresa}', 'Obra', '${String(cliente)}', 1000, 'Cidade', 'SP', '2026-01-01', '2026-02-01') returning id`))
  }
  obraA = await novaObra(empresaA)
  obraB = await novaObra(empresaB)
}, 60_000)
afterAll(() => banco.fechar())
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

it('passa em todas as conferências do roteiro manual', async () => {
  const linhas = await banco.consultar(lerSql('verificacao/conferir_notas.sql').replace(/;\s*$/, ''))
  expect(linhas).toHaveLength(7)
  expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
})

describe('gravação em uma só transação', () => {
  it('grava nota, itens, tributos, fornecedor, histórico e o XML byte a byte', async () => {
    await como(FINANCEIRO)
    const xml = `<?xml version="1.0"?>\n<NFe><infNFe Id="NFe${CHAVE}"/><!-- ção --></NFe>\n`
    const { nota_id, resultado } = await importar({
      xml, obra: obraA, destinacao: 'obra',
      tributos: [{ item: 1, tributo: 'icms', cst: '00', base_calculo: 100_000, aliquota: '18.0000', valor: 0 }, { item: null, tributo: 'icms', base_calculo: null, valor: 0 }],
    })
    expect(resultado).toBe('importada')
    const [arquivo] = await banco.consultar('select conteudo, sha256 from public.notas_fiscais_arquivos where nota_id = $1', [nota_id])
    expect(Buffer.from(arquivo?.conteudo as Uint8Array).toString()).toBe(xml)
    expect(arquivo?.sha256).toBe(createHash('sha256').update(xml).digest('hex'))
    // RN-31: ausente continua nulo, zero continua zero, e nenhuma casa decimal se perde.
    expect((await banco.consultar('select valor_frete, valor_seguro::int from public.notas_fiscais'))[0]).toEqual({ valor_frete: null, valor_seguro: 0 })
    expect((await banco.consultar('select quantidade::text, valor_unitario::text, valor_desconto from public.notas_fiscais_itens'))[0])
      .toEqual({ quantidade: '3.3333', valor_unitario: '300.0030000300', valor_desconto: null })
    expect(await banco.consultar('select item, base_calculo::int, aliquota::text, valor::int from public.notas_fiscais_tributos order by item')).toEqual([
      { item: 1, base_calculo: 100_000, aliquota: '18.0000', valor: 0 }, { item: null, base_calculo: null, aliquota: null, valor: 0 }])
    expect((await banco.consultar('select nome, segmento, cidade from public.fornecedores'))[0]).toEqual({ nome: 'Distribuidora Fictícia', segmento: 'material_eletrico', cidade: 'Cidade' })
    expect(await banco.consultar('select resultado, arquivo, autor from public.importacoes_fiscais')).toEqual([{ resultado: 'importada', arquivo: 'nota.xml', autor: 'Pessoa 1' }])
  })

  it('se uma parte falha, nada é gravado', async () => {
    await como(DONA)
    const falhas: [Opcoes, string][] = [
      [{ itens: [item(), item()] }, DUPLICADO],
      [{ tributos: [{ item: 9, tributo: 'icms' }] }, CHAVE_ESTRANGEIRA],
      [{ tributos: [{ tributo: 'icms', valor: 1 }, { tributo: 'icms', valor: 2 }] }, DUPLICADO],
      [{ dados: nota({ valor_total: -1 }) }, RESTRICAO],
      [{ destinacao: 'obra' }, RESTRICAO],
      [{ obra: obraB }, CHAVE_ESTRANGEIRA],
    ]
    for (const [opcoes, codigo] of falhas) expect((await erroDe(() => importar(opcoes)))?.code).toBe(codigo)
    expect((await erroDe(() => importar({ itens: [] })))?.hint).toBe('dados_invalidos')
    expect((await erroDe(() => importar({ xml: '<outra/>' })))?.hint).toBe('dados_invalidos')
    expect((await erroDe(() => importar({ segmento: null })))?.hint).toBe('fornecedor_ausente')
    for (const tabela of [...TABELAS, 'fornecedores']) expect(await contar(tabela), tabela).toBe(0)
  })
})

describe('RN-13: sem duplicidade', () => {
  it('a segunda importação devolve a primeira, sem gravar de novo, e fica no histórico', async () => {
    await como(DONA)
    const primeira = await importar()
    expect(await importar({ destinacao: 'outra' })).toEqual({ nota_id: primeira.nota_id, resultado: 'repetida' })
    expect(await contar('notas_fiscais')).toBe(1)
    expect((await banco.consultar('select resultado from public.importacoes_fiscais order by criado_em')).map((linha) => linha.resultado)).toEqual(['importada', 'repetida'])
  })

  it('a restrição do banco vale mesmo fora da função', async () => {
    await como(DONA)
    await importar()
    await banco.executar('reset role')
    const copiar = `insert into public.notas_fiscais (empresa_id, chave, numero, serie, emissao, emitida_em, natureza_operacao, tipo_operacao, finalidade, ambiente, emitente, valor_produtos, valor_total, fornecedor_id, destinacao)
      select empresa_id, chave, numero, serie, emissao, emitida_em, natureza_operacao, tipo_operacao, finalidade, ambiente, emitente, valor_produtos, valor_total, fornecedor_id, destinacao from public.notas_fiscais`
    expect((await erroDe(() => banco.executar(copiar)))?.code).toBe(DUPLICADO)
  })

  it('empresas diferentes podem ter a mesma nota, cada uma com o seu fornecedor', async () => {
    await como(DONA)
    await importar()
    await como(DONO_B)
    expect((await importar({ empresa: empresaB })).resultado).toBe('importada')
    expect(await contar('notas_fiscais')).toBe(1)
    expect(await contar('fornecedores')).toBe(1)
  })

  it('reconhece o fornecedor pelo documento e não altera a ficha dele', async () => {
    await como(DONA)
    const fornecedor = await valor(`insert into public.fornecedores (empresa_id, nome, segmento, documento) values ('${empresaA}', 'Nome escolhido', 'equipamentos', '${CNPJ}') returning id`)
    const { nota_id } = await importar({ segmento: null })
    expect(await valor('select fornecedor_id from public.notas_fiscais where id = $1', [nota_id])).toBe(fornecedor)
    expect(await valor('select nome from public.fornecedores')).toBe('Nome escolhido')
  })
})

describe('RN-18 e RN-19: quem pode', () => {
  it('contador lê e não importa; gestor de obras não vê', async () => {
    await como(DONA)
    await importar()
    await como(CONTADOR)
    for (const tabela of TABELAS) expect(await contar(tabela), tabela).toBe(tabela === 'notas_fiscais_tributos' ? 0 : 1)
    for (const pessoa of [CONTADOR, GESTOR]) {
      await como(pessoa)
      expect((await erroDe(() => importar()))?.code).toBe(NEGADO)
      expect((await erroDe(() => banco.consultar('select public.registrar_tentativa_de_importacao($1, $2, $3)', [empresaA, 'a.xml', 'xml_invalido'])))?.code).toBe(NEGADO)
    }
    for (const tabela of TABELAS) expect(await contar(tabela), tabela).toBe(0)
  })

  it('outra empresa não lê, não grava e não corrige', async () => {
    await como(DONA)
    const { nota_id } = await importar()
    await como(DONO_B)
    for (const tabela of TABELAS) expect(await contar(tabela), tabela).toBe(0)
    expect((await erroDe(() => importar()))?.code).toBe(NEGADO)
    expect(await banco.consultar(`update public.notas_fiscais set destinacao = 'outra' where id = $1 returning id`, [nota_id])).toEqual([])
    // Nem ligar o histórico de uma empresa à nota de outra.
    expect((await erroDe(() => banco.consultar('select public.registrar_tentativa_de_importacao($1, $2, null, $3)', [empresaB, 'a.xml', nota_id])))?.code).toBe(CHAVE_ESTRANGEIRA)
  })

  it('ninguém inclui, apaga ou muda o documento diretamente; a destinação e a obra podem ser corrigidas', async () => {
    await como(DONA)
    const { nota_id } = await importar({ tributos: [{ tributo: 'icms', valor: 1 }] })
    for (const tabela of TABELAS) {
      expect((await erroDe(() => banco.executar(`delete from public.${tabela}`)))?.code, tabela).toBe(NEGADO)
      expect((await erroDe(() => banco.executar(`insert into public.${tabela} (empresa_id) values ('${empresaA}')`)))?.code, tabela).toBe(NEGADO)
    }
    expect((await erroDe(() => banco.executar('update public.notas_fiscais set valor_total = 1')))?.code).toBe(NEGADO)
    await banco.consultar(`update public.notas_fiscais set destinacao = 'obra', obra_id = $1 where id = $2`, [obraA, nota_id])
    expect((await erroDe(() => banco.consultar('update public.notas_fiscais set obra_id = $1', [obraB])))?.code).toBe(CHAVE_ESTRANGEIRA)
    expect(await valor(`select depois ->> 'destinacao' from public.eventos_auditoria where tabela = 'notas_fiscais' and operacao = 'UPDATE'`)).toBe('obra')
    // Nem quem ignora o RLS altera o que veio do XML.
    await banco.executar('reset role')
    for (const tabela of ['notas_fiscais_itens', 'notas_fiscais_tributos', 'notas_fiscais_arquivos', 'importacoes_fiscais']) {
      expect((await erroDe(() => banco.executar(`update public.${tabela} set criado_em = now()`)))?.code, tabela).toBe(NEGADO)
    }
  })

  it('visitante não executa a importação', async () => {
    await banco.executar('set local role anon')
    expect((await erroDe(() => importar()))?.code).toBe(NEGADO)
  })
})

it('RN-30: importar não cria nada além do documento, do fornecedor e do histórico', async () => {
  await como(DONA)
  await banco.executar('reset role')
  const tabelas = (await banco.consultar(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)).map((linha) => String(linha.relname))
  const total = async () => Object.fromEntries(await Promise.all(tabelas.map(async (tabela) => [tabela, await contar(tabela)] as const)))
  const antes = await total()
  await como(DONA)
  await importar({ obra: obraA, destinacao: 'obra' })
  await banco.executar('reset role')
  const depois = await total()
  expect(tabelas.filter((tabela) => antes[tabela] !== depois[tabela]).sort()).toEqual(
    ['eventos_auditoria', 'fornecedores', 'importacoes_fiscais', 'notas_fiscais', 'notas_fiscais_arquivos', 'notas_fiscais_itens'])
})

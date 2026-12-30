// @vitest-environment node
import { createHash } from 'node:crypto'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco, lerSql, type Linha } from './banco'
import { xmlDaNota } from './xml'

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
interface Opcoes { empresa?: string; dados?: Linha; itens?: Linha[]; tributos?: Linha[]; xml?: string | Buffer; destinacao?: string; obra?: string | null; segmento?: string | null }
const importar = async ({ empresa = empresaA, dados = nota(), itens = [item()], tributos = [], xml, destinacao = 'estoque', obra = null, segmento = 'material_eletrico' }: Opcoes = {}) =>
  await valor('select public.importar_nota($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7, $8, $9)', [
    empresa, dados, JSON.stringify(itens), JSON.stringify(tributos),
    Buffer.from(xml ?? xmlDaNota(dados, itens, tributos)).toString('base64'), 'nota.xml', destinacao, obra, segmento,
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
    const tributos = [{ item: 1, tributo: 'icms', cst: '00', base_calculo: 100_000, aliquota: '18.0000', valor: 0 }, { item: null, tributo: 'icms', base_calculo: null, valor: 0 }]
    const xml = `${xmlDaNota(nota(), [item()], tributos)}<!-- ção -->\n`
    const { nota_id, resultado } = await importar({ xml, obra: obraA, destinacao: 'obra', tributos })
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
      [{ itens: [item(), item()], xml: xmlDaNota(nota(), [item()]) }, DUPLICADO],
      [{ tributos: [{ item: 9, tributo: 'icms' }] }, CHAVE_ESTRANGEIRA],
      [{ tributos: [{ tributo: 'icms', valor: 1 }, { tributo: 'icms', valor: 1 }], xml: xmlDaNota(nota(), [item()], [{ tributo: 'icms', valor: 1 }]) }, DUPLICADO],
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

describe('RN-31: o banco só grava o que está no arquivo', () => {
  const [TRIBUTOS, COMPLETA] = [[{ item: 1, tributo: 'ipi', valor: 500 }, { tributo: 'ipi', valor: 500 }], nota({
    protocolo: '135', valor_frete: 10, valor_total_reforma: 100_010, destinatario: { documento: '12345678909', nome: 'Integradora  Fictícia & Cia' }, natureza_operacao: 'Venda de mercadoria' })]
  const original = xmlDaNota(COMPLETA, [item()], TRIBUTOS)

  it('recusa qualquer valor diferente do XML, mesmo com a chave certa', async () => {
    await como(FINANCEIRO)
    const emitente = COMPLETA.emitente as Linha
    const trocas: Opcoes[] = [
      ...[{ valor_total: 1 }, { valor_produtos: 1 }, { valor_frete: null }, { valor_desconto: null }, { valor_total_reforma: null }, { numero: '1235' }, { serie: '2' }, { emissao: '2026-01-11' },
        { emitida_em: '2026-01-10T11:00:00-03:00' }, { tipo_operacao: 'entrada' }, { finalidade: 2 }, { ambiente: 'homologacao' }, { protocolo: null }, { destinatario: null }, { natureza_operacao: 'Outra' },
        { emitente: { ...emitente, documento: '11222333000181' } }, { emitente: { ...emitente, nome: 'Outra' } }, { emitente: { ...emitente, uf: 'RJ' } }].map((troca) => ({ dados: { ...COMPLETA, ...troca } })),
      ...[{ numero: 2 }, { quantidade: '3.3334' }, { valor_unitario: '1' }, { valor_total: 1 }, { valor_desconto: 0 }, { descricao: 'Outro' }, { cfop: '5405' }, { ncm: null }, { compoe_total: false }]
        .map((troca) => ({ itens: [item(troca)] })),
      { itens: [item(), item({ numero: 2 })] }, { tributos: [] }, { tributos: TRIBUTOS.slice(0, 1) }, { tributos: [{ ...TRIBUTOS[0], valor: 1 }, TRIBUTOS[1]!] }, { tributos: [...TRIBUTOS, { tributo: 'pis', valor: 0 }] },
    ]
    for (const troca of trocas) {
      expect((await erroDe(() => importar({ dados: COMPLETA, itens: [item()], tributos: TRIBUTOS, xml: original, ...troca })))?.hint, JSON.stringify(troca)).toBe('dados_invalidos')
    }
    expect(await contar('notas_fiscais')).toBe(0)
    expect((await importar({ dados: COMPLETA, itens: [item()], tributos: TRIBUTOS, xml: original })).resultado).toBe('importada')
  })

  it('aceita as codificações da API e recusa DTD, outra codificação e duas notas no mesmo arquivo', async () => {
    // Direto na conferência, sem gravar: a recusa pela função pública já foi provada acima.
    const confere = async (xml: string | Buffer) => valor('select privado.nota_confere_com_xml($1, $2::jsonb, $3::jsonb, $4)', [nota(), JSON.stringify([item()]), '[]', Buffer.from(xml as string)])
    const base = xmlDaNota(nota(), [item()])
    const corpo = base.slice(base.indexOf('<nfeProc'))
    // O PostgreSQL em memória não tem a conversão de windows-1252, que é provada na integração com o Supabase.
    expect(await confere(Buffer.from(base.replace('UTF-8', 'ISO-8859-1'), 'latin1'))).toBe(true)
    expect(await confere(`\uFEFF${base}`)).toBe(true)
    expect(await confere(corpo)).toBe(true)
    expect(await confere(corpo.slice(corpo.indexOf('<NFe>'), corpo.indexOf('</nfeProc>')).replace('<NFe>', '<NFe xmlns="http://www.portalfiscal.inf.br/nfe">'))).toBe(true)
    for (const xml of [
      `<!DOCTYPE a [<!ENTITY x "y">]>${corpo}`, base.replace('UTF-8', 'UTF-7'), base.replace(' xmlns="http://www.portalfiscal.inf.br/nfe"', ''), base.replace('</nfeProc>', ''),
      Buffer.from(base, 'latin1'), corpo.replace(/<NFe>.*<\/NFe>/s, (uma) => uma + uma), base.replace('<vNF>', '<vNF>1</vNF><vNF>'), base.replace(/<vNF>.*<\/vNF>/, '<vNF>mil</vNF>'),
    ]) expect(await confere(xml), String(xml).slice(0, 90)).toBe(false)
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

// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { totaisDoPedido } from '../../src/domain/calculations/compras'
import { centavos, milesimos } from '../../src/domain/calculations/dinheiro'
import { abrirBanco, type Banco, lerSql, type Linha } from './banco'

const uuid = (numero: number) => `eeeeeeee-0000-4000-8000-${String(numero).padStart(12, '0')}`
const PERFIS = { DONA: 'proprietario', FINANCEIRO: 'financeiro', ALMOXARIFE: 'almoxarife', CONTADOR: 'contador', COMERCIAL: 'comercial', INSTALADOR: 'instalador' } as const
const pessoa = Object.fromEntries(Object.keys(PERFIS).map((nome, n) => [nome, uuid(n + 1)])) as Record<keyof typeof PERFIS, string>
const DONO_B = uuid(99)
const NEGADO = '42501'
const RESTRICAO = '23514'
const CHAVE_ESTRANGEIRA = '23503'
const ANO = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date())

let banco: Banco
let [empresaA, empresaB, obraA, obraB, fornecedorA, outroFornecedor, inativo, fornecedorB, materialA, materialB] = Array<string>(10).fill('') as [string, string, string, string, string, string, string, string, string, string]

const valor = async (sql: string, valores?: unknown[]) => Object.values((await banco.consultar(sql, valores))[0] ?? {})[0]
const contar = (tabela: string) => valor(`select count(*)::int from public.${tabela}`)
async function erroDe(acao: () => Promise<unknown>): Promise<string | null> {
  await banco.executar('savepoint tentativa')
  try {
    await acao()
    return null
  } catch (erro) {
    await banco.executar('rollback to savepoint tentativa')
    const { code, hint } = erro as { code: string; hint?: string }
    return code === 'P0001' ? hint ?? code : code
  }
}
async function como(quem: string) {
  await banco.executar('reset role')
  await banco.consultar(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: 'authenticated', sub: quem })])
  await banco.executar('set local role authenticated')
}

const item = (mudancas: Linha = {}): Linha => ({ material_id: null, descricao: 'Cabo solar', unidade: 'm', quantidade: 100_000, valor_unitario: 650, ...mudancas })
const ficha = (mudancas: Linha = {}): Linha => ({
  fornecedor_id: fornecedorA, destinacao: 'obra', obra_id: obraA, categoria: 'materiais', data_pedido: '2026-03-01', previsao_entrega: null,
  condicoes_pagamento: null, observacoes: null, valor_frete: 0, valor_outras: 0, valor_desconto: 0, ...mudancas,
})
const salvar = async (mudancas: Linha = {}, itens: Linha[] = [item()], pedido: string | null = null, versao: number | null = null, empresa = empresaA) =>
  String(await valor('select public.salvar_pedido($1, $2, $3, $4::jsonb, $5::jsonb)', [empresa, pedido, versao, ficha(mudancas), JSON.stringify(itens)]))
const mudar = (pedido: string, versao: number, status: string, motivo: string | null = null, empresa = empresaA) =>
  banco.consultar('select public.mudar_pedido($1, $2, $3, $4, $5)', [empresa, pedido, versao, status, motivo])
const vincular = (nota: string, pedido: string | null, empresa = empresaA) =>
  banco.consultar('select public.vincular_nota_ao_pedido($1, $2, $3)', [empresa, nota, pedido])
const historico = (pedido: string) =>
  banco.consultar('select evento, de, para, detalhe, valor_total::int, autor from public.pedidos_compra_historico where pedido_id = $1 order by criado_em', [pedido])

let sequencia = 0
/** Nota já gravada, sem passar pela leitura do XML, que tem os próprios testes. */
async function nota(fornecedor = fornecedorA, mudancas: Linha = {}) {
  await banco.executar('reset role')
  sequencia += 1
  const linha = {
    empresa_id: empresaA, fornecedor_id: fornecedor, chave: String(sequencia).padStart(44, '0'), numero: String(9000 + sequencia), serie: '1', emissao: '2026-03-10', emitida_em: '2026-03-10T10:00:00-03:00', natureza_operacao: 'Venda',
    tipo_operacao: 'saida', finalidade: 1, ambiente: 'producao', emitente: { documento: '1', nome: 'X' }, valor_produtos: 1, valor_total: 40_000, destinacao: 'estoque', ...mudancas,
  }
  const colunas = Object.keys(linha)
  return String(await valor(`insert into public.notas_fiscais (${colunas.join(', ')}) select ${colunas.join(', ')} from jsonb_populate_record(null::public.notas_fiscais, $1::jsonb) returning id`, [linha]))
}

beforeAll(async () => {
  banco = await abrirBanco()
  for (const [nome, id] of [...Object.entries(pessoa), ['DONO_B', DONO_B] as const]) {
    await banco.consultar('insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3)', [id, `${nome.toLowerCase()}@exemplo.test`, JSON.stringify({ nome })])
  }
  empresaA = String(await valor(`select privado.nova_empresa('Empresa A', '${pessoa.DONA}')`))
  empresaB = String(await valor(`select privado.nova_empresa('Empresa B', '${DONO_B}')`))
  for (const [nome, perfil] of Object.entries(PERFIS)) {
    if (nome !== 'DONA') await banco.consultar('insert into public.membros_empresa (empresa_id, usuario_id, perfil) values ($1, $2, $3)', [empresaA, pessoa[nome as keyof typeof PERFIS], perfil])
  }
  const novaObra = async (empresa: string) => {
    const cliente = await valor(`insert into public.clientes (empresa_id, tipo, nome, cidade, uf) values ('${empresa}', 'pessoa_fisica', 'Cliente', 'Cidade', 'SP') returning id`)
    return String(await valor(`insert into public.obras (empresa_id, nome, cliente_id, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao)
      values ('${empresa}', 'Obra', '${String(cliente)}', 1000, 'Cidade', 'SP', '2026-01-01', '2026-02-01') returning id`))
  }
  const novoFornecedor = async (empresa: string, nome: string, ativo = true) =>
    String(await valor('insert into public.fornecedores (empresa_id, nome, segmento, ativo) values ($1, $2, $3, $4) returning id', [empresa, nome, 'material_eletrico', ativo]))
  const novoMaterial = async (empresa: string) =>
    String(await valor(`insert into public.materiais (empresa_id, codigo, descricao, classificacao, unidade) values ('${empresa}', 'CB1', 'Cabo', 'cabos', 'm') returning id`))
  obraA = await novaObra(empresaA)
  obraB = await novaObra(empresaB)
  fornecedorA = await novoFornecedor(empresaA, 'Distribuidora Fictícia')
  outroFornecedor = await novoFornecedor(empresaA, 'Outro Fictício')
  inativo = await novoFornecedor(empresaA, 'Inativo Fictício', false)
  fornecedorB = await novoFornecedor(empresaB, 'Fornecedor de B')
  materialA = await novoMaterial(empresaA)
  materialB = await novoMaterial(empresaB)
}, 60_000)
afterAll(() => banco.fechar())
beforeEach(async () => { await banco.executar('begin') })
afterEach(async () => { await banco.executar('rollback') })

it('passa em todas as conferências do roteiro manual', async () => {
  const linhas = await banco.consultar(lerSql('verificacao/conferir_compras.sql').replace(/;\s*$/, ''))
  expect(linhas).toHaveLength(6)
  expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
})

it('passa em todas as conferências do arquivo de correções', async () => {
  const linhas = await banco.consultar(lerSql('verificacao/conferir_correcoes.sql').replace(/;\s*$/, ''))
  expect(linhas).toHaveLength(5)
  expect(linhas.filter((linha) => linha.resultado !== 'OK')).toEqual([])
})

describe('RN-36: repetir o envio não cria outro pedido', () => {
  const [ENVIO, OUTRO] = [uuid(501), uuid(502)]

  it('o mesmo envio devolve o mesmo pedido, sem gastar número, versão ou histórico', async () => {
    await como(pessoa.ALMOXARIFE)
    const pedido = await salvar({ envio: ENVIO })
    expect(await salvar({ envio: ENVIO })).toBe(pedido)
    const outro = await salvar({ envio: OUTRO })
    expect(await banco.consultar('select id, numero, versao from public.pedidos_compra order by numero')).toEqual([
      { id: pedido, numero: `PC-${ANO}-001`, versao: 1 }, { id: outro, numero: `PC-${ANO}-002`, versao: 1 }])
    expect(await historico(pedido)).toHaveLength(1)
    // Mesmo depois de aprovado, a resposta que se perdeu continua sendo a mesma.
    await como(pessoa.DONA)
    await mudar(pedido, 1, 'aprovado')
    await como(pessoa.ALMOXARIFE)
    expect(await salvar({ envio: ENVIO })).toBe(pedido)
  })

  it('com outros dados, avisa em vez de descartar a mudança ou criar outro', async () => {
    await como(pessoa.DONA)
    await salvar({ envio: ENVIO })
    expect(await erroDe(() => salvar({ envio: ENVIO, valor_frete: 1 }))).toBe('envio_alterado')
    expect(await erroDe(() => salvar({ envio: ENVIO }, [item({ quantidade: 1 })]))).toBe('envio_alterado')
    await como(pessoa.FINANCEIRO)
    expect(await erroDe(() => salvar({ envio: ENVIO }))).toBe('envio_alterado')
    expect(await contar('pedidos_compra')).toBe(1)
  })

  it('o envio recusado não fica registrado, e sem código tudo continua como antes', async () => {
    await como(pessoa.DONA)
    expect(await erroDe(() => salvar({ envio: ENVIO, fornecedor_id: inativo }))).toBe('fornecedor_inativo')
    await salvar({ envio: ENVIO })
    await salvar()
    await salvar()
    expect(await contar('pedidos_compra')).toBe(3)
  })

  it('RN-18: o código de uma empresa não vale em outra, e ninguém lê ou grava os envios', async () => {
    await como(pessoa.DONA)
    const pedido = await salvar({ envio: ENVIO })
    await como(DONO_B)
    expect(await salvar({ envio: ENVIO, fornecedor_id: fornecedorB, obra_id: obraB }, [item()], null, null, empresaB)).not.toBe(pedido)
    for (const sql of ['select * from privado.envios', `select privado.envio_repetido('${empresaA}', 'pedidos_compra', '${ENVIO}', 'x')`, `select privado.anotar_envio('${empresaA}', 'obras', '${OUTRO}', 'x', '${pedido}')`]) {
      expect(await erroDe(() => banco.consultar(sql)), sql).toBe(NEGADO)
    }
  })
})

describe('gravação do pedido', () => {
  it('RN-33: o banco dá o número, em sequência por empresa e ano', async () => {
    await como(pessoa.ALMOXARIFE)
    const [primeiro, segundo] = [await salvar(), await salvar()]
    expect(await banco.consultar('select id, numero, status, versao from public.pedidos_compra order by numero')).toEqual([
      { id: primeiro, numero: `PC-${ANO}-001`, status: 'rascunho', versao: 1 }, { id: segundo, numero: `PC-${ANO}-002`, status: 'rascunho', versao: 1 }])
    await como(DONO_B)
    await salvar({ fornecedor_id: fornecedorB, obra_id: obraB }, [item()], null, null, empresaB)
    expect(await valor('select numero from public.pedidos_compra')).toBe(`PC-${ANO}-001`)
  })

  it('RN-34: o total calculado pelo banco é igual ao da tela', async () => {
    await como(pessoa.DONA)
    const itens = [[1_500, 333], [500, 1], [499, 1], [2_500, 1], [1_000_000_000, 1_000_000_000], [333_333, 12_345]]
      .map(([quantidade, unitario]) => ({ quantidade: milesimos(quantidade ?? 0), valorUnitario: centavos(unitario ?? 0) }))
    const adicionais = { valorFrete: centavos(15_000), valorOutras: centavos(1), valorDesconto: centavos(7) }
    await salvar({ valor_frete: 15_000, valor_outras: 1, valor_desconto: 7 }, itens.map(({ quantidade, valorUnitario }) => item({ quantidade, valor_unitario: valorUnitario })))
    const [gravado] = await banco.consultar('select valor_itens::text, valor_total::text from public.pedidos_compra')
    const { valorItens, valorTotal } = totaisDoPedido({ ...adicionais, itens: itens.map((linha) => ({ ...linha, materialId: null, descricao: '', unidade: '' })) })
    expect(gravado).toEqual({ valor_itens: String(valorItens), valor_total: String(valorTotal) })
  })

  it('total, situação e número enviados pela tela são ignorados', async () => {
    await como(pessoa.FINANCEIRO)
    await salvar({ status: 'aprovado', numero: 'X', valor_itens: 1, valor_total: 1, versao: 9, empresa_id: empresaB })
    expect(await banco.consultar('select empresa_id, status, numero, valor_total::int, versao from public.pedidos_compra')).toEqual([
      { empresa_id: empresaA, status: 'rascunho', numero: `PC-${ANO}-001`, valor_total: 65_000, versao: 1 }])
  })

  it('recusa dado inválido e referência de outra empresa', async () => {
    await como(pessoa.DONA)
    const falhas: [Linha, Linha[], string][] = [
      [{}, [], 'dados_invalidos'],
      [{}, Array.from({ length: 201 }, () => item()), 'dados_invalidos'],
      [{ obra_id: null }, [item()], RESTRICAO],
      [{ destinacao: 'estoque' }, [item()], RESTRICAO],
      [{ previsao_entrega: '2026-02-28' }, [item()], RESTRICAO],
      [{ valor_desconto: 65_001 }, [item()], RESTRICAO],
      [{ categoria: 'mao_de_obra' }, [item()], RESTRICAO],
      [{}, [item({ quantidade: 0 })], RESTRICAO],
      [{}, [item({ descricao: ' ' })], RESTRICAO],
      [{ fornecedor_id: fornecedorB }, [item()], CHAVE_ESTRANGEIRA],
      [{ obra_id: obraB }, [item()], CHAVE_ESTRANGEIRA],
      [{}, [item({ material_id: materialB })], CHAVE_ESTRANGEIRA],
      [{ fornecedor_id: inativo }, [item()], 'fornecedor_inativo'],
    ]
    for (const [mudancas, itens, esperado] of falhas) expect(await erroDe(() => salvar(mudancas, itens)), JSON.stringify(mudancas)).toBe(esperado)
    expect(await contar('pedidos_compra')).toBe(0)
    // Uma falha não gasta número.
    await salvar()
    expect(await valor('select numero from public.pedidos_compra')).toBe(`PC-${ANO}-001`)
  })

  it('RN-33: editar troca os itens, e quem viu a versão antiga é avisado', async () => {
    await como(pessoa.DONA)
    const pedido = await salvar()
    await salvar({ destinacao: 'estoque', obra_id: null }, [item({ material_id: materialA, quantidade: 1_000 }), item({ descricao: 'Conector' })], pedido, 1)
    expect(await banco.consultar('select versao, valor_total::int, obra_id, busca from public.pedidos_compra')).toEqual([
      { versao: 2, valor_total: 65_650, obra_id: null, busca: `pc-${ANO}-001 distribuidora ficticia  cabo solar conector` }])
    expect(await contar('pedidos_compra_itens')).toBe(2)
    expect(await erroDe(() => salvar({}, [item()], pedido, 1))).toBe('pedido_alterado')
    expect(await erroDe(() => mudar(pedido, 1, 'aprovado'))).toBe('pedido_alterado')
    expect(await erroDe(() => mudar(pedido, null as unknown as number, 'aprovado'))).toBe('pedido_alterado')
  })
})

describe('RN-33: situação', () => {
  it('só a direção aprova, e o histórico guarda quem, quando e por quanto', async () => {
    await como(pessoa.FINANCEIRO)
    const pedido = await salvar()
    expect(await erroDe(() => mudar(pedido, 1, 'aprovado'))).toBe(NEGADO)
    await como(pessoa.DONA)
    await mudar(pedido, 1, 'aprovado')
    expect(await erroDe(() => salvar({}, [item()], pedido, 2))).toBe('mudanca_invalida')
    await como(pessoa.FINANCEIRO)
    expect(await erroDe(() => mudar(pedido, 2, 'cancelado', 'x'))).toBe(NEGADO)
    expect(await erroDe(() => mudar(pedido, 2, 'rascunho', 'x'))).toBe(NEGADO)
    await mudar(pedido, 2, 'encerrado')
    expect(await erroDe(() => mudar(pedido, 3, 'aprovado'))).toBe(NEGADO)
    await como(pessoa.DONA)
    await mudar(pedido, 3, 'aprovado')
    expect(await erroDe(() => mudar(pedido, 4, 'rascunho', '  '))).toBe('dados_invalidos')
    await mudar(pedido, 4, 'rascunho', 'Preço errado')
    await mudar(pedido, 5, 'cancelado', 'Desistência')
    expect(await erroDe(() => mudar(pedido, 6, 'rascunho', 'x'))).toBe('mudanca_invalida')
    expect((await historico(pedido)).map((linha) => [linha.evento, linha.de, linha.para, linha.detalhe, linha.valor_total, linha.autor])).toEqual([
      ['criacao', null, 'rascunho', null, 65_000, 'FINANCEIRO'],
      ['status', 'rascunho', 'aprovado', null, 65_000, 'DONA'],
      ['status', 'aprovado', 'encerrado', null, 65_000, 'FINANCEIRO'],
      ['status', 'encerrado', 'aprovado', null, 65_000, 'DONA'],
      ['status', 'aprovado', 'rascunho', 'Preço errado', 65_000, 'DONA'],
      ['status', 'rascunho', 'cancelado', 'Desistência', 65_000, 'DONA'],
    ])
  })

  it('não aprova sem valor, com fornecedor inativo ou para obra cancelada', async () => {
    await como(pessoa.DONA)
    const semValor = await salvar({}, [item({ valor_unitario: 0 })])
    const pedido = await salvar()
    expect(await erroDe(() => mudar(semValor, 1, 'aprovado'))).toBe('pedido_sem_valor')
    await banco.executar(`update public.fornecedores set ativo = false where id = '${fornecedorA}'`)
    expect(await erroDe(() => mudar(pedido, 1, 'aprovado'))).toBe('fornecedor_inativo')
    // Editar o rascunho com o mesmo fornecedor continua possível.
    await salvar({}, [item()], pedido, 1)
    await banco.executar('reset role')
    await banco.executar(`update public.fornecedores set ativo = true where id = '${fornecedorA}'; update public.obras set situacao = 'cancelada', motivo_situacao = 'x' where id = '${obraA}'`)
    await como(pessoa.DONA)
    expect(await erroDe(() => mudar(pedido, 2, 'aprovado'))).toBe('obra_encerrada')
  })
})

describe('RN-35: nota vinculada', () => {
  it('liga e desliga a nota do mesmo fornecedor, sem gerar custo nem mudar a nota', async () => {
    const recebida = await nota()
    await como(pessoa.DONA)
    const [pedido, outro] = [await salvar(), await salvar()]
    expect(await erroDe(() => vincular(recebida, pedido))).toBe('mudanca_invalida')
    await mudar(pedido, 1, 'aprovado')
    await mudar(outro, 1, 'aprovado')
    await como(pessoa.FINANCEIRO)
    await vincular(recebida, pedido)
    await vincular(recebida, pedido)
    expect(await erroDe(() => vincular(recebida, outro))).toBe('nota_ja_vinculada')
    await como(pessoa.DONA)
    expect(await erroDe(() => mudar(pedido, 2, 'cancelado', 'x'))).toBe('pedido_com_notas')
    expect(await erroDe(() => mudar(pedido, 2, 'rascunho', 'x'))).toBe('pedido_com_notas')
    await vincular(recebida, null)
    expect(await valor('select pedido_id from public.notas_fiscais')).toBeNull()
    expect((await historico(pedido)).slice(2).map((linha) => [linha.evento, linha.detalhe])).toEqual([
      ['nota_vinculada', String(9000 + sequencia)], ['nota_desvinculada', String(9000 + sequencia)]])
    await mudar(pedido, 2, 'cancelado', 'x')
  })

  it('recusa nota de outro fornecedor, devolução, nota de entrada e nota de homologação', async () => {
    const recusadas = [await nota(outroFornecedor), await nota(fornecedorA, { finalidade: 4 }), await nota(fornecedorA, { tipo_operacao: 'entrada' }), await nota(fornecedorA, { ambiente: 'homologacao' })]
    await como(pessoa.DONA)
    const pedido = await salvar()
    await mudar(pedido, 1, 'aprovado')
    for (const recusada of recusadas) expect(await erroDe(() => vincular(recusada, pedido))).toBe('nota_incompativel')
  })

  it('nota de homologação já vinculada antes da regra pode ser desvinculada', async () => {
    await como(pessoa.DONA)
    const pedido = await salvar()
    const antiga = await nota(fornecedorA, { ambiente: 'homologacao', pedido_id: pedido })
    await como(pessoa.DONA)
    await vincular(antiga, null)
    expect(await valor('select pedido_id from public.notas_fiscais where id = $1', [antiga])).toBeNull()
  })

  it('o vínculo só muda pela função, e não quem não cuida das notas', async () => {
    const recebida = await nota()
    await como(pessoa.DONA)
    const pedido = await salvar()
    await mudar(pedido, 1, 'aprovado')
    expect(await erroDe(() => banco.consultar('update public.notas_fiscais set pedido_id = $1', [pedido]))).toBe(NEGADO)
    for (const quem of [pessoa.ALMOXARIFE, pessoa.CONTADOR, DONO_B]) {
      await como(quem)
      expect(await erroDe(() => vincular(recebida, pedido))).toBe(NEGADO)
    }
  })
})

describe('acesso', () => {
  it('RN-19: cada perfil lê ou grava conforme a matriz', async () => {
    await como(pessoa.DONA)
    await salvar()
    for (const [quem, le, grava] of [['ALMOXARIFE', 1, 'gravou'], ['CONTADOR', 1, NEGADO], ['COMERCIAL', 0, NEGADO], ['INSTALADOR', 0, NEGADO]] as const) {
      await como(pessoa[quem])
      for (const tabela of ['pedidos_compra', 'pedidos_compra_itens', 'pedidos_compra_historico']) expect(await contar(tabela), quem).toBe(le)
      expect(await erroDe(async () => { await salvar(); throw Object.assign(new Error(), { code: 'gravou' }) }), quem).toBe(grava)
    }
  })

  it('RN-18: outra empresa não vê, não grava e não muda', async () => {
    await como(pessoa.DONA)
    const pedido = await salvar()
    await como(DONO_B)
    expect(await contar('pedidos_compra')).toBe(0)
    expect(await erroDe(() => salvar())).toBe(NEGADO)
    expect(await erroDe(() => mudar(pedido, 1, 'aprovado'))).toBe(NEGADO)
    // Com a própria empresa, o pedido alheio é inexistente.
    expect(await erroDe(() => mudar(pedido, 1, 'aprovado', null, empresaB))).toBe(NEGADO)
    expect(await erroDe(() => salvar({ fornecedor_id: fornecedorB, obra_id: obraB }, [item()], pedido, 1, empresaB))).toBe(NEGADO)
  })

  it('ninguém grava direto nas tabelas nem chama as funções internas', async () => {
    await como(pessoa.DONA)
    const pedido = await salvar()
    for (const sql of [
      `update public.pedidos_compra set status = 'aprovado'`, 'delete from public.pedidos_compra', 'update public.pedidos_compra_itens set valor_unitario = 1',
      'delete from public.pedidos_compra_historico', `insert into public.pedidos_compra_historico (empresa_id, pedido_id, evento, valor_total) values ('${empresaA}', '${pedido}', 'status', 1)`,
      `select privado.anotar_pedido('${pedido}', 'status', 'rascunho', 'aprovado', null)`, `select privado.abrir_pedido('${empresaA}', '${pedido}', 1)`,
    ]) expect(await erroDe(() => banco.consultar(sql)), sql).toBe(NEGADO)
    await banco.executar('reset role')
    expect(await contar(`eventos_auditoria where tabela like 'pedidos_compra%'`)).toBeGreaterThan(0)
  })
})

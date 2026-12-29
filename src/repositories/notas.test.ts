import { afterEach, describe, expect, it, vi } from 'vitest'
import { criarClienteApi } from './api/cliente'
import { criarLeitorDeNotas } from './api/notas'
import { ErroDeAcesso, RECUSAS_DA_IMPORTACAO } from './erros'
import { criarCliente } from './supabase/cliente'
import { criarNotasSupabase } from './supabase/notas'

const ID = '00000000-0000-4000-8000-000000000001'
const NOTA = {
  chave: 'c', numero: '1', serie: '1', emissao: '2026-12-10', natureza_operacao: 'Venda', tipo_operacao: 'saida', finalidade: 1, ambiente: 'producao', protocolo: null,
  autorizada_em: null, emitente: { nome: 'Um', documento: 'D' }, destinatario: null, valor_produtos: 100, valor_desconto: 0, valor_frete: null, valor_seguro: null,
  valor_outras: null, valor_total: 100, valor_total_reforma: null, avisos: [],
}
const TRIBUTO = { item: null, tributo: 'icms', cst: null, base_calculo: 0, aliquota: null, valor: null }

afterEach(() => vi.unstubAllGlobals())

describe('API de notas', () => {
  const leitor = criarLeitorDeNotas(criarClienteApi({ endereco: 'https://api.exemplo.test', obterToken: async () => 'token' }))
  const responder = (corpo: unknown, status = 200) => {
    const chamar = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(corpo), { status }))
    vi.stubGlobal('fetch', chamar)
    return chamar
  }

  it('envia o arquivo byte a byte e mantém ausente diferente de zero (RN-31)', async () => {
    const chamar = responder({ nota: NOTA, itens: [], tributos: [TRIBUTO], fornecedor: null, nota_existente: ID })
    // ISO-8859-1: lido como texto, este byte se perderia.
    const previa = await leitor.analisar('e1', new File([new Uint8Array([0x3c, 0xe3])], 'nota.xml'))
    const [url, opcoes] = chamar.mock.calls[0]!
    expect([url, opcoes?.method]).toEqual(['https://api.exemplo.test/api/v1/empresas/e1/notas/analise', 'POST'])
    expect(JSON.parse(opcoes?.body as string)).toEqual({ arquivo: 'nota.xml', conteudo: btoa('\x3c\xe3') })
    expect(previa.nota).toMatchObject({ valorDesconto: 0, valorFrete: null, emitente: { nome: 'Um', uf: null } })
    expect(previa.tributos[0]).toMatchObject({ baseCalculo: 0, valor: null })
    expect(previa.notaExistente).toBe(ID)
  })

  it('confirma com a decisão da pessoa', async () => {
    const chamar = responder({ nota_id: ID, resultado: 'repetida' })
    expect(await leitor.confirmar('e1', new File(['x'], 'n.xml'), { destinacao: 'estoque', obraId: null, cadastrarFornecedor: 'outros' })).toEqual({ id: ID, repetida: true })
    expect(JSON.parse(chamar.mock.calls[0]?.[1]?.body as string)).toMatchObject({ destinacao: 'estoque', obra_id: null, cadastrar_fornecedor: 'outros' })
  })

  it.each([...RECUSAS_DA_IMPORTACAO, 'registro_indisponivel'] as const)('traduz a recusa %s', async (codigo) => {
    responder({ erro: { codigo } }, 422)
    await expect(leitor.analisar('e1', new File(['x'], 'n.xml'))).rejects.toThrow(new ErroDeAcesso(codigo))
  })
})

describe('notas no Supabase', () => {
  const notas = criarNotasSupabase(async () => criarCliente({ url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' }), 'emp-1')
  function simular(respostas: Record<string, unknown[]>) {
    const pedidos: URL[] = []
    vi.stubGlobal('fetch', vi.fn(async (endereco: string | URL) => {
      const url = new URL(endereco)
      pedidos.push(url)
      const linhas = respostas[url.pathname.replace('/rest/v1/', '')] ?? []
      const inicio = Number(url.searchParams.get('offset') ?? 0)
      const pagina = linhas.slice(inicio, inicio + Number(url.searchParams.get('limit') ?? 1000))
      return new Response(JSON.stringify(pagina), { status: 200, headers: { 'content-type': 'application/json', 'content-range': `0-0/${linhas.length}` } })
    }))
    return pedidos
  }

  it('pesquisa e filtra sempre na empresa aberta', async () => {
    const pedidos = simular({})
    await notas.pagina({ termo: 'solar%', filtros: { destinacao: 'obra', obraId: ID, mes: '2026-12' }, pagina: 1, porPagina: 20 })
    const { searchParams } = pedidos[0]!
    expect(searchParams.get('empresa_id')).toBe('eq.emp-1')
    expect(searchParams.getAll('emissao')).toEqual(['gte.2026-12-01', 'lte.2026-12-31'])
    expect([searchParams.get('destinacao'), searchParams.get('obra_id'), searchParams.get('busca')]).toEqual(['eq.obra', `eq.${ID}`, 'ilike.%solar\\%%'])
  })

  it('pede os decimais em texto e lê todos os tributos, mesmo acima do limite por chamada', async () => {
    const muitos = Array.from({ length: 1500 }, () => TRIBUTO)
    const pedidos = simular({
      notas_fiscais: [{ ...NOTA, destinacao: 'estoque', criado_em: 'x', fornecedores: { id: 'f', nome: 'F' }, obras: null, notas_fiscais_arquivos: { nome: 'a.xml' } }],
      notas_fiscais_itens: [{ numero: 1, quantidade: '1.0000', valor_unitario: '333.3333333333' }], notas_fiscais_tributos: muitos,
    })
    const nota = await notas.obter(ID)
    expect(nota?.itens[0]?.valorUnitario).toBe('333.3333333333')
    expect(nota?.tributos).toHaveLength(1500)
    expect(pedidos.find(({ pathname }) => pathname.endsWith('itens'))?.searchParams.get('select')).toContain('valor_unitario::text')
    expect(await notas.obter('importar')).toBeNull()
  })

  it('devolve o XML original', async () => {
    simular({ notas_fiscais_arquivos: [{ conteudo: '\\x3ce3' }] })
    expect((await notas.arquivo(ID))?.size).toBe(2)
  })
})

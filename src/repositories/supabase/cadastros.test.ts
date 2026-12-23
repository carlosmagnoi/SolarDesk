import { describe, expect, it, vi } from 'vitest'
import { centavos } from '@/domain/calculations/dinheiro'
import type { ConsultaCadastro } from '@/domain/types'
import { FICHA_DE_CLIENTE as ficha } from '@/test/cadastros'
import { criarGestaoSupabase } from './cadastros'
import { criarCliente } from './cliente'

const EMPRESA = 'emp-1'
const ID = '00000000-0000-4000-8000-000000000001'
const gestao = () => criarGestaoSupabase(async () => criarCliente({ url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' }), EMPRESA)
const consulta: ConsultaCadastro = { termo: '', situacao: 'ativos', filtros: {}, ordem: 'nome', crescente: true, pagina: 1, porPagina: 20 }

/** Responde às chamadas na ordem e guarda o que foi pedido. */
function simularApi(...respostas: { status?: number; corpo: unknown; total?: number }[]) {
  const pedidos: { url: URL; metodo: string; corpo: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (endereco: string | URL, opcoes: RequestInit = {}) => {
    pedidos.push({ url: new URL(endereco), metodo: opcoes.method ?? 'GET', corpo: opcoes.body ? JSON.parse(opcoes.body as string) as unknown : null })
    const { status = 200, corpo, total } = respostas[pedidos.length - 1] ?? { status: 500, corpo: {} }
    return new Response(JSON.stringify(corpo), {
      status, headers: { 'content-type': 'application/json', ...(total !== undefined && { 'content-range': `0-0/${total}` }) },
    })
  }))
  return pedidos
}

describe('consulta', () => {
  it('pesquisa, filtra, ordena e pagina no banco, só na empresa escolhida', async () => {
    const pedidos = simularApi({ corpo: [{ id: ID, ativo: false, nome: 'Águeda', tipo: 'pessoa_fisica', cidade: 'Cidade', uf: 'SP', documento: null }], total: 41 })
    const pagina = await gestao().clientes.pagina({
      ...consulta, termo: 'São 50%', situacao: 'inativos', filtros: { tipo: 'pessoa_fisica', cidade: '' }, ordem: 'cidade', crescente: false, pagina: 3,
    })
    expect(pagina).toMatchObject({ total: 41, pagina: 3, itens: [{ id: ID, ativo: false, nome: 'Águeda', documento: '' }] })
    const { url } = pedidos[0]!
    expect(url.pathname).toBe('/rest/v1/clientes')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      empresa_id: `eq.${EMPRESA}`, ativo: 'eq.false', tipo: 'eq.pessoa_fisica', order: 'cidade.desc.nullslast,id.asc', offset: '40', limit: '20',
    })
    expect(url.searchParams.getAll('busca')).toEqual(['ilike.%sao%', 'ilike.%50\\%%'])
    expect(url.searchParams.has('cidade')).toBe(false)
    // LGPD: a lista não pede o que não mostra.
    expect(url.searchParams.get('select')).not.toMatch(/observacoes|email|endereco/)
  })

  it('ignora ordem e filtro que não são da lista', async () => {
    const pedidos = simularApi({ corpo: [], total: 0 })
    await gestao().clientes.pagina({ ...consulta, ordem: 'empresa_id', filtros: { inventado: 'x' } })
    expect(pedidos[0]?.url.searchParams.get('order')).toBe('nome.asc.nullslast,id.asc')
    expect(pedidos[0]?.url.search).not.toContain('inventado')
  })

  it('página além da última volta à primeira', async () => {
    const pedidos = simularApi({ status: 416, corpo: {} }, { corpo: [], total: 0 })
    expect(await gestao().clientes.pagina({ ...consulta, pagina: 9 })).toMatchObject({ pagina: 1 })
    expect(pedidos).toHaveLength(2)
  })

  it('endereço que não é um identificador não chega ao banco', async () => {
    const pedidos = simularApi()
    expect(await gestao().clientes.obter('novo-x')).toBeNull()
    expect(pedidos).toHaveLength(0)
  })
})

describe('gravação', () => {
  it('cria na empresa escolhida, com vazio como nulo', async () => {
    const pedidos = simularApi({ status: 201, corpo: [{ id: ID }] })
    expect(await gestao().clientes.criar(ficha)).toBe(ID)
    expect(pedidos[0]).toMatchObject({ metodo: 'POST', corpo: { empresa_id: EMPRESA, nome: 'Cliente Fictício', documento: null, nome_fantasia: null } })
  })

  it('traduz as recusas do banco', async () => {
    simularApi({ status: 409, corpo: { code: '23505', message: '' } }, { status: 400, corpo: { code: '23514', message: '' } }, { status: 403, corpo: { code: '42501', message: '' } })
    const { clientes } = gestao()
    await expect(clientes.criar(ficha)).rejects.toMatchObject({ motivo: 'cadastro_repetido' })
    await expect(clientes.criar(ficha)).rejects.toMatchObject({ motivo: 'dados_invalidos' })
    await expect(clientes.criar(ficha)).rejects.toMatchObject({ motivo: 'nao_permitido' })
  })

  it('alteração que o RLS não deixou alcançar é recusa, e não sucesso', async () => {
    simularApi({ corpo: [] }, { corpo: [] })
    await expect(gestao().clientes.atualizar(ID, ficha)).rejects.toMatchObject({ motivo: 'nao_permitido' })
    await expect(gestao().clientes.alterarSituacao(ID, false)).rejects.toMatchObject({ motivo: 'nao_permitido' })
  })

  it('RN-22: o grupo da categoria só é enviado na criação', async () => {
    const pedidos = simularApi({ status: 201, corpo: [{ id: ID }] }, { corpo: [{ id: ID }] })
    const categoria = { nome: 'Aluguel', grupo: 'administrativa', classificacao: 'despesa_fixa' } as const
    await gestao().categorias.criar(categoria, 'aluguel')
    await gestao().categorias.atualizar(ID, categoria)
    expect(pedidos[0]?.corpo).toMatchObject({ grupo: 'administrativa', codigo: 'aluguel' })
    expect(pedidos[1]?.corpo).toEqual({ nome: 'Aluguel', classificacao: 'despesa_fixa' })
  })

  it('RN-23: valores são atualizados ou, na primeira vez, incluídos', async () => {
    const valores = { valorDiaria: null, valorHora: centavos(4500), valorModulo: null, salarioMensal: null, encargos: null, beneficiosMensais: null }
    const pedidos = simularApi({ corpo: [] }, { status: 201, corpo: null }, { corpo: [{ id: ID }] })
    await gestao().definirRemuneracao(ID, valores)
    await gestao().definirRemuneracao(ID, valores)
    expect(pedidos.map(({ metodo }) => metodo)).toEqual(['PATCH', 'POST', 'PATCH'])
    expect(pedidos[1]?.corpo).toMatchObject({ empresa_id: EMPRESA, funcionario_id: ID, valor_hora: 4500 })
  })
})

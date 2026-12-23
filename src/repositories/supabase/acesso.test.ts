import { describe, expect, it, vi } from 'vitest'
import { criarServicoEmpresas } from '@/services/empresas'
import { administracaoFalsa } from '@/test/acesso'
import { criarAcessoDemo } from '../demo'
import { criarAcessoSupabase } from './acesso'
import { criarCliente } from './cliente'

const cliente = () => async () => criarCliente({ url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' })
const material = (id: string) => ({
  id, empresa_id: 'emp-1', codigo: `M-${id}`, descricao: 'Cabo', unidade: 'm', classificacao: 'eletrico', estoque_minimo: 1_500_000,
})

/** Responde às chamadas na ordem e guarda os endereços pedidos. */
function simularApi(...respostas: { status?: number; corpo: unknown; total?: number }[]) {
  const enderecos: URL[] = []
  vi.stubGlobal('fetch', vi.fn(async (endereco: string | URL | Request) => {
    enderecos.push(new URL(endereco instanceof Request ? endereco.url : endereco))
    const { status = 200, corpo, total } = respostas[enderecos.length - 1] ?? { status: 500, corpo: {} }
    return new Response(JSON.stringify(corpo), {
      status, headers: { 'content-type': 'application/json', ...(total !== undefined && { 'content-range': `0-0/${total}` }) },
    })
  }))
  return enderecos
}

describe('cadastros no Supabase', () => {
  it('converte a linha para o domínio e pede só a empresa escolhida', async () => {
    const enderecos = simularApi({ corpo: [material('m1')], total: 1 })
    const itens = await criarAcessoSupabase(cliente()).cadastros('emp-1').materiais.listar()
    expect(itens).toEqual([{
      id: 'm1', empresaId: 'emp-1', codigo: 'M-m1', descricao: 'Cabo', unidade: 'm', classificacao: 'eletrico', estoqueMinimo: 1_500_000,
    }])
    expect(enderecos).toHaveLength(1)
    expect(enderecos[0]?.pathname).toBe('/rest/v1/materiais')
    expect(enderecos[0]?.searchParams.get('empresa_id')).toBe('eq.emp-1')
  })

  it('continua lendo quando a API corta a lista', async () => {
    const enderecos = simularApi({ corpo: [material('m1'), material('m2')], total: 3 }, { corpo: [material('m3')], total: 1 })
    const itens = await criarAcessoSupabase(cliente()).cadastros('emp-1').materiais.listar()
    expect(itens.map((item) => item.id)).toEqual(['m1', 'm2', 'm3'])
    expect(enderecos[1]?.searchParams.get('id')).toBe('gt.m2')
  })

  it('devolve null quando o registro não existe ou não é visível', async () => {
    simularApi({ corpo: [], total: 0 })
    expect(await criarAcessoSupabase(cliente()).cadastros('emp-1').obras.obterPorId('x')).toBeNull()
  })

  it('distingue falta de permissão de chave recusada', async () => {
    simularApi({ status: 401, corpo: { code: '42501', message: 'permission denied' } }, { status: 401, corpo: { message: 'Invalid API key' } })
    const { clientes } = criarAcessoSupabase(cliente()).cadastros('emp-1')
    await expect(clientes.listar()).rejects.toMatchObject({ motivo: 'sem_permissao' })
    await expect(clientes.listar()).rejects.toMatchObject({ motivo: 'chave_recusada' })
  })

  it('sem sessão, não pergunta ao banco quais são as empresas', async () => {
    const enderecos = simularApi()
    await expect(criarAcessoSupabase(cliente()).vinculos()).rejects.toMatchObject({ motivo: 'sem_permissao' })
    expect(enderecos).toHaveLength(0)
  })
})

describe('escolha da empresa', () => {
  it('abre os cadastros demonstrativos pelo mesmo contrato', async () => {
    const empresas = criarServicoEmpresas(criarAcessoDemo(), administracaoFalsa())
    const [vinculo] = await empresas.listar()
    const { cadastros } = await empresas.abrir(vinculo!.empresaId)
    expect((await cadastros.obras.listar()).length).toBeGreaterThan(0)
    expect((await cadastros.categoriasCusto.listar())).toHaveLength(11)
  })

  it('recusa empresa sem vínculo', async () => {
    await expect(criarServicoEmpresas(criarAcessoDemo(), administracaoFalsa()).abrir('outra')).rejects.toThrow('não tem acesso')
  })
})

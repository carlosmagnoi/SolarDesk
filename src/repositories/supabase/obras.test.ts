import { describe, expect, it, vi } from 'vitest'
import { centavos } from '@/domain/calculations/dinheiro'
import type { FichaObra } from '@/domain/types'
import { criarCliente } from './cliente'
import { criarFichasDeObra, criarGestaoDeObras } from './obras'

const EMPRESA = 'emp-1'
const ID = '00000000-0000-4000-8000-000000000001'
const cliente = async () => criarCliente({ url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' })
const ficha: FichaObra = {
  nome: 'Residência', clienteId: 'c1', cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', responsavelTecnicoId: 'p1', responsavelComercialId: '', equipe: ['p1', 'p2'],
  potenciaWp: 5850, modulos: null, inversorModelo: '', inversores: 1, estrutura: 'solo', telhado: '', valorContrato: centavos(100), custoEstimado: null,
  dataInicio: '2026-01-01', dataPrevistaConclusao: '2026-02-01', dataConclusao: null, observacoes: '',
}

/** Responde pelo recurso pedido, porque as leituras são simultâneas. */
function simularApi(respostas: Record<string, { status?: number; corpo: unknown }>) {
  const pedidos: { url: URL; metodo: string; corpo: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (endereco: string | URL, opcoes: RequestInit = {}) => {
    const url = new URL(endereco)
    pedidos.push({ url, metodo: opcoes.method ?? 'GET', corpo: opcoes.body ? JSON.parse(opcoes.body as string) as unknown : null })
    const { status = 200, corpo } = respostas[url.pathname.replace('/rest/v1/', '')] ?? { corpo: [] }
    return new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })
  }))
  return pedidos
}

describe('leitura', () => {
  it('junta obra, valores, equipe e nomes, sempre da empresa escolhida', async () => {
    const linha = {
      nome: 'Residência', cliente_id: 'c1', cep: null, endereco: null, cidade: 'Cidade', uf: 'SP', responsavel_tecnico_id: 'p1', responsavel_comercial_id: null,
      potencia_wp: 5850, quantidade_modulos: null, modelo_inversor: null, quantidade_inversores: 1, tipo_estrutura: 'solo', tipo_telhado: null,
      data_inicio: '2026-01-01', data_prevista_conclusao: '2026-02-01', data_conclusao: null, observacoes: null, motivo_situacao: 'Chuva',
    }
    const pessoas = [{ id: 'p1', nome: 'Um', funcao: 'Engenheiro' }]
    const pedidos = simularApi({
      obras: { corpo: [linha] }, obras_valores: { corpo: [{ valor_contrato: 100, custo_estimado: null }] },
      obras_equipe: { corpo: [{ funcionario_id: 'p1' }, { funcionario_id: 'p2' }] }, funcionarios: { corpo: pessoas },
    })
    expect(await criarFichasDeObra(cliente, EMPRESA).obter(ID)).toEqual({ ficha, motivo: 'Chuva', pessoas })
    expect(pedidos.every(({ url }) => url.searchParams.get('empresa_id') === `eq.${EMPRESA}`)).toBe(true)
    // Cada pessoa é pedida uma vez, mesmo com dois papéis.
    expect(pedidos.at(-1)?.url.searchParams.get('id')).toBe('in.(p1,p2)')
  })

  it('RN-28: sem permissão para valores e equipe, a obra continua visível', async () => {
    simularApi({ obras: { corpo: [{ nome: 'X' }] } })
    expect(await criarFichasDeObra(cliente, EMPRESA).obter(ID)).toMatchObject({ ficha: { valorContrato: null, custoEstimado: null, equipe: [] }, pessoas: [] })
  })

  it('endereço que não é um identificador não chega ao banco', async () => {
    const pedidos = simularApi({})
    expect(await criarFichasDeObra(cliente, EMPRESA).obter('novo')).toBeNull()
    expect(await criarFichasDeObra(cliente, EMPRESA).historico('novo')).toEqual([])
    expect(pedidos).toHaveLength(0)
  })
})

describe('gravação', () => {
  it('envia obra, equipe e valores em uma só chamada, com vazio como nulo', async () => {
    const pedidos = simularApi({ 'rpc/salvar_obra': { corpo: ID } })
    const gestao = criarGestaoDeObras(cliente, EMPRESA)
    expect(await gestao.criar(ficha, 'envio-1')).toBe(ID)
    await gestao.atualizar(ID, ficha)
    expect(pedidos).toHaveLength(2)
    expect(pedidos[0]?.corpo).toMatchObject({
      p_empresa: EMPRESA, p_obra: null, p_equipe: ['p1', 'p2'], p_valores: { valor_contrato: 100, custo_estimado: null },
      p_ficha: { cliente_id: 'c1', potencia_wp: 5850, cep: null, responsavel_comercial_id: null, envio: 'envio-1' },
    })
    expect(pedidos[1]?.corpo).not.toHaveProperty('p_ficha.envio')
    expect(pedidos[1]?.corpo).toMatchObject({ p_obra: ID })
  })

  it('traduz as recusas, inclusive a que o RLS não informa', async () => {
    const gestao = criarGestaoDeObras(cliente, EMPRESA)
    const andamento = { etapa: 'projeto', situacao: 'ativa', motivo: '', dataConclusao: null } as const
    simularApi({ 'rpc/salvar_obra': { status: 409, corpo: { code: '23503', message: '' } }, obras: { corpo: [] } })
    await expect(gestao.criar(ficha, 'envio-1')).rejects.toMatchObject({ motivo: 'registro_indisponivel' })
    await expect(gestao.mudarAndamento(ID, andamento)).rejects.toMatchObject({ motivo: 'nao_permitido' })
    simularApi({ 'rpc/salvar_obra': { status: 403, corpo: { code: '42501', message: '' } } })
    await expect(gestao.atualizar(ID, ficha)).rejects.toMatchObject({ motivo: 'nao_permitido' })
  })
})

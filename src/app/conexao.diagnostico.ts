import { expect, it } from 'vitest'
import { lerConfiguracao } from '@/repositories/supabase/configuracao'
import { criarFonteSupabase } from '@/repositories/supabase'
import { criarConexaoSupabase } from '@/repositories/supabase/conexao'
import { criarServicoConexao } from '@/services/conexao'

const variaveis = { url: import.meta.env.VITE_SUPABASE_URL, chave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }
const fonte = () => criarFonteSupabase(criarConexaoSupabase(variaveis))

it('o Supabase real responde e aceita a chave configurada', async () => {
  const diagnostico = await criarServicoConexao(fonte()).diagnosticar()
  expect(diagnostico).toMatchObject({ situacao: 'conectado', acesso: { ok: true }, dados: { ok: true } })
})

// Prova que o teste acima depende da chave, e não só de o endereço responder.
it('o mesmo projeto recusa uma chave falsa', async () => {
  const url = fonte().endereco()
  const falsa = criarFonteSupabase(criarConexaoSupabase({ url, chave: 'sb_publishable_chave_falsa_do_diagnostico' }))
  const diagnostico = await criarServicoConexao(falsa).diagnosticar()
  expect(diagnostico).toMatchObject({ situacao: 'falha', acesso: { motivo: 'chave_recusada' }, dados: { motivo: 'chave_recusada' } })
})

const consultarSemLogin = async (tabela: string, cabecalhos: Record<string, string> = {}) => {
  const { url, chave } = lerConfiguracao(variaveis)
  const resposta = await fetch(`${url}/rest/v1/${tabela}?select=*&limit=1`, { headers: { apikey: chave, ...cabecalhos } })
  return (await resposta.json()) as unknown
}

// 42501 = a tabela existe e o acesso foi negado. Tabela inexistente (PGRST205) também é falha: falta migration.
it.each([
  'usuarios', 'convites', 'empresas', 'membros_empresa', 'eventos_auditoria', 'clientes', 'fornecedores', 'materiais',
  'funcionarios', 'categorias_custo', 'obras', 'interacoes_cliente', 'remuneracoes', 'materiais_fornecedores',
  'notas_fiscais', 'notas_fiscais_itens', 'notas_fiscais_tributos', 'notas_fiscais_arquivos', 'importacoes_fiscais',
  'pedidos_compra', 'pedidos_compra_itens', 'pedidos_compra_historico',
])('visitante sem login não lê %s', async (tabela) => {
  expect(await consultarSemLogin(tabela)).toMatchObject({ code: '42501' })
})

it('o esquema interno não está exposto na API', async () => {
  expect(await consultarSemLogin('permissoes', { 'Accept-Profile': 'privado' })).toMatchObject({ code: 'PGRST106' })
})

// 42501 = a função existe e exige login. PGRST202 = não existe: falta executar o arquivo 5 o 9 (notas) ou o 10 (pedidos).
it.each([
  ['cadastrar_empresa', { p_razao_social: 'X', p_documento: 'X', p_cidade: 'X', p_uf: 'SP' }],
  ['meus_convites', {}],
  ['aceitar_convite', { p_convite: '00000000-0000-4000-8000-000000000000' }],
  ['membros_da_empresa', { p_empresa: '00000000-0000-4000-8000-000000000000' }],
  ['salvar_pedido', { p_empresa: '00000000-0000-4000-8000-000000000000', p_pedido: null, p_versao: null, p_ficha: {}, p_itens: [] }],
  ['mudar_pedido', { p_empresa: '00000000-0000-4000-8000-000000000000', p_pedido: null, p_versao: null, p_status: 'aprovado' }],
  ['vincular_nota_ao_pedido', { p_empresa: '00000000-0000-4000-8000-000000000000', p_nota: null, p_pedido: null }],
  ['registrar_tentativa_de_importacao', { p_empresa: '00000000-0000-4000-8000-000000000000', p_arquivo: 'x.xml', p_motivo: 'xml_invalido', p_nota: null }],
  ['importar_nota', {
    p_empresa: '00000000-0000-4000-8000-000000000000', p_nota: {}, p_itens: [], p_tributos: [], p_xml: '', p_arquivo: 'x.xml', p_destinacao: 'outra',
  }],
])('visitante sem login não executa %s', async (funcao, corpo) => {
  const { url, chave } = lerConfiguracao(variaveis)
  const resposta = await fetch(`${url}/rest/v1/rpc/${funcao}`, {
    method: 'POST', headers: { apikey: chave, 'content-type': 'application/json' }, body: JSON.stringify(corpo),
  })
  expect(await resposta.json()).toMatchObject({ code: '42501' })
})

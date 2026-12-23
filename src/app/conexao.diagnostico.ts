import { expect, it } from 'vitest'
import { lerConfiguracao } from '@/repositories/supabase/configuracao'
import { criarFonteSupabase } from '@/repositories/supabase'
import { criarServicoConexao } from '@/services/conexao'
import { criarFonteRemota } from './repositorios'

it('o Supabase real responde e aceita a chave configurada', async () => {
  const diagnostico = await criarServicoConexao(criarFonteRemota()).diagnosticar()
  expect(diagnostico).toMatchObject({ situacao: 'conectado', acesso: { ok: true }, dados: { ok: true } })
})

// Prova que o teste acima depende da chave, e não só de o endereço responder.
it('o mesmo projeto recusa uma chave falsa', async () => {
  const url = criarFonteRemota().endereco()
  const falsa = criarFonteSupabase({ url, chave: 'sb_publishable_chave_falsa_do_diagnostico' })
  const diagnostico = await criarServicoConexao(falsa).diagnosticar()
  expect(diagnostico).toMatchObject({ situacao: 'falha', acesso: { motivo: 'chave_recusada' }, dados: { motivo: 'chave_recusada' } })
})

const consultarSemLogin = async (tabela: string, cabecalhos: Record<string, string> = {}) => {
  const { url, chave } = lerConfiguracao({
    url: import.meta.env.VITE_SUPABASE_URL,
    chave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  })
  const resposta = await fetch(`${url}/rest/v1/${tabela}?select=*&limit=1`, { headers: { apikey: chave, ...cabecalhos } })
  return (await resposta.json()) as unknown
}

// 42501 = a tabela existe e o acesso foi negado. Tabela inexistente (PGRST205) também é falha: falta migration.
it.each([
  'usuarios', 'empresas', 'membros_empresa', 'eventos_auditoria', 'clientes', 'fornecedores', 'materiais',
  'funcionarios', 'categorias_custo', 'obras',
])('visitante sem login não lê %s', async (tabela) => {
  expect(await consultarSemLogin(tabela)).toMatchObject({ code: '42501' })
})

it('o esquema interno não está exposto na API', async () => {
  expect(await consultarSemLogin('permissoes', { 'Accept-Profile': 'privado' })).toMatchObject({ code: 'PGRST106' })
})

import { expect, it } from 'vitest'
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

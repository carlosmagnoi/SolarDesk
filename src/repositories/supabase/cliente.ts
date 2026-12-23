import { createClient } from '@supabase/supabase-js'
import type { ConfiguracaoSupabase } from './configuracao'

/** Único lugar que cria o cliente do Supabase. */
export function criarCliente({ url, chave }: ConfiguracaoSupabase) {
  return createClient(url, chave, {
    // Sem autenticação nesta etapa: nenhuma sessão é guardada, renovada ou lida do endereço.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // Uma falha aparece logo, em vez de ser escondida por novas tentativas.
    db: { retry: false },
  })
}

export type ClienteSupabase = ReturnType<typeof criarCliente>

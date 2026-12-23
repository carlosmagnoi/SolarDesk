import { createClient } from '@supabase/supabase-js'
import type { ConfiguracaoSupabase } from './configuracao'

/** Único lugar que cria o cliente do Supabase. */
export function criarCliente({ url, chave }: ConfiguracaoSupabase) {
  return createClient(url, chave, {
    // PKCE: o link do e-mail traz um código que só vale no navegador que fez o pedido, e não a sessão.
    // Quem lê o endereço são as páginas de confirmação, para tratar os erros.
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    // Uma falha aparece logo, em vez de ser escondida por novas tentativas.
    db: { retry: false },
  })
}

export type ClienteSupabase = ReturnType<typeof criarCliente>

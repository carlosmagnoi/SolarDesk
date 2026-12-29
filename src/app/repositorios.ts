import { criarFonteApi } from '@/repositories/api'
import { criarClienteApi } from '@/repositories/api/cliente'
import { criarLeitorDeNotas } from '@/repositories/api/notas'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { criarFonteSupabase } from '@/repositories/supabase'
import { criarAcessoSupabase } from '@/repositories/supabase/acesso'
import { criarAdministracaoSupabase } from '@/repositories/supabase/administracao'
import { criarAutenticacaoSupabase } from '@/repositories/supabase/autenticacao'
import { criarConexaoSupabase } from '@/repositories/supabase/conexao'
import { criarLeitorDeToken } from '@/repositories/supabase/sessao'
import type { Fontes } from './aplicacao'

/** As fontes de dados reais e a demonstrativa, lado a lado e nunca misturadas (ver docs/ARQUITETURA.md). */
export function criarFontes(): Fontes {
  const conexao = criarConexaoSupabase({
    url: import.meta.env.VITE_SUPABASE_URL,
    chave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  })
  const pagina = (caminho: string) => new URL(`${import.meta.env.BASE_URL}${caminho}`, window.location.origin).href
  const api = criarClienteApi({ endereco: import.meta.env.VITE_API_URL, obterToken: criarLeitorDeToken(conexao) })
  return {
    demo: criarRepositoriosDemo(),
    fonteRemota: criarFonteSupabase(conexao),
    fonteApi: criarFonteApi(api),
    autenticacao: criarAutenticacaoSupabase(conexao, {
      confirmacao: pagina('auth/confirmar'),
      novaSenha: pagina('auth/nova-senha'),
    }),
    acesso: criarAcessoSupabase(conexao.obterCliente),
    administracao: criarAdministracaoSupabase(conexao),
    leitorDeNotas: criarLeitorDeNotas(api),
  }
}

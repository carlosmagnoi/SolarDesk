import type { FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { criarFonteSupabase } from '@/repositories/supabase'

/** Ponto único de troca da fonte de dados (ver docs/ARQUITETURA.md). */
export const criarRepositorios = (): Repositorios => criarRepositoriosDemo()

/** Usada só pelo diagnóstico de conexão; os módulos continuam nos dados demonstrativos. */
export const criarFonteRemota = (): FonteRemota =>
  criarFonteSupabase({
    url: import.meta.env.VITE_SUPABASE_URL,
    chave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  })

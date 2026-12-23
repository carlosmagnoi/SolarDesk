import type { FonteRemota } from '@/repositories/contratos'

/** Fonte remota que responde sem rede. */
export const fonteRemotaFalsa = (alterar: Partial<FonteRemota> = {}): FonteRemota => ({
  endereco: () => 'https://exemplo.supabase.co',
  verificarAcesso: async () => {},
  verificarDados: async () => {},
  ...alterar,
})

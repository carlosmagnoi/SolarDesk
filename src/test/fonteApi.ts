import type { FonteApi } from '@/repositories/contratos'

/** API em Python que responde sem rede. */
export const fonteApiFalsa = (alterar: Partial<FonteApi> = {}): FonteApi => ({
  endereco: () => 'https://api.exemplo.test',
  verificarFuncionamento: async () => {},
  verificarAcesso: async () => {},
  ...alterar,
})

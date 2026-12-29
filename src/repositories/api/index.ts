import type { FonteApi } from '../contratos'
import { ErroDeConexao } from '../erros'
import type { ClienteApi } from './cliente'

const campo = (corpo: unknown, nome: string) =>
  typeof corpo === 'object' && corpo !== null ? (corpo as Record<string, unknown>)[nome] : undefined

/** Confere o conteúdo: outro servidor no mesmo endereço também poderia responder 200. */
function exigir(correto: boolean) {
  if (!correto) throw new ErroDeConexao('resposta_inesperada', 'HTTP 200')
}

export function criarFonteApi(cliente: ClienteApi): FonteApi {
  return {
    endereco: () => cliente.endereco(),
    async verificarFuncionamento() {
      exigir(campo(await cliente.obter('/saude', { publico: true }), 'situacao') === 'funcionando')
    },
    async verificarAcesso(empresaId) {
      exigir(campo(await cliente.obter(`/empresas/${encodeURIComponent(empresaId)}/acesso`), 'empresa_id') === empresaId)
    },
  }
}

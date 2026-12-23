import { ErroDeConexao } from '../erros'
import type { ClienteSupabase } from './cliente'
import { type ConfiguracaoSupabase, lerConfiguracao, type VariaveisSupabase } from './configuracao'

export interface ConexaoSupabase {
  /** Lança `ErroDeConexao` se as variáveis não puderem ser usadas. */
  configurar(): ConfiguracaoSupabase
  obterCliente(): Promise<ClienteSupabase>
}

/** Um único cliente por aplicação: dois disputariam a mesma sessão guardada no navegador. */
export function criarConexaoSupabase(variaveis: VariaveisSupabase): ConexaoSupabase {
  let configuracao: ConfiguracaoSupabase | undefined
  const configurar = () => (configuracao ??= lerConfiguracao(variaveis))

  // A biblioteca só é baixada no primeiro uso: a demonstração não depende dela.
  let cliente: Promise<ClienteSupabase> | undefined
  return {
    configurar,
    async obterCliente() {
      const atual = configurar()
      cliente ??= import('./cliente').then(
        ({ criarCliente }) => criarCliente(atual),
        () => {
          cliente = undefined
          throw new ErroDeConexao('sem_rede')
        },
      )
      return cliente
    },
  }
}

import { ErroDeAcesso } from '../erros'
import type { ConexaoSupabase } from './conexao'

/** Token da sessão atual, renovado pela biblioteca quando está para vencer. Só para a API do SolarDesk. */
export const criarLeitorDeToken = ({ obterCliente }: ConexaoSupabase) => async (): Promise<string> => {
  const { data } = await (await obterCliente()).auth.getSession()
  if (!data.session) throw new ErroDeAcesso('sessao_encerrada')
  return data.session.access_token
}

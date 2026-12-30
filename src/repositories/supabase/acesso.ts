import type { Entidade } from '@/domain/types'
import type { AcessoEmpresas, RepositorioLeitura } from '../contratos'
import { ErroDeConexao } from '../erros'
import { criarGestaoSupabase } from './cadastros'
import type { ClienteSupabase } from './cliente'
import { erroDaResposta, erroDeRede, LIMITE_MS } from './falhas'
import { criarFichasDeObra } from './obras'
import {
  CATEGORIAS_CUSTO, CLIENTES, FORNECEDORES, FUNCIONARIOS, type LinhaVinculo, type Mapeamento, MATERIAIS, OBRAS, PEDIDOS,
} from './linhas'

/** Limite padrão da API por chamada; ela corta o restante sem erro. */
const LINHAS_POR_PAGINA = 1000

/**
 * Acesso aos cadastros reais. Usa um cliente com a sessão da pessoa: sem login, o banco nega tudo.
 */
export function criarAcessoSupabase(obterCliente: () => Promise<ClienteSupabase>): AcessoEmpresas {
  function leitura<Linha, T extends Entidade>(mapa: Mapeamento<Linha, T>, empresaId: string): RepositorioLeitura<T> {
    // O filtro por empresa escolhe entre as empresas da pessoa. Quem protege os dados é o RLS.
    const consultar = (cliente: ClienteSupabase) => cliente.from(mapa.tabela).select(mapa.colunas, { count: 'exact' }).eq('empresa_id', empresaId)
    return {
      async listar() {
        const cliente = await obterCliente()
        const consulta = () => consultar(cliente)
        const itens: T[] = []
        let ultimo: string | null = null
        // Avança pelo id, e não por posição: um registro incluído no meio da leitura não desloca as páginas.
        for (;;) {
          const sinal = AbortSignal.timeout(LIMITE_MS)
          const pagina: ReturnType<typeof consulta> = ultimo === null ? consulta() : consulta().gt('id', ultimo)
          const { data, error, status, count } = await pagina.order('id').limit(LINHAS_POR_PAGINA).abortSignal(sinal).overrideTypes<Linha[], { merge: false }>()
          if (status === 0) throw erroDeRede(sinal)
          if (error) throw erroDaResposta(status, error.code)
          const novos: T[] = data.map(mapa.converter)
          itens.push(...novos)
          ultimo = novos.at(-1)?.id ?? null
          // `count` é o total que restava: vale mesmo que o projeto limite a API a menos linhas por chamada.
          if (count === null) throw new ErroDeConexao('resposta_inesperada', `HTTP ${status}, sem total`)
          if (ultimo === null || novos.length >= count) return itens
        }
      },
      async obterPorId(id) {
        const sinal = AbortSignal.timeout(LIMITE_MS)
        const { data, error, status } = await consultar(await obterCliente()).eq('id', id).limit(1).abortSignal(sinal).overrideTypes<Linha[], { merge: false }>()
        if (status === 0) throw erroDeRede(sinal)
        if (error) throw erroDaResposta(status, error.code)
        return data[0] === undefined ? null : mapa.converter(data[0])
      },
    }
  }

  return {
    async vinculos() {
      const cliente = await obterCliente()
      const sinal = AbortSignal.timeout(LIMITE_MS)
      const { data: sessao } = await cliente.auth.getSession()
      if (!sessao.session) throw new ErroDeConexao('sem_permissao')
      // A direção também enxerga os vínculos da equipe; aqui interessam só os da própria pessoa.
      const { data, error, status } = await cliente
        .from('membros_empresa').select('empresa_id, perfil, empresas (nome, logotipo_em)')
        .eq('usuario_id', sessao.session.user.id).eq('ativo', true)
        .abortSignal(sinal).overrideTypes<LinhaVinculo[], { merge: false }>()
      if (status === 0) throw erroDeRede(sinal)
      if (error) throw erroDaResposta(status, error.code)
      return data.flatMap(({ empresa_id, perfil, empresas }) =>
        empresas ? [{ empresaId: empresa_id, empresaNome: empresas.nome, perfil, logotipoEm: empresas.logotipo_em }] : [],
      )
    },
    cadastros: (empresaId) => ({
      clientes: leitura(CLIENTES, empresaId),
      fornecedores: leitura(FORNECEDORES, empresaId),
      materiais: leitura(MATERIAIS, empresaId),
      funcionarios: leitura(FUNCIONARIOS, empresaId),
      categoriasCusto: leitura(CATEGORIAS_CUSTO, empresaId),
      obras: leitura(OBRAS, empresaId),
      pedidos: leitura(PEDIDOS, empresaId),
      fichasDeObra: criarFichasDeObra(obterCliente, empresaId),
    }),
    gestao: (empresaId) => criarGestaoSupabase(obterCliente, empresaId),
  }
}

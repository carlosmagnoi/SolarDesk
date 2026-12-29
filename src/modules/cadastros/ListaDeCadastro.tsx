import { Plus, Search } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { PainelFiltros } from '@/components/ui/PainelFiltros'
import { Paginacao } from '@/components/ui/Paginacao'
import { Selo } from '@/components/ui/Selo'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { RecursoCadastro } from '@/domain/calculations/cadastros'
import type { ConsultaCadastro, PaginaDeCadastro } from '@/domain/types'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'

const POR_PAGINA = 20
const ESPERA_DA_DIGITACAO_MS = 300
const SITUACOES: Record<ConsultaCadastro['situacao'], string> = { ativos: 'Ativos', inativos: 'Inativos', todos: 'Todos' }

export interface ColunaDaLista<T> extends Omit<Coluna<T>, 'ordenacao'> {
  /** Campo da ficha pelo qual a coluna ordena. */
  ordem?: string
}

interface ListaDeCadastroProps<T> {
  recurso: RecursoCadastro
  titulo: string
  /** Endereço da lista; a ficha fica em `<rota>/<id>`. */
  rota: string
  rotuloNovo: string
  dicaDaBusca: string
  /** Deve ser estável. */
  consultar: (consulta: ConsultaCadastro) => Promise<PaginaDeCadastro<T>>
  /** A primeira coluna leva à ficha. */
  colunas: ColunaDaLista<T>[]
  filtros?: { campo: string; rotulo: string; opcoes: Record<string, string> }[]
  /** Mostrado quando ainda não há nenhum registro. */
  convite: ReactNode
  /** Registros que não são ativados nem inativados. */
  semSituacao?: boolean
  /** Botão de inclusão, quando não é o da ficha. */
  novo?: ReactNode
}

export function LinkNovo({ rota, children }: { rota: string; children: ReactNode }) {
  return (
    <LinkInterno to={`${rota}/novo`} className="inline-flex min-h-11 md:min-h-10 items-center justify-center gap-2 rounded-lg bg-acao px-4 font-medium text-sobre-acao transition-colors hover:opacity-90">
      <Plus aria-hidden className="size-4" />{children}
    </LinkInterno>
  )
}

/** Pesquisa, filtros, ordenação e páginas de um cadastro, tudo resolvido no banco. */
export function ListaDeCadastro<T extends { id: string; ativo?: boolean }>({
  recurso, titulo, rota, rotuloNovo, dicaDaBusca, consultar, colunas, filtros = [], convite, semSituacao = false, novo,
}: ListaDeCadastroProps<T>) {
  const pode = usePermissao()
  const [parametros, setParametros] = useSearchParams()
  // O texto pesquisado pode ser nome ou CPF: fica no histórico da aba, e não no endereço (LGPD).
  const estadoDaRota = useLocation().state as { termo?: string } | null
  const termo = estadoDaRota?.termo ?? ''
  const [digitado, setDigitado] = useState(termo)

  const situacao = (parametros.get('situacao') ?? 'ativos') as ConsultaCadastro['situacao']
  const ordemPadrao = colunas.find((coluna) => coluna.ordem)?.ordem ?? ''
  const ordem = parametros.get('ordem') ?? ordemPadrao
  const pagina = Math.max(1, Math.trunc(Number(parametros.get('pagina'))) || 1)
  const escolhidos = filtros.map(({ campo }) => [campo, parametros.get(campo) ?? ''] as const)
  // Em texto, o mesmo pedido é igual a si mesmo entre renderizações.
  const pedido = JSON.stringify({
    termo, situacao: situacao in SITUACOES ? situacao : 'ativos', filtros: Object.fromEntries(escolhidos),
    ordem: ordem.replace(/^-/, ''), crescente: !ordem.startsWith('-'), pagina, porPagina: POR_PAGINA,
  } satisfies ConsultaCadastro)
  const estado = useConsulta(useCallback(() => consultar(JSON.parse(pedido) as ConsultaCadastro), [consultar, pedido]))

  /** Qualquer mudança volta à primeira página, exceto a própria troca de página. */
  const mudar = useCallback((mudancas: Record<string, string>, novoTermo = termo, substituir = false) =>
    setParametros((atuais) => {
      const novos = new URLSearchParams(atuais)
      novos.delete('pagina')
      for (const [nome, valor] of Object.entries(mudancas)) {
        if (valor) novos.set(nome, valor)
        else novos.delete(nome)
      }
      return novos
    }, { preventScrollReset: true, replace: substituir, state: { termo: novoTermo } }), [setParametros, termo])

  useEffect(() => {
    if (digitado === termo) return
    const espera = setTimeout(() => mudar({}, digitado, true), ESPERA_DA_DIGITACAO_MS)
    return () => clearTimeout(espera)
  }, [digitado, termo, mudar])

  if (!pode('ler', recurso)) {
    return <Cartao><EstadoVazio titulo="Sem acesso a este cadastro">Quem administra a empresa pode alterar o seu perfil em Configurações.</EstadoVazio></Cartao>
  }

  const filtrado = termo !== '' || situacao !== 'ativos' || escolhidos.some(([, valor]) => valor !== '')
  const limpar = () => {
    setDigitado('')
    mudar({ situacao: '', ...Object.fromEntries(filtros.map(({ campo }) => [campo, ''])) }, '')
  }
  const visiveis: Coluna<T>[] = [
    ...colunas.map(({ ordem: campo, celula, ...coluna }, indice): Coluna<T> => ({
      ...coluna,
      celula: indice > 0 ? celula : (linha) => (
        <LinkInterno to={`${rota}/${linha.id}`} className="text-acao underline-offset-4 hover:underline">{celula(linha)}</LinkInterno>
      ),
      ...(campo && {
        ordenacao: {
          atual: ordem === campo ? 'ascending' : ordem === `-${campo}` ? 'descending' : null,
          aoOrdenar: () => mudar({ ordem: ordem === campo ? `-${campo}` : campo === ordemPadrao ? '' : campo }),
        },
      }),
    })),
    ...(semSituacao ? [] : [{ titulo: 'Situação', celula: ({ ativo }: T) => (ativo ? <Selo tom="positivo">Ativo</Selo> : <Selo>Inativo</Selo>) }]),
  ]

  return (
    <Cartao titulo={titulo}>
      <div role="search" aria-label={`Pesquisar em ${titulo.toLowerCase()}`} className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="pesquisa" className="mb-1 block text-xs text-texto-suave">Pesquisar</label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-texto-suave" />
            <input
              id="pesquisa" type="search" autoComplete="off" maxLength={100} placeholder={dicaDaBusca} value={digitado} onChange={(evento) => setDigitado(evento.target.value)}
              className="block min-h-11 md:min-h-10 w-full rounded-lg border border-borda bg-superficie pr-3 pl-9 text-base text-texto transition-colors placeholder:text-texto-suave hover:border-texto-suave sm:text-sm"
            />
          </div>
        </div>
        <PainelFiltros rotulo={`Filtros de ${titulo.toLowerCase()}`} ativos={escolhidos.filter(([, valor]) => valor !== '').length + Number(situacao !== 'ativos')}>
          {filtros.map(({ campo, rotulo, opcoes }) => (
            <CampoSelecao key={campo} rotulo={rotulo} className="w-full sm:w-52" value={parametros.get(campo) ?? ''} onChange={(evento) => mudar({ [campo]: evento.target.value })}>
              <option value="">Qualquer</option>
              {Object.entries(opcoes).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
            </CampoSelecao>
          ))}
          {!semSituacao && <CampoSelecao rotulo="Situação" className="w-full sm:w-32" value={situacao} onChange={(evento) => mudar({ situacao: evento.target.value === 'ativos' ? '' : evento.target.value })}>
            {Object.entries(SITUACOES).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </CampoSelecao>}
          {filtrado && <Botao variante="discreto" onClick={limpar}>Limpar filtros</Botao>}
        </PainelFiltros>
      </div>
      <Consulta estado={estado}>
        {(dados) => dados.total === 0 ? (
          filtrado ? <EstadoVazio titulo="Nada encontrado com estes filtros">{semSituacao ? 'Confira a escrita ou limpe os filtros.' : 'Confira a escrita ou procure também entre os inativos.'}</EstadoVazio> : (
            <EstadoVazio titulo="Nenhum registro ainda">
              <p>{convite}</p>
              {pode('criar', recurso) && <div className="mt-4">{novo ?? <LinkNovo rota={rota}>{rotuloNovo}</LinkNovo>}</div>}
            </EstadoVazio>
          )
        ) : (
          <>
            <Tabela legenda={titulo} colunas={visiveis} linhas={dados.itens} chave={(linha) => linha.id} />
            <Paginacao pagina={dados.pagina} porPagina={POR_PAGINA} total={dados.total} aoMudar={(nova) => mudar({ pagina: nova > 1 ? String(nova) : '' })} />
          </>
        )}
      </Consulta>
    </Cartao>
  )
}

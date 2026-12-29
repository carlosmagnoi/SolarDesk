import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useCelular } from '@/hooks/useCelular'
import { classes } from '@/lib/classes'
import { Botao } from './Botao'
import { CampoSelecao } from './CampoSelecao'
import { EstadoVazio } from './Estados'

export interface Coluna<T> {
  titulo: string
  celula: (linha: T) => ReactNode
  numerica?: boolean
  /** Torna o título um botão. `atual` é nulo quando a tabela está ordenada por outra coluna. */
  ordenacao?: { atual: 'ascending' | 'descending' | null; aoOrdenar: () => void }
}

interface TabelaProps<T> {
  /** Descreve a tabela para leitores de tela. */
  legenda: string
  colunas: Coluna<T>[]
  linhas: T[]
  chave: (linha: T) => string
  vazio?: string
  /** Linha de totais, calculada pelo serviço. */
  total?: T | undefined
}

/** No celular, listas longas aparecem aos poucos. */
const CARTOES_POR_VEZ = 20

function TituloOrdenavel({ titulo, atual, aoOrdenar }: { titulo: string } & NonNullable<Coluna<unknown>['ordenacao']>) {
  const Icone = atual === 'ascending' ? ArrowUp : atual === 'descending' ? ArrowDown : ArrowUpDown
  return (
    <button type="button" onClick={aoOrdenar} className={classes('-my-1 inline-flex min-h-8 items-center gap-1 rounded hover:text-texto', atual && 'text-texto')}>
      {titulo}<Icone aria-hidden className={classes('size-3', !atual && 'opacity-60')} />
    </button>
  )
}

function Cartoes<T>({ legenda, colunas, linhas, chave, total }: Omit<TabelaProps<T>, 'vazio'>) {
  const [limite, setLimite] = useState(CARTOES_POR_VEZ)
  const [titulo, ...demais] = colunas
  const ordenaveis = colunas.filter((coluna) => coluna.ordenacao)
  const ordenada = ordenaveis.find((coluna) => coluna.ordenacao?.atual)
  const crescente = ordenada?.ordenacao?.atual === 'ascending'
  const IconeOrdem = crescente ? ArrowUp : ArrowDown
  const cartao = (linha: T, cabeca: ReactNode) => (
    <>
      {/* O link do título vale para o cartão inteiro. */}
      <div className="text-base font-semibold break-words [&_a]:no-underline [&_a]:after:absolute [&_a]:after:inset-0">{cabeca}</div>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
        {demais.map((coluna) => (
          <div key={coluna.titulo} className="min-w-0">
            <dt className="text-xs text-texto-suave">{coluna.titulo}</dt>
            <dd className={classes('break-words [&_*]:whitespace-normal [&_a]:relative [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center', coluna.numerica && 'font-medium tabular-nums')}>{coluna.celula(linha)}</dd>
          </div>
        ))}
      </dl>
    </>
  )
  return (
    <div>
      {ordenaveis.length > 0 && (
        <div className="mb-3 flex items-end gap-2">
          <CampoSelecao
            rotulo="Ordenar por" className="flex-1" value={ordenada?.titulo ?? ''}
            onChange={(evento) => ordenaveis.find((coluna) => coluna.titulo === evento.target.value)?.ordenacao?.aoOrdenar()}
          >
            {!ordenada && <option value="">Escolha</option>}
            {ordenaveis.map((coluna) => <option key={coluna.titulo}>{coluna.titulo}</option>)}
          </CampoSelecao>
          {ordenada && (
            <Botao aria-label={crescente ? 'Ordem crescente. Inverter' : 'Ordem decrescente. Inverter'} onClick={ordenada.ordenacao?.aoOrdenar}>
              <IconeOrdem aria-hidden className="size-5" />
            </Botao>
          )}
        </div>
      )}
      {total && titulo && <div className="mb-2 rounded-lg bg-superficie-2 p-4">{cartao(total, 'Total')}</div>}
      <ul aria-label={legenda} className="-mx-4 divide-y divide-borda border-y border-borda">
        {linhas.slice(0, limite).map((linha) => (
          <li key={chave(linha)} className="relative px-4 py-3.5 has-[a:active]:bg-superficie-2">{cartao(linha, titulo?.celula(linha))}</li>
        ))}
      </ul>
      {linhas.length > limite && (
        <Botao className="mt-3 w-full" onClick={() => setLimite(limite + CARTOES_POR_VEZ)}>
          Mostrar mais<span className="font-normal text-texto-suave tabular-nums">{limite} de {linhas.length}</span>
        </Botao>
      )}
    </div>
  )
}

/** A primeira coluna identifica a linha. No celular, cada linha vira um cartão, sem rolagem horizontal. */
export function Tabela<T>({ legenda, colunas, linhas, chave, vazio = 'Nenhum registro encontrado', total }: TabelaProps<T>) {
  const celular = useCelular()
  if (linhas.length === 0) return <EstadoVazio titulo={vazio} />
  if (celular) return <Cartoes legenda={legenda} colunas={colunas} linhas={linhas} chave={chave} total={total} />
  return (
    <div role="region" aria-label={`${legenda}, área rolável`} tabIndex={0} className="relative -mx-5 overflow-x-auto px-5">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr className="border-b border-borda text-xs text-texto-suave">
            {colunas.map((coluna) => (
              <th key={coluna.titulo} scope="col" aria-sort={coluna.ordenacao?.atual ?? undefined} className={classes('px-3 py-2 font-medium whitespace-nowrap first:pl-0 last:pr-0', coluna.numerica && 'text-right')}>
                {coluna.ordenacao ? <TituloOrdenavel titulo={coluna.titulo} {...coluna.ordenacao} /> : coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={chave(linha)} className="border-b border-borda last:border-0 hover:bg-superficie-2">
              {colunas.map((coluna, indice) => {
                const estilo = classes('px-3 py-2.5 first:pl-0 last:pr-0', coluna.numerica && 'text-right whitespace-nowrap tabular-nums')
                return indice === 0 ? (
                  <th key={coluna.titulo} scope="row" className={classes(estilo, 'font-medium')}>{coluna.celula(linha)}</th>
                ) : (
                  <td key={coluna.titulo} className={estilo}>{coluna.celula(linha)}</td>
                )
              })}
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t border-borda font-semibold">
              {colunas.map((coluna, indice) => {
                const estilo = classes('px-3 py-2.5 first:pl-0 last:pr-0', coluna.numerica && 'text-right whitespace-nowrap tabular-nums')
                return indice === 0 ? (
                  <th key={coluna.titulo} scope="row" className={estilo}>Total</th>
                ) : (
                  <td key={coluna.titulo} className={estilo}>{coluna.celula(total)}</td>
                )
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

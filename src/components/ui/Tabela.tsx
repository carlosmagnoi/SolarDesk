import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { classes } from '@/lib/classes'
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
  total?: T
}

function TituloOrdenavel({ titulo, atual, aoOrdenar }: { titulo: string } & NonNullable<Coluna<unknown>['ordenacao']>) {
  const Icone = atual === 'ascending' ? ArrowUp : atual === 'descending' ? ArrowDown : ArrowUpDown
  return (
    <button type="button" onClick={aoOrdenar} className={classes('-my-1 inline-flex min-h-8 items-center gap-1 rounded hover:text-texto', atual && 'text-texto')}>
      {titulo}<Icone aria-hidden className={classes('size-3', !atual && 'opacity-60')} />
    </button>
  )
}

/** A primeira coluna identifica a linha. */
export function Tabela<T>({ legenda, colunas, linhas, chave, vazio = 'Nenhum registro encontrado', total }: TabelaProps<T>) {
  if (linhas.length === 0) return <EstadoVazio titulo={vazio} />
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

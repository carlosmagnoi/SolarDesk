import { ChartColumn, Table2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { type Coluna, Tabela } from '@/components/ui/Tabela'

export interface ItemLegenda {
  rotulo: string
  cor: string
}

interface CartaoGraficoProps<T> {
  titulo: string
  descricao: string
  legenda?: ItemLegenda[]
  /** Mesmos dados do gráfico, para a visão em tabela. */
  dados: T[]
  colunas: Coluna<T>[]
  chave: (linha: T) => string
  altura?: number
  children: ReactNode
}

export function CartaoGrafico<T>({ titulo, descricao, legenda, dados, colunas, chave, altura = 260, children }: CartaoGraficoProps<T>) {
  const [emTabela, setEmTabela] = useState(false)
  const Icone = emTabela ? ChartColumn : Table2
  return (
    <Cartao
      titulo={titulo}
      descricao={descricao}
      acoes={
        <Botao variante="discreto" className="-mt-2 -mr-2 shrink-0" onClick={() => setEmTabela(!emTabela)}>
          <Icone aria-hidden className="size-4" />
          {emTabela ? 'Gráfico' : 'Tabela'}
          <span className="sr-only">: {titulo}</span>
        </Botao>
      }
    >
      {dados.length === 0 ? (
        <EstadoVazio titulo="Sem dados no período" />
      ) : emTabela ? (
        <Tabela legenda={titulo} colunas={colunas} linhas={dados} chave={chave} />
      ) : (
        <figure aria-label={`${titulo}. ${descricao}. Use o botão Tabela para ler os valores.`}>
          {legenda && (
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-suave">
              {legenda.map((item) => (
                <li key={item.rotulo} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-sm" style={{ background: item.cor }} />
                  {item.rotulo}
                </li>
              ))}
            </ul>
          )}
          <div style={{ height: altura }}>{children}</div>
        </figure>
      )}
    </Cartao>
  )
}

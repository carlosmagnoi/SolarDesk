import type { ReactNode } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { Selo } from '@/components/ui/Selo'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { AUSENTE, formatarData, formatarMoeda, formatarQuantidade } from '@/lib/formatar'
import type { DocumentoFiscal } from '@/services/fiscal'
import { CLASSIFICACAO_MATERIAL, SEGMENTO_FORNECEDOR, STATUS_VALIDACAO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'

type Item = DocumentoFiscal['itens'][number]
type Rateio = DocumentoFiscal['rateios'][number]

const colunasItens = (entrada: boolean): Coluna<Item>[] => [
  { titulo: entrada ? 'Produto' : 'Serviço', celula: (item) => item.descricao },
  ...(entrada
    ? [{
        titulo: 'Classificação',
        celula: (item: Item) =>
          item.material ? <Selo>{CLASSIFICACAO_MATERIAL[item.material.classificacao]}</Selo> : <Selo tom="alerta">Sem classificação</Selo>,
      }]
    : []),
  { titulo: 'Quantidade', celula: (item) => formatarQuantidade(item.quantidade), numerica: true },
  { titulo: 'Valor unitário', celula: (item) => formatarMoeda(item.valorUnitario), numerica: true },
  { titulo: 'Total', celula: (item) => formatarMoeda(item.valorTotal), numerica: true },
]
const colunasRateio: Coluna<Rateio>[] = [
  { titulo: 'Destino', celula: ({ obra }) => obra?.nome ?? 'Estoque geral' },
  { titulo: 'Código', celula: ({ obra }) => <span className="whitespace-nowrap">{obra?.codigo ?? AUSENTE}</span> },
  { titulo: 'Valor', celula: (rateio) => formatarMoeda(rateio.valor), numerica: true },
]

function Dados({ titulo, linhas }: { titulo: string; linhas: [string, ReactNode][] }) {
  return (
    <section>
      <h3 className="mb-2 font-semibold">{titulo}</h3>
      <dl className="space-y-1.5">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex justify-between gap-6">
            <dt className="text-texto-suave">{rotulo}</dt>
            <dd className="text-right tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function DetalheDocumento({ documento }: { documento: DocumentoFiscal }) {
  const { nota, fornecedor, participante, itens, rateios } = documento
  const entrada = nota.tipo === 'entrada'
  return (
    <Cartao
      titulo={`Nota ${nota.numero}`}
      descricao={`${entrada ? 'Entrada' : 'Saída'} · ${formatarData(nota.emissao)}`}
      acoes={
        <span className="flex flex-wrap justify-end gap-1">
          {nota.situacao === 'cancelada' && <Selo tom="critico">Cancelada</Selo>}
          <SeloStatus rotulo={STATUS_VALIDACAO[nota.statusValidacao]} />
        </span>
      }
    >
      <div className="space-y-4 md:space-y-6">
        {nota.observacaoValidacao && <p className="rounded-lg bg-superficie-2 px-3 py-2">{nota.observacaoValidacao}</p>}
        <div className="grid gap-6 sm:grid-cols-2">
          <Dados
            titulo={entrada ? 'Fornecedor' : 'Cliente'}
            linhas={[['Nome', participante], ...(fornecedor ? [['Segmento', fornecedor.segmento && SEGMENTO_FORNECEDOR[fornecedor.segmento]] as [string, string]] : [])]}
          />
          <Dados
            titulo="Informações tributárias"
            linhas={[
              ['Destacado', entrada ? AUSENTE : formatarMoeda(nota.tributosDestacados)],
              ['Recuperável', entrada ? formatarMoeda(nota.tributosRecuperaveis) : AUSENTE],
              ['Total da nota', <strong key="total">{formatarMoeda(nota.valorTotal)}</strong>],
            ]}
          />
        </div>
        <section>
          <h3 className="mb-1 font-semibold">{entrada ? 'Produtos' : 'Serviços'}</h3>
          <Tabela legenda={`Itens da nota ${nota.numero}`} colunas={colunasItens(entrada)} linhas={itens} chave={(item) => item.descricao} />
        </section>
        <section>
          <h3 className="mb-1 font-semibold">Vínculo com obras</h3>
          <Tabela legenda={`Vínculos da nota ${nota.numero}`} colunas={colunasRateio} linhas={rateios} chave={(rateio) => rateio.obraId ?? 'estoque'} />
        </section>
      </div>
    </Cartao>
  )
}

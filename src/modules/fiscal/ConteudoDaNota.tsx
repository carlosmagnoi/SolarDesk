import type { ReactNode } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { Expansivel } from '@/components/ui/Expansivel'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { Centavos, ConteudoDaNota as Conteudo, ItemDaNotaFiscal, NotaFiscalLida, ParticipanteDaNota, TributoDaNotaFiscal } from '@/domain/types'
import { formatarData, formatarDecimal, formatarDocumento, formatarMoeda, formatarMomento } from '@/lib/formatar'
import { TRIBUTO_FISCAL } from '../rotulos'

/** Ausente no XML não é zero (RN-31). */
const NAO_INFORMADO = 'Não informado'
const texto = (valor: string | null) => valor ?? NAO_INFORMADO
const moeda = (valor: Centavos | null) => (valor === null ? NAO_INFORMADO : formatarMoeda(valor))

const AVISOS: Record<string, { titulo: string; texto: string; critico?: boolean }> = {
  homologacao: { titulo: 'Nota de teste, sem valor fiscal', texto: 'O emitente gerou este arquivo no ambiente de homologação. Peça a nota definitiva.', critico: true },
  sem_protocolo: { titulo: 'Sem protocolo de autorização', texto: 'O arquivo não traz a resposta da SEFAZ. Prefira o XML com o protocolo, que costuma ter "procNFe" no nome.' },
  destinatario_diferente: { titulo: 'O destinatário não é esta empresa', texto: 'O documento do destinatário é diferente do CNPJ cadastrado. Confira se a nota é desta empresa ou de uma filial.', critico: true },
  empresa_sem_cnpj: { titulo: 'Não foi possível conferir o destinatário', texto: 'A sua empresa está sem CNPJ no cadastro. Informe-o em Configurações para esta conferência funcionar.' },
  finalidade_especial: { titulo: 'Não é uma nota de compra comum', texto: 'A finalidade informada é de complemento, ajuste, devolução ou outra. Confira com o contador como tratá-la.' },
  soma_divergente: { titulo: 'Os itens não somam o total', texto: 'A soma dos itens é diferente dos totais informados na nota. Os valores foram mantidos como estão no arquivo.' },
  total_divergente: { titulo: 'O total da nota não fecha', texto: 'Produtos, descontos, frete, impostos e demais parcelas não resultam no total informado. O valor foi mantido como está no arquivo. Confira com o fornecedor antes de pagar.' },
  item_divergente: { titulo: 'Quantidade e preço não batem com o total de um item', texto: 'Em ao menos um produto, a multiplicação dá outro valor. Os números foram mantidos como estão no arquivo.' },
  tributo_nao_reconhecido: { titulo: 'Há tributos que não aparecem aqui', texto: 'O arquivo traz informações tributárias que o SolarDesk ainda não lê, como ISS ou regime monofásico. Elas continuam no XML original.' },
  fornecedor_inativo: { titulo: 'O fornecedor está inativo', texto: 'A nota pode ser importada, e o cadastro continua inativo.' },
}

export function AvisosDaNota({ avisos }: { avisos: string[] }) {
  return avisos.map((codigo) => {
    const aviso = AVISOS[codigo]
    return aviso && <Aviso key={codigo} tom={aviso.critico ? 'critico' : 'alerta'} titulo={aviso.titulo}>{aviso.texto}</Aviso>
  })
}

function Dados({ titulo, linhas }: { titulo: string; linhas: [string, ReactNode][] }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 font-semibold">{titulo}</h3>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="min-w-0">
            <dt className="text-xs text-texto-suave">{rotulo}</dt>
            <dd className="wrap-anywhere">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const dadosDe = ({ nome, nomeFantasia, documento, inscricaoEstadual, endereco, municipio, uf, cep }: ParticipanteDaNota): [string, ReactNode][] => [
  ['Razão social', texto(nome)], ['Nome fantasia', texto(nomeFantasia)],
  ['CNPJ ou CPF', documento ? formatarDocumento(documento) : NAO_INFORMADO], ['Inscrição estadual', texto(inscricaoEstadual)],
  ['Endereço', texto(endereco)], ['Município', [municipio, uf].filter(Boolean).join(', ') || NAO_INFORMADO],
  ['CEP', cep ? cep.replace(/^(\d{5})/, '$1-') : NAO_INFORMADO],
]

function Identificacao({ nota }: { nota: NotaFiscalLida }) {
  return (
    <Cartao titulo="Identificação">
      <div className="space-y-6">
        <Dados
          titulo="Nota"
          linhas={[
            ['Número e série', `${nota.numero}, série ${nota.serie}`], ['Emissão', formatarData(nota.emissao)],
            ['Natureza da operação', nota.naturezaOperacao], ['Operação do emitente', nota.tipoOperacao === 'saida' ? 'Saída (venda para a empresa)' : 'Entrada'],
            ['Protocolo no arquivo', nota.protocolo ? `${nota.protocolo}${nota.autorizadaEm ? `, em ${formatarMomento(nota.autorizadaEm)}` : ''}` : NAO_INFORMADO],
            ['Chave de acesso', <span key="chave" className="tabular-nums">{nota.chave.match(/.{4}/g)?.join(' ')}</span>],
          ]}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Dados titulo="Emitente" linhas={dadosDe(nota.emitente)} />
          {nota.destinatario && <Dados titulo="Destinatário" linhas={dadosDe(nota.destinatario)} />}
        </div>
      </div>
    </Cartao>
  )
}

const colunasDosItens: Coluna<ItemDaNotaFiscal>[] = [
  { titulo: 'Produto', celula: (item) => item.descricao },
  { titulo: 'Código', celula: (item) => item.codigo },
  { titulo: 'NCM', celula: (item) => texto(item.ncm) },
  { titulo: 'CFOP', celula: (item) => item.cfop },
  { titulo: 'CEST', celula: (item) => texto(item.cest) },
  { titulo: 'Quantidade', celula: (item) => `${formatarDecimal(item.quantidade)} ${item.unidade}`, numerica: true },
  { titulo: 'Valor unitário', celula: (item) => `R$ ${formatarDecimal(item.valorUnitario, 2)}`, numerica: true },
  { titulo: 'Total', celula: (item) => <>{formatarMoeda(item.valorTotal)}{!item.compoeTotal && <span className="block text-xs text-texto-suave">Fora do total da nota</span>}</>, numerica: true },
]
/** Colunas que só ocupam espaço quando algum item as traz. */
const ADICIONAIS: { titulo: string; campo: 'valorDesconto' | 'valorFrete' | 'valorSeguro' | 'valorOutras' }[] = [
  { titulo: 'Desconto', campo: 'valorDesconto' }, { titulo: 'Frete', campo: 'valorFrete' }, { titulo: 'Seguro', campo: 'valorSeguro' },
  { titulo: 'Outras despesas', campo: 'valorOutras' },
]

function Itens({ itens }: { itens: ItemDaNotaFiscal[] }) {
  const adicionais = ADICIONAIS.filter(({ campo }) => itens.some((item) => item[campo] !== null))
  return (
    <Cartao titulo="Produtos" descricao={itens.length === 1 ? '1 item' : `${itens.length} itens`}>
      <Tabela
        legenda="Produtos da nota" linhas={itens} chave={(item) => String(item.numero)}
        colunas={[...colunasDosItens, ...adicionais.map(({ titulo, campo }): Coluna<ItemDaNotaFiscal> => ({ titulo, celula: (item) => moeda(item[campo]), numerica: true }))]}
      />
    </Cartao>
  )
}

const nomeDoTributo = ({ tributo }: TributoDaNotaFiscal) => TRIBUTO_FISCAL[tributo]
const colunasDosTotais: Coluna<TributoDaNotaFiscal>[] = [
  { titulo: 'Tributo', celula: nomeDoTributo },
  { titulo: 'Base de cálculo', celula: (linha) => moeda(linha.baseCalculo), numerica: true },
  { titulo: 'Valor no documento', celula: (linha) => moeda(linha.valor), numerica: true },
]
const colunasPorItem: Coluna<TributoDaNotaFiscal>[] = [
  { titulo: 'Tributo', celula: nomeDoTributo },
  { titulo: 'CST ou CSOSN', celula: (linha) => texto(linha.cst) },
  { titulo: 'Base de cálculo', celula: (linha) => moeda(linha.baseCalculo), numerica: true },
  { titulo: 'Alíquota', celula: (linha) => (linha.aliquota === null ? NAO_INFORMADO : `${formatarDecimal(linha.aliquota)}%`), numerica: true },
  { titulo: 'Valor', celula: (linha) => moeda(linha.valor), numerica: true },
]

function Tributos({ itens, tributos }: Pick<Conteudo, 'itens' | 'tributos'>) {
  const totais = tributos.filter((linha) => linha.item === null)
  const comValor = totais.filter((linha) => linha.valor !== 0 || (linha.baseCalculo ?? 0) !== 0)
  const zerados = totais.filter((linha) => !comValor.includes(linha))
  const chave = (linha: TributoDaNotaFiscal) => `${linha.item}-${linha.tributo}`
  return (
    <>
      <Cartao titulo="Resumo tributário" descricao="Como o emitente informou. Não é o que a empresa deve, pagou ou pode recuperar.">
        <Tabela legenda="Tributos no total da nota" colunas={colunasDosTotais} linhas={comValor} chave={chave} vazio="Nenhum tributo com valor no total da nota" />
        <p className="mt-4 text-texto-suave">
          {zerados.length > 0 && <>Informados com valor zero: {zerados.map(nomeDoTributo).join(', ')}. </>}
          Os que não aparecem não foram informados no arquivo.
        </p>
      </Cartao>
      <Expansivel titulo="Tributos por produto" descricao="Situação tributária, base e alíquota de cada item">
        {itens.map((item) => (
          <Cartao key={item.numero} titulo={`${item.numero}. ${item.descricao}`}>
            <Tabela legenda={`Tributos do item ${item.numero}`} colunas={colunasPorItem} linhas={tributos.filter((linha) => linha.item === item.numero)} chave={chave} vazio="Nenhum tributo informado neste item" />
          </Cartao>
        ))}
      </Expansivel>
    </>
  )
}

/** Tudo o que foi lido do arquivo, igual na prévia e na nota gravada. */
export function ConteudoDaNota({ nota, itens, tributos }: Conteudo) {
  return (
    <>
      <GrupoIndicadores titulo="Totais da nota">
        <Indicador rotulo="Valor total" valor={formatarMoeda(nota.valorTotal)} apoio={nota.valorTotalReforma !== null && nota.valorTotalReforma !== nota.valorTotal ? `Com IBS, CBS e IS: ${formatarMoeda(nota.valorTotalReforma)}` : undefined} />
        <Indicador rotulo="Produtos" valor={formatarMoeda(nota.valorProdutos)} />
        <Indicador rotulo="Desconto" valor={moeda(nota.valorDesconto)} />
        <Indicador rotulo="Frete" valor={moeda(nota.valorFrete)} />
        <Indicador rotulo="Seguro" valor={moeda(nota.valorSeguro)} />
        <Indicador rotulo="Outras despesas" valor={moeda(nota.valorOutras)} />
      </GrupoIndicadores>
      <Itens itens={itens} />
      <Tributos itens={itens} tributos={tributos} />
      <Identificacao nota={nota} />
    </>
  )
}

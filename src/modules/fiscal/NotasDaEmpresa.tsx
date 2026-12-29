import { FileUp } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Abas } from '@/components/ui/Abas'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Paginacao } from '@/components/ui/Paginacao'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { competenciaDe, somarMeses } from '@/domain/calculations/datas'
import type { ConsultaCadastro, DestinacaoDaCompra, NotaNaLista, TentativaDeImportacao } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { useSecao } from '@/hooks/useSecao'
import { AUSENTE, formatarData, formatarMesLongo, formatarMoeda, formatarMomento } from '@/lib/formatar'
import { hoje } from '@/lib/hoje'
import { MENSAGENS } from '../acesso/mensagens'
import { CabecalhoModulo } from '../CabecalhoModulo'
import { type ColunaDaLista, ListaDeCadastro } from '../cadastros/ListaDeCadastro'
import { moduloPorId } from '../catalogo'
import { ProximasEtapas } from '../ProximasEtapas'
import { DESTINACAO_DA_COMPRA, RESULTADO_DA_IMPORTACAO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'

const ROTA = '/notas-fiscais'
const POR_PAGINA = 20
const MESES_NO_FILTRO = 24

const colunas: ColunaDaLista<NotaNaLista>[] = [
  { titulo: 'Fornecedor', celula: (linha) => linha.emitente },
  { titulo: 'Nota', celula: (linha) => <span className="whitespace-nowrap">{linha.numero}, série {linha.serie}</span> },
  { titulo: 'Emissão', celula: (linha) => formatarData(linha.emissao) },
  { titulo: 'Destinação', celula: (linha) => DESTINACAO_DA_COMPRA[linha.destinacao] },
  { titulo: 'Obra', celula: (linha) => linha.obra?.nome ?? AUSENTE },
  { titulo: 'Valor total', celula: (linha) => formatarMoeda(linha.valorTotal), numerica: true },
]

const LinkImportar = () => (
  <LinkInterno to={`${ROTA}/importar`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acao px-4 font-medium text-sobre-acao transition-colors hover:opacity-90 md:min-h-10">
    <FileUp aria-hidden className="size-4" />Importar XML
  </LinkInterno>
)

function Notas() {
  const { notas } = useCadastros()
  const obras = useConsulta(notas.opcoesDeObra)
  const meses = useMemo(() => {
    const atual = competenciaDe(hoje())
    return Object.fromEntries(Array.from({ length: MESES_NO_FILTRO }, (_, indice) => somarMeses(atual, -indice)).map((mes) => [mes, formatarMesLongo(mes)]))
  }, [])
  const opcoesDeObra = obras.status === 'sucesso' ? Object.fromEntries(obras.dados.map(({ id, codigo, nome }) => [id, `${codigo} · ${nome}`])) : {}
  const consultar = useCallback(({ termo, filtros, pagina, porPagina }: ConsultaCadastro) => notas.pagina({
    termo, pagina, porPagina,
    filtros: { destinacao: (filtros.destinacao ?? '') as DestinacaoDaCompra | '', obraId: filtros.obra ?? '', mes: filtros.mes ?? '' },
  }), [notas])
  return (
    <ListaDeCadastro
      recurso="notas_fiscais" titulo="Notas importadas" rota={ROTA} rotuloNovo="Importar XML" novo={<LinkImportar />} semSituacao
      dicaDaBusca="Fornecedor, CNPJ, número ou chave" consultar={consultar} colunas={colunas}
      filtros={[
        { campo: 'mes', rotulo: 'Mês da emissão', opcoes: meses },
        { campo: 'destinacao', rotulo: 'Destinação', opcoes: DESTINACAO_DA_COMPRA },
        { campo: 'obra', rotulo: 'Obra', opcoes: opcoesDeObra },
      ]}
      convite="Importe o XML que o fornecedor envia junto com a nota. Os dados aparecem para conferência antes de gravar."
    />
  )
}

const motivo = (codigo: string | null) => (codigo === null ? AUSENTE : codigo in MENSAGENS ? MENSAGENS[codigo as keyof typeof MENSAGENS] : 'O arquivo não foi aceito.')
const colunasDoHistorico: Coluna<TentativaDeImportacao>[] = [
  { titulo: 'Arquivo', celula: (linha) => <span className="inline-block min-w-32 wrap-anywhere">{linha.arquivo}</span> },
  { titulo: 'Resultado', celula: (linha) => <SeloStatus rotulo={RESULTADO_DA_IMPORTACAO[linha.resultado]} /> },
  { titulo: 'Quando', celula: (linha) => <span className="whitespace-nowrap tabular-nums">{formatarMomento(linha.em)}</span> },
  { titulo: 'Por', celula: (linha) => linha.autor || AUSENTE },
  { titulo: 'Detalhe', celula: (linha) => (linha.notaId ? <LinkInterno to={`${ROTA}/${linha.notaId}`} className="font-medium text-acao underline-offset-4 hover:underline">Abrir a nota</LinkInterno> : motivo(linha.motivo)) },
]

function Historico() {
  const { notas } = useCadastros()
  const [pagina, setPagina] = useState(1)
  const estado = useConsulta(useCallback(() => notas.tentativas(pagina, POR_PAGINA), [notas, pagina]))
  return (
    <Cartao titulo="Histórico de importações" descricao="Cada tentativa, inclusive as recusadas. O conteúdo de um arquivo recusado não é guardado.">
      <Consulta estado={estado}>
        {(dados) => dados.total === 0 ? <EstadoVazio titulo="Nenhuma importação ainda" /> : (
          <>
            <Tabela legenda="Histórico de importações" colunas={colunasDoHistorico} linhas={dados.itens} chave={(linha) => linha.id} />
            <Paginacao pagina={dados.pagina} porPagina={POR_PAGINA} total={dados.total} aoMudar={setPagina} />
          </>
        )}
      </Consulta>
    </Cartao>
  )
}

export function NotasDaEmpresa() {
  const pode = usePermissao()
  const modulo = moduloPorId('notas-fiscais')
  const secao = useSecao('secao', ['notas', 'historico'])
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} descricao="Notas de compra importadas do XML da NF-e." acoes={pode('criar', 'notas_fiscais') ? <LinkImportar /> : <span />} />
      <Abas
        rotulo="Notas fiscais"
        abas={[
          { rotulo: 'Notas', para: ROTA, ativa: secao === 'notas' },
          { rotulo: 'Histórico', para: `${ROTA}?secao=historico`, ativa: secao === 'historico' },
        ]}
      />
      {secao === 'historico' ? <Historico /> : <Notas />}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

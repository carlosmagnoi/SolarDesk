import { ArrowLeft } from 'lucide-react'
import { useCallback } from 'react'
import { useParams } from 'react-router'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { CustosDaObra } from '@/domain/calculations/custos'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { AUSENTE, formatarData, formatarMoeda, formatarPercentual, formatarPotencia } from '@/lib/formatar'
import { CATEGORIA_CUSTO, COBERTURA_GARANTIA, STATUS_CHAMADO, STATUS_OBRA, TIPO_CHAMADO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { ChamadoDaObra } from '@/services/obras'

const colunasCusto: Coluna<CustosDaObra['porCategoria'][number]>[] = [
  { titulo: 'Categoria', celula: (linha) => CATEGORIA_CUSTO[linha.categoria] },
  { titulo: 'Previsto', celula: (linha) => formatarMoeda(linha.previsto), numerica: true },
  { titulo: 'Comprometido', celula: (linha) => formatarMoeda(linha.comprometido), numerica: true },
  { titulo: 'Realizado', celula: (linha) => formatarMoeda(linha.realizado), numerica: true },
  {
    titulo: 'Saldo do orçamento',
    celula: (linha) => <span className={linha.saldo < 0 ? 'text-critico' : undefined}>{formatarMoeda(linha.saldo)}</span>,
    numerica: true,
  },
]
const colunasChamado: Coluna<ChamadoDaObra>[] = [
  { titulo: 'Chamado', celula: ({ chamado }) => chamado.descricao },
  { titulo: 'Tipo', celula: ({ chamado }) => TIPO_CHAMADO[chamado.tipo] },
  { titulo: 'Situação', celula: ({ chamado }) => <SeloStatus rotulo={STATUS_CHAMADO[chamado.status]} /> },
  { titulo: 'Custo', celula: ({ custo }) => formatarMoeda(custo), numerica: true },
]

export default function ObraDetalhe() {
  const { obraId = '' } = useParams()
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.obras.obter(obraId), [servicos, obraId]))
  return (
    <div className="space-y-6">
      <LinkInterno to="/obras" className="inline-flex min-h-10 items-center gap-2 text-texto-suave hover:text-texto">
        <ArrowLeft aria-hidden className="size-4" /> Todas as obras
      </LinkInterno>
      <Consulta estado={estado}>
        {(detalhe) => {
          if (!detalhe) {
            return (
              <>
                <CabecalhoPagina titulo="Obra não encontrada" descricao="Confira o endereço ou escolha uma obra na lista." />
                <Cartao><EstadoVazio titulo="Não há obra com este identificador" /></Cartao>
              </>
            )
          }
          const { obra, cliente, contrato, custos, resultado, chamados, garantias } = detalhe
          return (
            <>
              <CabecalhoPagina
                titulo={obra.nome}
                descricao={`${obra.codigo} · ${cliente ? `${cliente.nome} · ` : ''}${obra.cidade}, ${obra.uf} · ${formatarPotencia(obra.potenciaWp)}`}
                acoes={
                  <span className="flex flex-wrap items-center gap-2">
                    <SeloStatus rotulo={STATUS_OBRA[obra.status]} />
                    {custos.acimaDoOrcamento && <Selo tom="critico">Acima do orçamento</Selo>}
                    <LinkInterno to={`/?obra=${obra.id}`} className="font-medium text-acao underline-offset-4 hover:underline">Ver no dashboard</LinkInterno>
                  </span>
                }
              />
              <GrupoIndicadores>
                <Indicador rotulo="Contrato" valor={contrato ? formatarMoeda(contrato.valor) : AUSENTE} apoio={contrato?.numero ?? 'Sem contrato registrado'} />
                <Indicador rotulo="Faturado" valor={formatarMoeda(resultado.faturado)} apoio="Notas válidas emitidas" />
                <Indicador rotulo="Resultado acumulado" valor={formatarMoeda(resultado.resultado)} apoio="Antes de despesas operacionais" />
                <Indicador rotulo="Margem da obra" valor={formatarPercentual(resultado.margem)} apoio="Sobre a receita líquida" />
              </GrupoIndicadores>
              <Cartao titulo="Custos por categoria" descricao="Comprometido é o saldo de pedidos aprovados que ainda não virou custo.">
                <Tabela legenda="Custos por categoria" colunas={colunasCusto} linhas={custos.porCategoria} chave={(linha) => linha.categoria} />
                <p className="mt-4 border-t border-borda pt-4">
                  Previsto <strong className="tabular-nums">{formatarMoeda(custos.previsto)}</strong>; realizado mais comprometido{' '}
                  <strong className="tabular-nums">{formatarMoeda(custos.assumido)}</strong>.
                </p>
              </Cartao>
              <div className="grid gap-4 lg:grid-cols-2">
                <Cartao titulo="Pós-obra" descricao="Garantia e retrabalho reduzem o resultado desta obra.">
                  <Tabela legenda="Chamados de pós-obra" colunas={colunasChamado} linhas={chamados} chave={({ chamado }) => chamado.id} vazio="Nenhum chamado nesta obra" />
                </Cartao>
                <Cartao titulo="Prazos e garantias">
                  <dl className="space-y-2">
                    {[
                      ['Início', obra.dataInicio],
                      ['Conclusão prevista', obra.dataPrevistaConclusao],
                      ['Conclusão', obra.dataConclusao],
                      ...garantias.map((garantia) => [`Garantia: ${COBERTURA_GARANTIA[garantia.cobertura].toLowerCase()}`, garantia.fim]),
                    ].map(([rotulo, data]) => (
                      <div key={rotulo} className="flex justify-between gap-6">
                        <dt className="text-texto-suave">{rotulo}</dt>
                        <dd className="tabular-nums">{formatarData(data ?? null)}</dd>
                      </div>
                    ))}
                  </dl>
                </Cartao>
              </div>
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

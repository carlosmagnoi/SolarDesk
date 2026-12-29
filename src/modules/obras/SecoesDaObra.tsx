import { Cartao } from '@/components/ui/Cartao'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { CustosDaObra } from '@/domain/calculations/custos'
import { AUSENTE, formatarData, formatarMoeda, formatarPercentual, formatarQuantidade } from '@/lib/formatar'
import type { ChamadoDaObra, DetalheDaObra, EquipeDaObra, MaterialDaObra } from '@/services/obras'
import { CATEGORIA_CUSTO, CLASSIFICACAO_MATERIAL, COBERTURA_GARANTIA, STATUS_CHAMADO, TIPO_CHAMADO } from '../rotulos'
import { SeloStatus } from '../SeloStatus'

type Secao = { detalhe: DetalheDaObra }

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
const colunasEquipe: Coluna<EquipeDaObra>[] = [
  { titulo: 'Equipe', celula: ({ equipe }) => equipe.nome },
  { titulo: 'Especialidade', celula: ({ equipe }) => equipe.especialidade },
  { titulo: 'Horas de equipe', celula: ({ horas }) => formatarQuantidade(horas), numerica: true },
  { titulo: 'Custo', celula: ({ custo }) => formatarMoeda(custo), numerica: true },
]
const colunasMaterial: Coluna<MaterialDaObra>[] = [
  { titulo: 'Material', celula: ({ material }) => material.descricao },
  { titulo: 'Classificação', celula: ({ material }) => CLASSIFICACAO_MATERIAL[material.classificacao] },
  { titulo: 'Consumido', celula: ({ material, quantidade }) => `${formatarQuantidade(quantidade)} ${material.unidade}`, numerica: true },
  { titulo: 'Custo', celula: ({ valor }) => formatarMoeda(valor), numerica: true },
]
const colunasChamado: Coluna<ChamadoDaObra>[] = [
  { titulo: 'Chamado', celula: ({ chamado }) => chamado.descricao },
  { titulo: 'Tipo', celula: ({ chamado }) => TIPO_CHAMADO[chamado.tipo] },
  { titulo: 'Situação', celula: ({ chamado }) => <SeloStatus rotulo={STATUS_CHAMADO[chamado.status]} /> },
  { titulo: 'Custo', celula: ({ custo }) => formatarMoeda(custo), numerica: true },
]

function Datas({ linhas }: { linhas: [string, string | null][] }) {
  return (
    <dl className="divide-y divide-borda">
      {linhas.map(([rotulo, data]) => (
        <div key={rotulo} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-texto-suave">{rotulo}</dt>
          <dd className="tabular-nums">{formatarData(data)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** O que a seção ainda não faz, para ninguém procurar um botão que não existe. */
const Previsto = ({ fase, children }: { fase: number; children: string }) => (
  <p className="mt-4 border-t border-borda pt-4 text-texto-suave">Somente leitura. Previsto para a fase {fase}: {children}.</p>
)

export function Resumo({ detalhe: { obra, contrato, custos, resultado } }: Secao) {
  const ficha = `/obras/${obra.id}`
  return (
    <>
      <GrupoIndicadores>
        <Indicador rotulo="Contrato" valor={contrato ? formatarMoeda(contrato.valor) : AUSENTE} apoio={contrato?.numero ?? 'Sem contrato registrado'} />
        <Indicador rotulo="Faturado" valor={formatarMoeda(resultado.faturado)} apoio="Notas válidas emitidas" />
        <Indicador rotulo="Resultado acumulado" valor={formatarMoeda(resultado.resultado)} apoio="Antes de despesas operacionais" tom={resultado.resultado < 0 ? 'critico' : 'normal'} />
        <Indicador rotulo="Margem da obra" valor={formatarPercentual(resultado.margem)} apoio="Sobre a receita líquida" />
      </GrupoIndicadores>
      <GrupoIndicadores titulo="Orçamento">
        <Indicador rotulo="Previsto" valor={formatarMoeda(custos.previsto)} para={`${ficha}?aba=custos`} />
        <Indicador rotulo="Realizado" valor={formatarMoeda(custos.realizado)} para={`${ficha}?aba=custos`} />
        <Indicador rotulo="Comprometido" valor={formatarMoeda(custos.comprometido)} para={`${ficha}?aba=custos`} />
        <Indicador rotulo="Saldo do orçamento" valor={formatarMoeda(custos.saldo)} para={`${ficha}?aba=custos`} tom={custos.acimaDoOrcamento ? 'critico' : 'normal'} />
      </GrupoIndicadores>
    </>
  )
}

export function Cronograma({ detalhe: { obra } }: Secao) {
  return (
    <Cartao titulo="Prazos da obra">
      <Datas linhas={[['Início', obra.dataInicio], ['Conclusão prevista', obra.dataPrevistaConclusao], ['Conclusão', obra.dataConclusao]]} />
      <Previsto fase={3}>etapas e avanço físico</Previsto>
    </Cartao>
  )
}

export function Custos({ detalhe: { custos } }: Secao) {
  return (
    <Cartao titulo="Custos por categoria" descricao="Comprometido é o saldo de pedidos aprovados que ainda não virou custo.">
      <Tabela legenda="Custos por categoria" colunas={colunasCusto} linhas={custos.porCategoria} chave={(linha) => linha.categoria} />
      <p className="mt-4 border-t border-borda pt-4">
        Previsto <strong className="tabular-nums">{formatarMoeda(custos.previsto)}</strong>; realizado mais comprometido{' '}
        <strong className="tabular-nums">{formatarMoeda(custos.assumido)}</strong>.
      </p>
      <Previsto fase={3}>versões do orçamento e lançamento de custos</Previsto>
    </Cartao>
  )
}

export function Equipes({ detalhe: { equipes } }: Secao) {
  return (
    <Cartao titulo="Equipes e mão de obra" descricao="Horas apropriadas a esta obra.">
      <Tabela legenda="Equipes da obra" colunas={colunasEquipe} linhas={equipes} chave={({ equipe }) => equipe.id} vazio="Nenhuma hora apropriada a esta obra" />
      <Previsto fase={3}>formação de equipes e apontamento pelo celular</Previsto>
    </Cartao>
  )
}

export function Materiais({ detalhe: { materiais } }: Secao) {
  return (
    <Cartao titulo="Materiais consumidos" descricao="O que saiu do estoque para a obra, menos o que voltou.">
      <Tabela legenda="Materiais consumidos" colunas={colunasMaterial} linhas={materiais} chave={({ material }) => material.id} vazio="Nenhum material consumido nesta obra" />
      <Previsto fase={3}>saídas, devoluções e reserva de material</Previsto>
    </Cartao>
  )
}

export function PosObra({ detalhe: { chamados, garantias } }: Secao) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Cartao titulo="Chamados" descricao="Garantia e retrabalho reduzem o resultado desta obra.">
        <Tabela legenda="Chamados de pós-obra" colunas={colunasChamado} linhas={chamados} chave={({ chamado }) => chamado.id} vazio="Nenhum chamado nesta obra" />
        <Previsto fase={6}>abertura e atendimento de chamados</Previsto>
      </Cartao>
      <Cartao titulo="Fim das garantias">
        {garantias.length === 0 ? <p className="text-texto-suave">Nenhuma garantia registrada.</p> : (
          <Datas linhas={garantias.map((garantia) => [COBERTURA_GARANTIA[garantia.cobertura], garantia.fim])} />
        )}
      </Cartao>
    </div>
  )
}

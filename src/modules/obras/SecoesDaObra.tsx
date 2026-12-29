import { Circle, CircleCheck, CircleDot } from 'lucide-react'
import type { ReactNode } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/Estados'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { Progresso } from '@/components/ui/Progresso'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { CustosDaObra } from '@/domain/calculations/custos'
import { entradasNasEtapas, estaAtrasada, ETAPAS } from '@/domain/calculations/obras'
import type { EventoDaObra, PessoaDaObra } from '@/domain/types'
import { useAmbiente } from '@/hooks/ambiente'
import { usePermissao } from '@/hooks/permissao'
import { classes } from '@/lib/classes'
import { AUSENTE, formatarData, formatarInstante, formatarMoeda, formatarMomento, formatarPercentual, formatarPotencia, formatarQuantidade } from '@/lib/formatar'
import type { ChamadoDaObra, DetalheDaObra, EquipeDaObra, MaterialDaObra } from '@/services/obras'
import {
  CATEGORIA_CUSTO, CLASSIFICACAO_MATERIAL, COBERTURA_GARANTIA, ETAPA_OBRA, STATUS_CHAMADO, STATUS_OBRA, TIPO_CHAMADO, TIPO_ESTRUTURA, TIPO_TELHADO,
} from '../rotulos'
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

function Lista({ linhas }: { linhas: [rotulo: string, valor: ReactNode][] }) {
  return (
    <dl className="divide-y divide-borda">
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-texto-suave">{rotulo}</dt>
          <dd className="min-w-0 text-right break-words tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Só leitura: o que a seção ainda não faz na demonstração. */
const Previsto = ({ fase, children }: { fase: number; children: string }) => (
  <p className="mt-4 border-t border-borda pt-4 text-texto-suave">Somente leitura. Previsto para a fase {fase}: {children}.</p>
)

/** Área que depende de um módulo futuro. Não mostra número nenhum, nem zero. */
const NaoImplementada = ({ titulo, fase, children }: { titulo: string; fase: number; children: string }) => (
  <Cartao titulo={titulo}><EstadoVazio titulo="Ainda não implementado">{children} Previsto para a fase {fase}.</EstadoVazio></Cartao>
)
const useDemonstracao = () => useAmbiente().tipo === 'demo'

const valorOuAusente = (valor: number | null) => (valor === null ? AUSENTE : formatarMoeda(valor))

/** Os cinco números da obra (RN-29). Não há lucro aqui: faltam custos, tributos e recebimentos. */
function Orcamento({ detalhe: { obra, contrato, acompanhamento }, comLinks = false }: Secao & { comLinks?: boolean }) {
  const demo = useDemonstracao()
  const { contratado, orcamento, realizado, diferenca, execucao } = acompanhamento
  const passou = diferenca !== null && diferenca < 0
  const para = (aba: string) => (comLinks ? { para: `/obras/${obra.id}?aba=${aba}` } : {})
  return (
    <GrupoIndicadores titulo="Contrato e orçamento">
      <Indicador rotulo="Valor contratado" valor={valorOuAusente(contratado)} apoio={contratado === null ? 'Não informado' : contrato?.numero ?? 'Informado na obra'} {...para('financeiro')} />
      <Indicador rotulo="Orçamento previsto" valor={valorOuAusente(orcamento)} apoio={orcamento === null ? 'Não informado' : demo ? 'Soma dos itens' : 'Estimativa inicial'} {...para('custos')} />
      <Indicador rotulo="Custos registrados" valor={formatarMoeda(realizado)} apoio={demo ? 'Lançados até a data de referência' : 'O lançamento de custos ainda não existe'} {...para('custos')} />
      <Indicador rotulo="Orçamento menos custos" valor={valorOuAusente(diferenca)} apoio={passou ? 'Custos acima do orçamento' : `Execução: ${formatarPercentual(execucao)}`} tom={passou ? 'critico' : 'normal'} {...para('financeiro')} />
    </GrupoIndicadores>
  )
}

function useValoresVisiveis() {
  const pode = usePermissao()
  return useDemonstracao() || pode('ler', 'obras_valores')
}

export function VisaoGeral({ detalhe }: Secao) {
  const { obra, cliente, ficha } = detalhe
  const demo = useDemonstracao()
  const local = [ficha.endereco, `${obra.cidade}, ${obra.uf}`, ficha.cep && `CEP ${ficha.cep.replace(/^(\d{5})/, '$1-')}`].filter(Boolean).join(' · ')
  return (
    <>
      {useValoresVisiveis() && <Orcamento detalhe={detalhe} comLinks />}
      <Cartao titulo="Dados da obra">
        <Lista linhas={[
          ['Código', obra.codigo],
          // Nem todo perfil que vê obras pode ver clientes (RN-19).
          ...(cliente ? [['Cliente', cliente.nome]] as [string, string][] : []),
          ['Instalação', local],
          ['Potência', formatarPotencia(obra.potenciaWp)],
          ['Início', formatarData(obra.dataInicio)],
          ['Previsão de conclusão', formatarData(obra.dataPrevistaConclusao)],
          ['Conclusão', formatarData(obra.dataConclusao)],
        ]} />
      </Cartao>
      {!demo && <Cartao titulo="Observações"><p className={classes('break-words whitespace-pre-line', !ficha.observacoes && 'text-texto-suave')}>{ficha.observacoes || 'Nenhuma observação.'}</p></Cartao>}
    </>
  )
}

export function DadosTecnicos({ detalhe: { ficha } }: Secao) {
  return (
    <Cartao titulo="Dados técnicos">
      <Lista linhas={[
        ['Potência do sistema', formatarPotencia(ficha.potenciaWp)],
        ['Módulos fotovoltaicos', ficha.modulos ?? AUSENTE],
        ['Modelo do inversor', ficha.inversorModelo || AUSENTE],
        ['Inversores', ficha.inversores ?? AUSENTE],
        ['Estrutura', ficha.estrutura ? TIPO_ESTRUTURA[ficha.estrutura] : AUSENTE],
        ['Telhado', ficha.telhado ? TIPO_TELHADO[ficha.telhado] : AUSENTE],
      ]} />
    </Cartao>
  )
}

const colunasPessoa: Coluna<PessoaDaObra>[] = [
  { titulo: 'Pessoa', celula: ({ nome }) => nome },
  { titulo: 'Função', celula: ({ funcao }) => funcao || AUSENTE },
]
export function Equipe({ detalhe: { ficha, pessoas } }: Secao) {
  const nomeDe = (id: string) => pessoas.find((pessoa) => pessoa.id === id)?.nome ?? AUSENTE
  return (
    <>
      <Cartao titulo="Responsáveis">
        <Lista linhas={[['Técnico', nomeDe(ficha.responsavelTecnicoId)], ['Comercial', nomeDe(ficha.responsavelComercialId)]]} />
      </Cartao>
      <Cartao titulo="Equipe" descricao="Quem trabalha nesta obra.">
        <Tabela legenda="Equipe da obra" colunas={colunasPessoa} linhas={pessoas.filter(({ id }) => ficha.equipe.includes(id))} chave={({ id }) => id} vazio="Nenhuma pessoa na equipe" />
      </Cartao>
    </>
  )
}

export function Cronograma({ detalhe: { obra, historico, referencia } }: Secao) {
  const entradas = entradasNasEtapas(historico, obra.etapa)
  const atual = ETAPAS.indexOf(obra.etapa)
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Cartao titulo="Etapas" descricao="A data é a do registro da mudança no SolarDesk.">
        <ol className="space-y-1">
          {ETAPAS.map((etapa, indice) => {
            const feita = indice < atual || obra.etapa === 'concluida'
            const Icone = feita ? CircleCheck : indice === atual ? CircleDot : Circle
            const entrada = entradas[etapa]
            return (
              <li key={etapa} aria-current={indice === atual ? 'step' : undefined} className="flex min-h-10 items-center gap-3">
                <Icone aria-hidden className={classes('size-5 shrink-0', indice <= atual ? 'text-acao' : 'text-texto-suave')} />
                <span className={classes('min-w-0 flex-1', indice === atual && 'font-semibold', indice > atual && 'text-texto-suave')}>
                  {ETAPA_OBRA[etapa]}<span className="sr-only">{feita ? ', passou' : indice === atual ? ', etapa atual' : ', a seguir'}</span>
                </span>
                {entrada && <span className="text-texto-suave tabular-nums">{formatarInstante(entrada)}</span>}
              </li>
            )
          })}
        </ol>
      </Cartao>
      <Cartao titulo="Prazos">
        <Lista linhas={[['Início', formatarData(obra.dataInicio)], ['Previsão de conclusão', formatarData(obra.dataPrevistaConclusao)], ['Conclusão', formatarData(obra.dataConclusao)]]} />
        {estaAtrasada(obra, referencia) && <div className="mt-4"><Aviso tom="alerta" titulo="A previsão de conclusão já passou">Conclua a obra ou reveja a previsão.</Aviso></div>}
        <p className="mt-4 border-t border-borda pt-4 text-texto-suave">Ainda não implementado: datas planejadas por etapa e avanço físico. Previsto para a fase 3.</p>
      </Cartao>
    </div>
  )
}

export function Documentos() {
  return <NaoImplementada titulo="Documentos" fase={3}>Projeto, ART, parecer de acesso, fotos e contratos ficarão guardados aqui.</NaoImplementada>
}

export function Financeiro({ detalhe }: Secao) {
  const demo = useDemonstracao()
  const { acompanhamento: { execucao, orcamento, realizado }, resultado } = detalhe
  return (
    <>
      <Orcamento detalhe={detalhe} />
      <Cartao titulo="Execução do orçamento" descricao="Quanto do orçamento já virou custo registrado.">
        {execucao === null ? <p className="text-texto-suave">{orcamento === null ? 'Informe o custo estimado para acompanhar a execução.' : 'O orçamento está zerado, então não há percentual.'}</p> : (
          <>
            <p className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><strong className="text-lg tabular-nums">{formatarPercentual(execucao)}</strong><span className="text-texto-suave tabular-nums">{formatarMoeda(realizado)} de {valorOuAusente(orcamento)}</span></p>
            <Progresso rotulo="Execução do orçamento" valor={execucao} texto={formatarPercentual(execucao)} tom={execucao > 10_000 ? 'critico' : 'normal'} />
          </>
        )}
      </Cartao>
      {demo ? (
        <GrupoIndicadores titulo="Resultado até a data de referência">
          <Indicador rotulo="Faturado" valor={formatarMoeda(resultado.faturado)} apoio="Notas válidas emitidas" />
          <Indicador rotulo="Resultado acumulado" valor={formatarMoeda(resultado.resultado)} apoio="Antes de despesas operacionais" tom={resultado.resultado < 0 ? 'critico' : 'normal'} />
          <Indicador rotulo="Margem da obra" valor={formatarPercentual(resultado.margem)} apoio="Sobre a receita líquida" />
        </GrupoIndicadores>
      ) : (
        <Aviso titulo="Isto não é o lucro da obra">
          Faturamento, recebimentos, tributos e o lançamento de custos ainda não existem no SolarDesk. Uma nota de compra vinculada a esta obra é só o documento, e não um custo. O contrato menos o orçamento é só uma expectativa, por isso não aparece como resultado.
        </Aviso>
      )}
    </>
  )
}

function descreverEvento(evento: EventoDaObra): string {
  switch (evento.tipo) {
    case 'criacao': return 'Obra criada'
    case 'etapa': return `${ETAPA_OBRA[evento.de]} → ${ETAPA_OBRA[evento.para]}`
    case 'situacao': return evento.para !== 'ativa' ? `Obra ${STATUS_OBRA[evento.para].texto.toLowerCase()}` : evento.de === 'suspensa' ? 'Obra retomada' : 'Obra reaberta'
    case 'arquivamento': return evento.para === 'arquivada' ? 'Obra arquivada' : 'Obra desarquivada'
  }
}
export function Historico({ detalhe: { historico } }: Secao) {
  return (
    <Cartao titulo="Histórico" descricao="Mudanças de etapa e de situação. Alterações nos demais campos ficam na auditoria da empresa.">
      {historico.length === 0 ? <EstadoVazio titulo="Nenhum registro" /> : (
        <ol aria-label="Histórico da obra" className="divide-y divide-borda">
          {historico.map((evento) => (
            <li key={evento.id} className="py-3 first:pt-0 last:pb-0">
              <p className="font-medium">{descreverEvento(evento)}</p>
              {evento.tipo === 'situacao' && evento.motivo && <p className="mt-0.5 break-words whitespace-pre-line">{evento.motivo}</p>}
              <p className="mt-0.5 text-texto-suave tabular-nums">{formatarMomento(evento.em)}{evento.autor && ` · ${evento.autor}`}</p>
            </li>
          ))}
        </ol>
      )}
    </Cartao>
  )
}

export function Custos({ detalhe }: Secao) {
  const { custos } = detalhe
  if (!useDemonstracao()) {
    return (
      <>
        <Orcamento detalhe={detalhe} />
        <NaoImplementada titulo="Custos por categoria" fase={3}>Pedidos, consumo de materiais, horas e despesas alimentarão os custos desta obra.</NaoImplementada>
      </>
    )
  }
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

export function MaoDeObra({ detalhe: { equipes } }: Secao) {
  if (!useDemonstracao()) return <NaoImplementada titulo="Mão de obra" fase={3}>As horas e diárias de cada pessoa nesta obra aparecerão aqui.</NaoImplementada>
  return (
    <Cartao titulo="Mão de obra" descricao="Horas apropriadas a esta obra.">
      <Tabela legenda="Equipes da obra" colunas={colunasEquipe} linhas={equipes} chave={({ equipe }) => equipe.id} vazio="Nenhuma hora apropriada a esta obra" />
      <Previsto fase={3}>formação de equipes e apontamento pelo celular</Previsto>
    </Cartao>
  )
}

export function Materiais({ detalhe: { materiais } }: Secao) {
  if (!useDemonstracao()) return <NaoImplementada titulo="Materiais" fase={3}>O material consumido virá das saídas do estoque para esta obra.</NaoImplementada>
  return (
    <Cartao titulo="Materiais consumidos" descricao="O que saiu do estoque para a obra, menos o que voltou.">
      <Tabela legenda="Materiais consumidos" colunas={colunasMaterial} linhas={materiais} chave={({ material }) => material.id} vazio="Nenhum material consumido nesta obra" />
      <Previsto fase={3}>saídas, devoluções e reserva de material</Previsto>
    </Cartao>
  )
}

export function PosObra({ detalhe: { chamados, garantias } }: Secao) {
  if (!useDemonstracao()) return <NaoImplementada titulo="Pós-obra" fase={6}>Garantias, chamados e manutenções desta obra, com o custo lançado nela.</NaoImplementada>
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Cartao titulo="Chamados" descricao="Garantia e retrabalho reduzem o resultado desta obra.">
        <Tabela legenda="Chamados de pós-obra" colunas={colunasChamado} linhas={chamados} chave={({ chamado }) => chamado.id} vazio="Nenhum chamado nesta obra" />
        <Previsto fase={6}>abertura e atendimento de chamados</Previsto>
      </Cartao>
      <Cartao titulo="Fim das garantias">
        {garantias.length === 0 ? <p className="text-texto-suave">Nenhuma garantia registrada.</p> : (
          <Lista linhas={garantias.map((garantia) => [COBERTURA_GARANTIA[garantia.cobertura], formatarData(garantia.fim)])} />
        )}
      </Cartao>
    </div>
  )
}

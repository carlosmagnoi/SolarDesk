import { lazy, Suspense, useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoCarregando, EstadoVazio } from '@/components/ui/Estados'
import { Expansivel } from '@/components/ui/Expansivel'
import { PainelFiltros } from '@/components/ui/PainelFiltros'
import { useAmbiente } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useCelular } from '@/hooks/useCelular'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarData, formatarMesLongo } from '@/lib/formatar'
import { moduloPorId } from '@/modules/catalogo'
import { AcoesRapidas } from '@/modules/dashboard/AcoesRapidas'
import { AvisoSemLancamentos } from '@/modules/dashboard/AvisoSemLancamentos'
import { CentralDeAlertas } from '@/modules/dashboard/CentralDeAlertas'
import { Demonstrativo } from '@/modules/dashboard/Demonstrativo'
import { Indicadores, IndicadoresEssenciais } from '@/modules/dashboard/Indicadores'
import { PrimeirosPassos } from '@/modules/dashboard/PrimeirosPassos'
import { type Painel, PERIODO_PADRAO, PERIODOS_ACUMULADOS } from '@/services/painel'

const Graficos = lazy(() => import('@/modules/dashboard/Graficos'))

type Parametro = 'periodo' | 'obra'

function Filtros({ painel, aoMudar, aoLimpar }: { painel: Painel; aoMudar: (parametro: Parametro, valor: string) => void; aoLimpar: () => void }) {
  const { filtro, opcoes } = painel
  const obraId = filtro.obra?.obra.id ?? ''
  return (
    <PainelFiltros rotulo="Filtros do dashboard" ativos={Number(obraId !== '') + Number(filtro.periodo !== PERIODO_PADRAO)}>
      <CampoSelecao rotulo="Período" className="w-full sm:w-48" value={filtro.periodo} onChange={(evento) => aoMudar('periodo', evento.target.value)}>
        <optgroup label="Acumulado">
          {PERIODOS_ACUMULADOS.map((meses) => <option key={meses} value={`${meses}m`}>Últimos {meses} meses</option>)}
        </optgroup>
        {opcoes.competencias.length > 0 && (
          <optgroup label="Um mês">
            {opcoes.competencias.map((competencia) => <option key={competencia} value={competencia}>{formatarMesLongo(competencia)}</option>)}
          </optgroup>
        )}
      </CampoSelecao>
      <CampoSelecao rotulo="Obra" className="w-full sm:w-64" value={obraId} onChange={(evento) => aoMudar('obra', evento.target.value)}>
        <option value="">Todas as obras</option>
        {opcoes.obras.map((obra) => <option key={obra.id} value={obra.id}>{obra.codigo} · {obra.nome}</option>)}
      </CampoSelecao>
      {(obraId || filtro.periodo !== PERIODO_PADRAO) && <Botao variante="discreto" onClick={aoLimpar}>Limpar filtros</Botao>}
    </PainelFiltros>
  )
}

export default function Dashboard() {
  const modulo = moduloPorId('dashboard')
  const servicos = useServicos()
  const ambiente = useAmbiente()
  const celular = useCelular()
  const primeirosPassos = ambiente.tipo === 'empresa' && <PrimeirosPassos vinculo={ambiente.vinculo} />
  // O filtro fica no endereço: pode ser compartilhado e sobrevive a recarregar a página.
  const [parametros, setParametros] = useSearchParams()
  const periodo = parametros.get('periodo')
  const obraId = parametros.get('obra')
  const estado = useConsulta(useCallback(() => servicos.painel.obter({ periodo, obraId }), [servicos, periodo, obraId]))

  const filtrar = (parametro: Parametro, valor: string) =>
    setParametros(
      (atuais) => {
        const novos = new URLSearchParams(atuais)
        if (valor && valor !== PERIODO_PADRAO) novos.set(parametro, valor)
        else novos.delete(parametro)
        return novos
      },
      { preventScrollReset: true },
    )

  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoPagina
        titulo={modulo.titulo}
        descricao={
          estado.status === 'sucesso'
            ? `De ${formatarData(estado.dados.periodo.inicio)} a ${formatarData(estado.dados.periodo.fim)}. ${ambiente.tipo === 'demo' ? 'Dados fictícios, com posição' : 'Posição'} em ${formatarData(estado.dados.referencia)}.`
            : modulo.descricao
        }
        acoes={estado.status === 'sucesso' && <Filtros painel={estado.dados} aoMudar={filtrar} aoLimpar={() => setParametros({}, { preventScrollReset: true })} />}
      />
      {!celular && primeirosPassos}
      <Consulta estado={estado}>
        {(painel) => {
          const graficos = painel.semRegistros ? (
            <Cartao><EstadoVazio titulo="Ainda não há o que mostrar em gráficos">Eles aparecem com as primeiras notas, custos e despesas da empresa.</EstadoVazio></Cartao>
          ) : (
            <Suspense fallback={<EstadoCarregando rotulo="Carregando gráficos" />}>
              <Graficos painel={painel} aoEscolherObra={(id) => filtrar('obra', id)} />
            </Suspense>
          )
          const demonstrativo = (
            <>
              {painel.semRegistros && painel.opcoes.obras.length > 0 && <AvisoSemLancamentos />}
              <Demonstrativo resultado={painel.resultado} nomeDaObra={painel.filtro.obra?.obra.nome} />
            </>
          )
          const alertas = <CentralDeAlertas obraId={painel.filtro.obra?.obra.id ?? null} />
          return celular ? (
            // O essencial primeiro; o restante só aparece quando a pessoa pede.
            <>
              {demonstrativo}
              <IndicadoresEssenciais painel={painel} />
              {alertas}
              <AcoesRapidas />
              {primeirosPassos}
              <Expansivel titulo="Mais indicadores" descricao="Contas, impostos, obras e despesas"><Indicadores painel={painel} /></Expansivel>
              <Expansivel titulo="Gráficos" descricao="Evolução, custos e lucratividade">{graficos}</Expansivel>
            </>
          ) : (
            <>
              {demonstrativo}
              <AcoesRapidas />
              <Indicadores painel={painel} />
              {alertas}
              {graficos}
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

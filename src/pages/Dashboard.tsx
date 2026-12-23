import { lazy, Suspense, useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoCarregando, EstadoVazio } from '@/components/ui/Estados'
import { useAmbiente } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarData, formatarMesLongo } from '@/lib/formatar'
import { moduloPorId } from '@/modules/catalogo'
import { CentralDeAlertas } from '@/modules/dashboard/CentralDeAlertas'
import { Demonstrativo } from '@/modules/dashboard/Demonstrativo'
import { Indicadores } from '@/modules/dashboard/Indicadores'
import { PrimeirosPassos } from '@/modules/dashboard/PrimeirosPassos'
import { type Painel, PERIODO_PADRAO, PERIODOS_ACUMULADOS } from '@/services/painel'

const Graficos = lazy(() => import('@/modules/dashboard/Graficos'))

type Parametro = 'periodo' | 'obra'

function Filtros({ painel, aoMudar, aoLimpar }: { painel: Painel; aoMudar: (parametro: Parametro, valor: string) => void; aoLimpar: () => void }) {
  const { filtro, opcoes } = painel
  const obraId = filtro.obra?.obra.id ?? ''
  return (
    <div role="group" aria-label="Filtros do dashboard" className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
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
    </div>
  )
}

export default function Dashboard() {
  const modulo = moduloPorId('dashboard')
  const servicos = useServicos()
  const ambiente = useAmbiente()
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
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={modulo.titulo}
        descricao={
          estado.status === 'sucesso'
            ? `De ${formatarData(estado.dados.periodo.inicio)} a ${formatarData(estado.dados.periodo.fim)}. ${ambiente.tipo === 'demo' ? 'Dados fictícios, com posição' : 'Posição'} em ${formatarData(estado.dados.referencia)}.`
            : modulo.descricao
        }
        acoes={estado.status === 'sucesso' && <Filtros painel={estado.dados} aoMudar={filtrar} aoLimpar={() => setParametros({}, { preventScrollReset: true })} />}
      />
      {ambiente.tipo === 'empresa' && <PrimeirosPassos vinculo={ambiente.vinculo} />}
      <Consulta estado={estado}>
        {(painel) => (
          <>
            <Demonstrativo resultado={painel.resultado} nomeDaObra={painel.filtro.obra?.obra.nome} />
            <Indicadores painel={painel} />
            <CentralDeAlertas obraId={painel.filtro.obra?.obra.id ?? null} />
            {painel.semRegistros ? (
              <Cartao><EstadoVazio titulo="Ainda não há o que mostrar em gráficos">Eles aparecem com as primeiras notas, custos e despesas da empresa.</EstadoVazio></Cartao>
            ) : (
              <Suspense fallback={<EstadoCarregando rotulo="Carregando gráficos" />}>
                <Graficos painel={painel} aoEscolherObra={(id) => filtrar('obra', id)} />
              </Suspense>
            )}
          </>
        )}
      </Consulta>
    </div>
  )
}

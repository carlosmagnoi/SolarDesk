import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useCallback } from 'react'
import { useParams } from 'react-router'
import { Abas } from '@/components/ui/Abas'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { EstadoVazio } from '@/components/ui/Estados'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { useSecao } from '@/hooks/useSecao'
import { formatarPotencia } from '@/lib/formatar'
import { Cronograma, Custos, Equipes, Materiais, PosObra, Resumo } from '@/modules/obras/SecoesDaObra'
import { STATUS_OBRA } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { DetalheDaObra } from '@/services/obras'

const SECOES = ['resumo', 'cronograma', 'custos', 'equipe', 'materiais', 'pos-obra'] as const
const PARTES: Record<(typeof SECOES)[number], { rotulo: string; Conteudo: (props: { detalhe: DetalheDaObra }) => ReactNode }> = {
  resumo: { rotulo: 'Resumo', Conteudo: Resumo },
  cronograma: { rotulo: 'Cronograma', Conteudo: Cronograma },
  custos: { rotulo: 'Orçamento e custos', Conteudo: Custos },
  equipe: { rotulo: 'Equipes e mão de obra', Conteudo: Equipes },
  materiais: { rotulo: 'Materiais', Conteudo: Materiais },
  'pos-obra': { rotulo: 'Pós-obra e garantias', Conteudo: PosObra },
}

export default function ObraDetalhe() {
  const { obraId = '' } = useParams()
  const servicos = useServicos()
  const secao = useSecao('aba', SECOES)
  const estado = useConsulta(useCallback(() => servicos.obras.obter(obraId), [servicos, obraId]))
  const { Conteudo } = PARTES[secao]
  return (
    <div className="space-y-3 md:space-y-6">
      <LinkInterno to="/obras" className="inline-flex min-h-11 md:min-h-10 items-center gap-2 text-texto-suave hover:text-texto">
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
          const { obra, cliente, custos } = detalhe
          return (
            <>
              <CabecalhoPagina
                titulo={obra.nome}
                descricao={`${obra.codigo} · ${cliente ? `${cliente.nome} · ` : ''}${obra.cidade}, ${obra.uf} · ${formatarPotencia(obra.potenciaWp)}`}
                acoes={
                  <span className="flex flex-wrap items-center gap-2">
                    <SeloStatus rotulo={STATUS_OBRA[obra.status]} />
                    {custos.acimaDoOrcamento && <Selo tom="critico">Acima do orçamento</Selo>}
                    <LinkInterno to={`/?obra=${obra.id}`} className="inline-flex min-h-11 items-center font-medium text-acao underline-offset-4 hover:underline md:min-h-0">Ver no dashboard</LinkInterno>
                  </span>
                }
              />
              <Abas
                rotulo="Partes da obra"
                abas={SECOES.map((id) => ({ rotulo: PARTES[id].rotulo, para: `/obras/${obra.id}${id === 'resumo' ? '' : `?aba=${id}`}`, ativa: id === secao }))}
              />
              <Conteudo detalhe={detalhe} />
            </>
          )
        }}
      </Consulta>
    </div>
  )
}

import { useCallback } from 'react'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { GrupoIndicadores, Indicador, type IndicadorProps } from '@/components/ui/Indicador'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import type { Servicos } from '@/services'
import { type ModuloId, moduloPorId } from './catalogo'
import { ProximasEtapas } from './ProximasEtapas'

interface PaginaConsultaProps<D extends { linhas: L[] }, L> {
  modulo: ModuloId
  /** Deve ser estável: declare fora do componente. */
  buscar: (servicos: Servicos) => Promise<D>
  indicadores: (dados: D) => IndicadorProps[]
  tituloTabela: string
  colunas: Coluna<L>[]
  chave: (linha: L) => string
  vazio?: string
}

/** Página somente leitura dos módulos que ainda não têm operação própria. */
export function PaginaConsulta<D extends { linhas: L[] }, L>({
  modulo: id, buscar, indicadores, tituloTabela, colunas, chave, vazio,
}: PaginaConsultaProps<D, L>) {
  const modulo = moduloPorId(id)
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => buscar(servicos), [buscar, servicos]))
  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo={modulo.titulo} descricao={modulo.descricao} />
      <Consulta estado={estado}>
        {(dados) => (
          <>
            <GrupoIndicadores>
              {indicadores(dados).map((indicador) => <Indicador key={indicador.rotulo} {...indicador} />)}
            </GrupoIndicadores>
            <Cartao titulo={tituloTabela} descricao="Somente leitura">
              <Tabela legenda={tituloTabela} colunas={colunas} linhas={dados.linhas} chave={chave} vazio={vazio} />
            </Cartao>
          </>
        )}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

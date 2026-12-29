import { useCallback } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarMoeda, formatarPercentual } from '@/lib/formatar'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { AbasDeObras } from '@/modules/obras/AbasDeObras'
import { ProximasEtapas } from '@/modules/ProximasEtapas'
import { STATUS_OBRA } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { ObraDetalhada } from '@/services/obras'

const colunas: Coluna<ObraDetalhada>[] = [
  {
    titulo: 'Obra',
    celula: ({ obra }) => (
      <>
        <LinkInterno to={`/obras/${obra.id}`} className="text-acao underline-offset-4 hover:underline">{obra.nome}</LinkInterno>
        <span className="block text-xs font-normal whitespace-nowrap text-texto-suave">{obra.codigo}</span>
      </>
    ),
  },
  {
    titulo: 'Situação',
    celula: ({ obra, custos }) => (
      <span className="flex flex-wrap gap-1">
        <SeloStatus rotulo={STATUS_OBRA[obra.status]} />
        {custos.acimaDoOrcamento && <Selo tom="critico">Acima do orçamento</Selo>}
      </span>
    ),
  },
  { titulo: 'Previsto', celula: ({ custos }) => formatarMoeda(custos.previsto), numerica: true },
  { titulo: 'Comprometido', celula: ({ custos }) => formatarMoeda(custos.comprometido), numerica: true },
  { titulo: 'Realizado', celula: ({ custos }) => formatarMoeda(custos.realizado), numerica: true },
  { titulo: 'Resultado', celula: ({ resultado }) => formatarMoeda(resultado.resultado), numerica: true },
  { titulo: 'Margem', celula: ({ resultado }) => formatarPercentual(resultado.margem), numerica: true },
]

export default function Obras() {
  const modulo = moduloPorId('obras')
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.obras.listar(), [servicos]))
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <AbasDeObras atual="obras" />
      <Consulta estado={estado}>
        {(obras) => (
          <Cartao titulo="Obras" descricao="Somente leitura. O resultado é o acumulado até a data de referência, antes de despesas operacionais.">
            <Tabela legenda="Obras" colunas={colunas} linhas={obras} chave={({ obra }) => obra.id} vazio="Nenhuma obra cadastrada" />
          </Cartao>
        )}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

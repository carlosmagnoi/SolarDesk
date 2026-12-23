import { useCallback } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { useAmbiente } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { AUSENTE, formatarMesCurto, formatarMoeda, formatarPercentual } from '@/lib/formatar'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { ProximasEtapas } from '@/modules/ProximasEtapas'
import type { Painel } from '@/services/painel'

/** O total do período tem os mesmos campos de um mês, sem a competência. */
type Linha = Pick<Painel, 'resultado' | 'recebimentos' | 'pagamentos' | 'impostosDevidos' | 'impostosPagos'> & { competencia?: string }

const mes: Coluna<Linha> = {
  titulo: 'Mês', celula: ({ competencia }) => <span className="whitespace-nowrap">{competencia && formatarMesCurto(competencia)}</span>,
}
const valor = (titulo: string, ler: (linha: Linha) => number | null): Coluna<Linha> => ({
  titulo, numerica: true,
  celula: (linha) => {
    const lido = ler(linha)
    return lido === null ? AUSENTE : <span className={lido < 0 ? 'text-critico' : undefined}>{formatarMoeda(lido)}</span>
  },
})

const colunasResultado: Coluna<Linha>[] = [
  mes,
  valor('Faturamento bruto', ({ resultado }) => resultado.faturamentoBruto),
  valor('Receita líquida', ({ resultado }) => resultado.receitaLiquida),
  valor('Custos diretos', ({ resultado }) => resultado.custosDiretos),
  valor('Pós-obra', ({ resultado }) => resultado.posObra),
  valor('Despesas operacionais', ({ resultado }) => resultado.despesasOperacionais),
  valor('Tributos s/ resultado', ({ resultado }) => resultado.tributosSobreResultado),
  valor('Resultado líquido', ({ resultado }) => resultado.resultadoLiquido),
  { titulo: 'Margem', celula: ({ resultado }) => formatarPercentual(resultado.margemLiquida), numerica: true },
]
const colunasCaixa: Coluna<Linha>[] = [
  mes,
  valor('Faturado', ({ resultado }) => resultado.faturamentoBruto),
  valor('Recebido', ({ recebimentos }) => recebimentos),
  valor('Pago', ({ pagamentos }) => pagamentos),
  valor('Impostos destacados', ({ resultado }) => resultado.tributosSobreReceita),
  valor('Impostos devidos', ({ impostosDevidos }) => impostosDevidos),
  valor('Impostos pagos', ({ impostosPagos }) => impostosPagos),
]
const chave = (linha: Linha) => linha.competencia ?? 'total'

export default function Relatorios() {
  const modulo = moduloPorId('relatorios')
  const servicos = useServicos()
  const demo = useAmbiente().tipo === 'demo'
  const estado = useConsulta(useCallback(() => servicos.painel.obter(), [servicos]))
  return (
    <div className="space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <Consulta estado={estado}>
        {(painel) => (
          <>
            <Cartao titulo="Resultado mês a mês" descricao="Pela data de emissão das notas e de ocorrência dos custos.">
              <Tabela legenda="Resultado mês a mês" colunas={colunasResultado} linhas={painel.serieMensal} total={painel} chave={chave} />
            </Cartao>
            <Cartao titulo="Caixa e impostos mês a mês" descricao="Faturar não é receber, e imposto devido não é imposto pago: cada coluna tem a sua data.">
              <Tabela legenda="Caixa e impostos mês a mês" colunas={colunasCaixa} linhas={painel.serieMensal} total={painel} chave={chave} />
            </Cartao>
            <Aviso titulo="Como ler estes números">
              Recebido e pago usam a data da baixa. Destacado usa a emissão da nota, devido usa a competência e pago usa a data
              do pagamento da guia. {demo ? 'Os valores são fictícios e não têm' : 'Os valores são gerenciais e não têm'} validade contábil ou fiscal.
            </Aviso>
          </>
        )}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

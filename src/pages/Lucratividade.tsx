import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import { useEndereco } from '@/hooks/ambiente'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarMoeda, formatarMoedaCompacta, formatarPercentual } from '@/lib/formatar'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { LucratividadePorObra } from '@/modules/dashboard/graficosDeCusto'
import { AbasFinanceiras } from '@/modules/financeiro/AbasFinanceiras'
import { AvisoSemLancamentos } from '@/modules/dashboard/AvisoSemLancamentos'
import { ProximasEtapas } from '@/modules/ProximasEtapas'
import type { LucratividadeDoCliente } from '@/services/lucratividade'

const colunas: Coluna<LucratividadeDoCliente>[] = [
  { titulo: 'Cliente', celula: ({ cliente }) => cliente.nome },
  { titulo: 'Obras', celula: ({ obras }) => obras, numerica: true },
  { titulo: 'Receita líquida', celula: ({ receitaLiquida }) => formatarMoeda(receitaLiquida), numerica: true },
  { titulo: 'Resultado', celula: ({ resultado }) => <span className={resultado < 0 ? 'text-critico' : undefined}>{formatarMoeda(resultado)}</span>, numerica: true },
  { titulo: 'Margem', celula: ({ margem }) => formatarPercentual(margem), numerica: true },
]

export default function Lucratividade() {
  const modulo = moduloPorId('lucratividade')
  const navegar = useNavigate()
  const endereco = useEndereco()
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.lucratividade.obter(), [servicos]))
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <AbasFinanceiras atual="lucratividade" />
      <AvisoSemLancamentos />
      <Consulta estado={estado}>
        {(dados) => (
          <>
            <GrupoIndicadores>
              <Indicador rotulo="Resultado das obras" valor={formatarMoedaCompacta(dados.total.resultado)} apoio="Antes de despesas operacionais" />
              <Indicador rotulo="Margem das obras" valor={formatarPercentual(dados.total.margem)} apoio="Sobre a receita líquida" />
              <Indicador rotulo="Obras com prejuízo" valor={String(dados.comPrejuizo)} apoio={`de ${dados.obras.length} já iniciadas`} tom={dados.comPrejuizo > 0 ? 'critico' : 'normal'} />
              <Indicador rotulo="Prejuízo acumulado" valor={formatarMoedaCompacta(dados.prejuizo)} apoio="Soma das obras com prejuízo" tom={dados.prejuizo < 0 ? 'critico' : 'normal'} />
            </GrupoIndicadores>
            <LucratividadePorObra
              obras={dados.obras} aoEscolher={(obraId) => void navegar(endereco(`/obras/${obraId}`))}
              descricao="Resultado acumulado, antes de despesas operacionais. Clique em uma barra para abrir a obra."
            />
            <Cartao titulo="Lucratividade por cliente" descricao="Soma das obras já iniciadas de cada cliente.">
              <Tabela legenda="Lucratividade por cliente" colunas={colunas} linhas={dados.clientes} chave={({ cliente }) => cliente.id} vazio="Nenhuma obra iniciada" />
            </Cartao>
          </>
        )}
      </Consulta>
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

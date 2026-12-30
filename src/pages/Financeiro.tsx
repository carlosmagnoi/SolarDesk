import { type ReactNode, useCallback } from 'react'
import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { GrupoIndicadores, Indicador } from '@/components/ui/Indicador'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { TituloFinanceiro } from '@/domain/types'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { useSecao } from '@/hooks/useSecao'
import { formatarData, formatarMoeda, formatarMoedaCompacta } from '@/lib/formatar'
import { CabecalhoModulo } from '@/modules/CabecalhoModulo'
import { moduloPorId } from '@/modules/catalogo'
import { AbasFinanceiras } from '@/modules/financeiro/AbasFinanceiras'
import { ProximasEtapas } from '@/modules/ProximasEtapas'
import { CaixaMensal, ResultadoMensal } from '@/modules/relatorios/TabelasMensais'
import { SITUACAO_TITULO } from '@/modules/rotulos'
import { SeloStatus } from '@/modules/SeloStatus'
import type { Servicos } from '@/services'
import type { Painel } from '@/services/painel'

type Linha = Awaited<ReturnType<Servicos['consultas']['financeiro']>>['linhas'][number]

const colunas: Coluna<Linha>[] = [
  { titulo: 'Título', celula: ({ titulo }) => titulo.descricao },
  { titulo: 'Vencimento', celula: ({ titulo }) => formatarData(titulo.vencimento) },
  { titulo: 'Situação', celula: ({ situacao }) => <SeloStatus rotulo={SITUACAO_TITULO[situacao]} /> },
  { titulo: 'Valor', celula: ({ titulo }) => formatarMoeda(titulo.valor), numerica: true },
  { titulo: 'Em aberto', celula: ({ saldo }) => formatarMoeda(saldo), numerica: true },
]

function Contas({ tipo }: { tipo: TituloFinanceiro['tipo'] }) {
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.consultas.financeiro(), [servicos]))
  const titulo = tipo === 'pagar' ? 'Contas a pagar' : 'Contas a receber'
  return (
    <Consulta estado={estado}>
      {({ linhas, [tipo]: posicao }) => {
        const doTipo = linhas.filter((linha) => linha.titulo.tipo === tipo)
        return (
          <>
            <GrupoIndicadores>
              <Indicador rotulo={tipo === 'pagar' ? 'Total a pagar' : 'Total a receber'} valor={formatarMoedaCompacta(posicao.total)} apoio={`${doTipo.length} ${doTipo.length === 1 ? 'título' : 'títulos'} em aberto`} />
              <Indicador rotulo="Em atraso" valor={formatarMoedaCompacta(posicao.vencido)} apoio="Vencido na data de referência" tom={posicao.vencido > 0 ? 'critico' : 'normal'} />
            </GrupoIndicadores>
            <Cartao titulo={titulo} descricao="Somente leitura">
              <Tabela legenda={titulo} colunas={colunas} linhas={doTipo} chave={(linha) => linha.titulo.id} vazio="Nenhum título em aberto" />
            </Cartao>
          </>
        )
      }}
    </Consulta>
  )
}

function DoPainel({ children }: { children: (painel: Painel) => ReactNode }) {
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.painel.obter(), [servicos]))
  return <Consulta estado={estado}>{children}</Consulta>
}

export default function Financeiro() {
  const modulo = moduloPorId('financeiro')
  const secao = useSecao('secao', ['pagar', 'receber', 'resultado', 'caixa'])
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} />
      <AbasFinanceiras atual={secao} />
      {(secao === 'pagar' || secao === 'receber') && <Contas key={secao} tipo={secao} />}
      {secao === 'resultado' && <DoPainel key={secao}>{(painel) => <ResultadoMensal painel={painel} />}</DoPainel>}
      {secao === 'caixa' && (
        <DoPainel key={secao}>
          {(painel) => (
            <>
              <CaixaMensal painel={painel} />
              <Aviso titulo="Só o que já aconteceu">Recebido e pago usam a data da baixa. O fluxo projetado está previsto para a etapa 11.</Aviso>
            </>
          )}
        </DoPainel>
      )}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

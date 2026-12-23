import {
  Banknote, CheckCircle2, ChevronRight, CircleAlert, FileSearch, Landmark, type LucideIcon, Package, ShieldAlert, TrendingDown,
  Wallet, Wrench,
} from 'lucide-react'
import { useCallback, useState } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { ANTECEDENCIA, type TipoAlerta } from '@/domain/calculations/alertas'
import { useServicos } from '@/hooks/servicos'
import { useConsulta } from '@/hooks/useConsulta'
import { classes } from '@/lib/classes'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/lib/formatar'
import type { AlertaDetalhado, GrupoDeAlertas } from '@/services/alertas'
import { COBERTURA_GARANTIA, STATUS_VALIDACAO, TIPO_ALERTA, TIPO_CHAMADO } from '../rotulos'

const APRESENTACAO: Record<TipoAlerta, { icone: LucideIcon; rota: string; criterio: string }> = {
  obra_acima_do_orcamento: { icone: Wallet, rota: '/obras', criterio: 'Realizado mais comprometido maior que o previsto.' },
  obra_com_prejuizo: { icone: TrendingDown, rota: '/lucratividade', criterio: 'Resultado acumulado negativo.' },
  conta_a_vencer: { icone: Banknote, rota: '/financeiro', criterio: `Títulos vencidos ou que vencem em até ${ANTECEDENCIA.contas} dias, sem tributos.` },
  imposto_pendente: { icone: Landmark, rota: '/tributario', criterio: 'Guias com saldo em aberto.' },
  estoque_baixo: { icone: Package, rota: '/estoque', criterio: 'Saldo menor que o estoque mínimo do material.' },
  nota_em_conferencia: { icone: FileSearch, rota: '/notas-fiscais', criterio: 'Notas de entrada que ainda não alimentam o sistema.' },
  garantia_a_vencer: { icone: ShieldAlert, rota: '/pos-obra', criterio: `Garantias que terminam em até ${ANTECEDENCIA.garantias} dias.` },
  manutencao_pendente: { icone: Wrench, rota: '/pos-obra', criterio: 'Chamados de pós-obra ainda não resolvidos.' },
}

function prazo(dias: number) {
  if (dias === 0) return 'vence hoje'
  const quantidade = Math.abs(dias) === 1 ? '1 dia' : `${Math.abs(dias)} dias`
  return dias < 0 ? `vencido há ${quantidade}` : `vence em ${quantidade}`
}

function detalhe(alerta: AlertaDetalhado): string {
  const data = formatarData(alerta.data)
  switch (alerta.tipo) {
    case 'obra_acima_do_orcamento':
    case 'obra_com_prejuizo':
      return alerta.obra?.codigo ?? ''
    case 'conta_a_vencer':
      return `${alerta.tituloFinanceiro === 'pagar' ? 'A pagar' : 'A receber'} · ${data}, ${prazo(alerta.dias ?? 0)}`
    case 'imposto_pendente':
      return `${data}, ${prazo(alerta.dias ?? 0)}`
    case 'estoque_baixo':
      return alerta.estoque
        ? `Saldo de ${formatarQuantidade(alerta.estoque.saldo)} ${alerta.estoque.unidade}, mínimo de ${formatarQuantidade(alerta.estoque.minimo)}`
        : ''
    case 'nota_em_conferencia':
      return `${alerta.validacao ? STATUS_VALIDACAO[alerta.validacao].texto : ''} · emitida em ${data}`
    case 'garantia_a_vencer':
      return `${alerta.garantia ? COBERTURA_GARANTIA[alerta.garantia] : ''} · até ${data}, ${prazo(alerta.dias ?? 0)}`
    case 'manutencao_pendente':
      return `${alerta.chamado ? TIPO_CHAMADO[alerta.chamado] : ''} · ${alerta.obra?.nome ?? ''} · aberto em ${data}`
  }
}

function Lista({ grupo }: { grupo: GrupoDeAlertas }) {
  const { rota, criterio } = APRESENTACAO[grupo.tipo]
  return (
    <section aria-label={TIPO_ALERTA[grupo.tipo]} className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">{TIPO_ALERTA[grupo.tipo]}</h3>
        <LinkInterno to={rota} className="inline-flex items-center gap-1 font-medium text-acao underline-offset-4 hover:underline">
          Abrir módulo<ChevronRight aria-hidden className="size-4" />
        </LinkInterno>
        <p className="w-full text-xs text-texto-suave">{criterio}</p>
      </div>
      {grupo.alertas.length === 0 ? (
        <p className="flex items-center gap-2 py-6 text-texto-suave">
          <CheckCircle2 aria-hidden className="size-4 text-positivo" /> Nada pendente na data de referência.
        </p>
      ) : (
        <ul
          tabIndex={0} aria-label={`Alertas: ${TIPO_ALERTA[grupo.tipo]}`}
          className="max-h-80 divide-y divide-borda overflow-y-auto"
        >
          {grupo.alertas.map((alerta) => (
            <li key={alerta.registroId} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {alerta.obra && alerta.titulo === alerta.obra.nome ? (
                    <LinkInterno to={`/obras/${alerta.obra.id}`} className="underline-offset-4 hover:underline">{alerta.titulo}</LinkInterno>
                  ) : (
                    alerta.titulo
                  )}
                </p>
                <p className="mt-0.5 text-xs text-texto-suave">{detalhe(alerta)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1 pr-1">
                {alerta.valor !== null && <span className="tabular-nums">{formatarMoeda(alerta.valor)}</span>}
                <Selo tom={alerta.gravidade === 'critico' ? 'critico' : 'alerta'}>{alerta.gravidade === 'critico' ? 'Crítico' : 'Atenção'}</Selo>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Conteudo({ grupos }: { grupos: GrupoDeAlertas[] }) {
  const [escolhido, setEscolhido] = useState<TipoAlerta | null>(null)
  const atual = grupos.find((grupo) => grupo.tipo === escolhido) ?? grupos.find((grupo) => grupo.alertas.length > 0) ?? grupos[0]
  const total = grupos.reduce((soma, grupo) => soma + grupo.alertas.length, 0)
  const criticos = grupos.reduce((soma, grupo) => soma + grupo.criticos, 0)
  return (
    <Cartao
      titulo="Central de alertas"
      descricao={total === 0 ? 'Nada pendente na data de referência.' : `${total} ${total === 1 ? 'ponto pede' : 'pontos pedem'} atenção na data de referência, ${criticos} ${criticos === 1 ? 'crítico' : 'críticos'}.`}
    >
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[20rem_1fr]">
        <ul aria-label="Tipos de alerta" className="-mx-2 space-y-0.5">
          {grupos.map((grupo) => {
            const { icone: Icone } = APRESENTACAO[grupo.tipo]
            const ativo = grupo.tipo === atual?.tipo
            const quantidade = grupo.alertas.length
            return (
              <li key={grupo.tipo}>
                <button
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setEscolhido(grupo.tipo)}
                  className={classes(
                    'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors',
                    ativo ? 'bg-superficie-2 font-medium ring-1 ring-borda ring-inset' : 'hover:bg-superficie-2',
                    quantidade === 0 && 'text-texto-suave',
                  )}
                >
                  <Icone aria-hidden className="size-4 shrink-0 text-texto-suave" />
                  <span className="min-w-0 flex-1 truncate">{TIPO_ALERTA[grupo.tipo]}</span>
                  <Selo tom={grupo.criticos > 0 ? 'critico' : quantidade > 0 ? 'alerta' : 'neutro'}>
                    {grupo.criticos > 0 && <CircleAlert aria-hidden className="size-3" />}
                    {quantidade}
                    {grupo.criticos > 0 && <span className="sr-only">, {grupo.criticos} críticos</span>}
                  </Selo>
                </button>
              </li>
            )
          })}
        </ul>
        {atual && <Lista key={atual.tipo} grupo={atual} />}
      </div>
    </Cartao>
  )
}

/** Posição na data de referência: não depende do período do painel (RN-16). */
export function CentralDeAlertas({ obraId }: { obraId: string | null }) {
  const servicos = useServicos()
  const estado = useConsulta(useCallback(() => servicos.alertas.listar(obraId), [servicos, obraId]))
  return <Consulta estado={estado}>{(grupos) => <Conteudo grupos={grupos} />}</Consulta>
}

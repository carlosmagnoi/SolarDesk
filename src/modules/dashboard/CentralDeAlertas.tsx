import {
  Banknote, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, FileSearch, Landmark, type LucideIcon, Package, ShieldAlert, TrendingDown,
  Wallet, Wrench,
} from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { ANTECEDENCIA, type TipoAlerta } from '@/domain/calculations/alertas'
import { useServicos } from '@/hooks/servicos'
import { useCelular } from '@/hooks/useCelular'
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

const ALERTAS_A_VISTA = 5

/** `compacta`: dentro de um item já intitulado, com os primeiros alertas e sem rolagem própria. */
function Lista({ grupo, compacta = false }: { grupo: GrupoDeAlertas; compacta?: boolean }) {
  const alertas = compacta ? grupo.alertas.slice(0, ALERTAS_A_VISTA) : grupo.alertas
  const restantes = grupo.alertas.length - alertas.length
  const { rota, criterio } = APRESENTACAO[grupo.tipo]
  return (
    <section aria-label={TIPO_ALERTA[grupo.tipo]} className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        {!compacta && <h3 className="font-semibold">{TIPO_ALERTA[grupo.tipo]}</h3>}
        <LinkInterno to={rota} className="inline-flex min-h-11 items-center gap-1 font-medium text-acao md:min-h-0 underline-offset-4 hover:underline">
          {restantes > 0 ? `Ver todos os ${grupo.alertas.length}` : 'Abrir módulo'}<ChevronRight aria-hidden className="size-4" />
        </LinkInterno>
        <p className="w-full text-xs text-texto-suave">{criterio}</p>
      </div>
      {grupo.alertas.length === 0 ? (
        <p className="flex items-center gap-2 py-6 text-texto-suave">
          <CheckCircle2 aria-hidden className="size-4 text-positivo" /> Nada pendente na data de referência.
        </p>
      ) : (
        <ul
          tabIndex={compacta ? undefined : 0} aria-label={`Alertas: ${TIPO_ALERTA[grupo.tipo]}`}
          className={classes('divide-y divide-borda', !compacta && 'max-h-80 overflow-y-auto')}
        >
          {alertas.map((alerta) => (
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

const resumo = (total: number, criticos: number) =>
  total === 0 ? 'Nada pendente na data de referência.' : `${total} ${total === 1 ? 'ponto pede' : 'pontos pedem'} atenção na data de referência, ${criticos} ${criticos === 1 ? 'crítico' : 'críticos'}.`

function Quantidade({ grupo }: { grupo: GrupoDeAlertas }) {
  const quantidade = grupo.alertas.length
  return (
    <Selo tom={grupo.criticos > 0 ? 'critico' : quantidade > 0 ? 'alerta' : 'neutro'}>
      {grupo.criticos > 0 && <CircleAlert aria-hidden className="size-3" />}
      {quantidade}
      {grupo.criticos > 0 && <span className="sr-only">, {grupo.criticos} críticos</span>}
    </Selo>
  )
}

const TIPOS_A_VISTA = 3

/** No celular: só os tipos com pendência, os críticos primeiro, e a lista de cada um ao tocar. */
function Compacta({ grupos }: { grupos: GrupoDeAlertas[] }) {
  const [aberto, setAberto] = useState<TipoAlerta | null>(null)
  const [todos, setTodos] = useState(false)
  const id = useId()
  const pendentes = grupos.filter((grupo) => grupo.alertas.length > 0).sort((a, b) => b.criticos - a.criticos)
  const visiveis = todos ? pendentes : pendentes.slice(0, TIPOS_A_VISTA)
  const total = pendentes.reduce((soma, grupo) => soma + grupo.alertas.length, 0)
  return (
    <Cartao titulo="Pendências e alertas" descricao={resumo(total, pendentes.reduce((soma, grupo) => soma + grupo.criticos, 0))}>
      <ul aria-label="Tipos de alerta" className="divide-y divide-borda">
        {visiveis.map((grupo) => {
          const { icone: Icone } = APRESENTACAO[grupo.tipo]
          const expandido = grupo.tipo === aberto
          return (
            <li key={grupo.tipo}>
              <button
                type="button" aria-expanded={expandido} aria-controls={`${id}-${grupo.tipo}`} onClick={() => setAberto(expandido ? null : grupo.tipo)}
                className="flex min-h-12 w-full items-center gap-3 text-left font-medium"
              >
                <Icone aria-hidden className="size-5 shrink-0 text-texto-suave" />
                <span className="min-w-0 flex-1">{TIPO_ALERTA[grupo.tipo]}</span>
                <Quantidade grupo={grupo} />
                <ChevronDown aria-hidden className={classes('size-4 shrink-0 text-texto-suave transition-transform duration-200', expandido && 'rotate-180')} />
              </button>
              <div id={`${id}-${grupo.tipo}`} hidden={!expandido} className="animate-surgir pt-1 pb-3">{expandido && <Lista grupo={grupo} compacta />}</div>
            </li>
          )
        })}
      </ul>
      {pendentes.length > TIPOS_A_VISTA && (
        <Botao variante="discreto" className="mt-2 w-full text-acao!" onClick={() => setTodos(!todos)}>
          {todos ? 'Mostrar menos' : `Ver todos os ${pendentes.length} tipos de alerta`}
        </Botao>
      )}
    </Cartao>
  )
}

function Completa({ grupos }: { grupos: GrupoDeAlertas[] }) {
  const [escolhido, setEscolhido] = useState<TipoAlerta | null>(null)
  const atual = grupos.find((grupo) => grupo.tipo === escolhido) ?? grupos.find((grupo) => grupo.alertas.length > 0) ?? grupos[0]
  const total = grupos.reduce((soma, grupo) => soma + grupo.alertas.length, 0)
  const criticos = grupos.reduce((soma, grupo) => soma + grupo.criticos, 0)
  return (
    <Cartao
      titulo="Central de alertas"
      descricao={resumo(total, criticos)}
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
                    'flex min-h-11 md:min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors',
                    ativo ? 'bg-superficie-2 font-medium ring-1 ring-borda ring-inset' : 'hover:bg-superficie-2',
                    quantidade === 0 && 'text-texto-suave',
                  )}
                >
                  <Icone aria-hidden className="size-4 shrink-0 text-texto-suave" />
                  <span className="min-w-0 flex-1 truncate">{TIPO_ALERTA[grupo.tipo]}</span>
                  <Quantidade grupo={grupo} />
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
  const Conteudo = useCelular() ? Compacta : Completa
  return <Consulta estado={estado}>{(grupos) => <Conteudo grupos={grupos} />}</Consulta>
}

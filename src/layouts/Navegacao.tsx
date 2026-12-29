import { ChevronDown } from 'lucide-react'
import { type ReactNode, useCallback, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import { useEndereco } from '@/hooks/ambiente'
import { useFechamento } from '@/hooks/useFechamento'
import { classes } from '@/lib/classes'
import { type Grupo, GRUPOS, ICONE_DO_GRUPO, type Modulo } from '@/modules/catalogo'
import { useModulosVisiveis } from '@/modules/useModulosVisiveis'

const ITEM = 'relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 whitespace-nowrap transition-colors'
const NEUTRO = 'text-white/80 hover:bg-white/6 hover:text-white'
const ATIVO =
  'bg-white/12 font-medium text-white before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-marca-destaque [&_svg]:text-marca-destaque'

function LinkDoModulo({ modulo: { rota, titulo, tituloNoMenu }, className, children, ...props }: {
  modulo: Modulo
  className?: string
  title?: string | undefined
  children?: ReactNode
  onClick?: () => void
}) {
  const endereco = useEndereco()
  return (
    <NavLink to={endereco(rota)} end={rota === '/'} className={({ isActive }) => classes(ITEM, isActive ? ATIVO : NEUTRO, className)} {...props}>
      {children ?? tituloNoMenu ?? titulo}
    </NavLink>
  )
}

interface DepartamentoProps {
  grupo: Grupo
  modulos: Modulo[]
  contemAtual: boolean
  aberto: boolean
  aoAlternar: () => void
}

function Expansivel({ grupo, modulos, contemAtual, aberto, aoAlternar }: DepartamentoProps) {
  const id = useId()
  const Icone = ICONE_DO_GRUPO[grupo]
  return (
    <>
      <button type="button" aria-expanded={aberto} aria-controls={id} onClick={aoAlternar} className={classes(ITEM, NEUTRO, contemAtual && 'font-medium text-white [&_svg:first-child]:text-marca-destaque')}>
        <Icone aria-hidden className="size-5 shrink-0" />
        <span className="flex-1 text-left">{grupo}</span>
        <ChevronDown aria-hidden className={classes('size-4 shrink-0 text-white/60 transition-transform duration-200', aberto && 'rotate-180')} />
      </button>
      <ul id={id} hidden={!aberto} className="mt-0.5 ml-[1.375rem] animate-surgir space-y-0.5 border-l border-white/15 pl-2">
        {modulos.map((modulo) => <li key={modulo.id}><LinkDoModulo modulo={modulo} className="min-h-10!" /></li>)}
      </ul>
    </>
  )
}

/** Com o menu recolhido, o departamento abre um painel ao lado do ícone. */
function Flutuante({ grupo, modulos, contemAtual }: Pick<DepartamentoProps, 'grupo' | 'modulos' | 'contemAtual'>) {
  const id = useId()
  const [topo, setTopo] = useState<number | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const fechar = useCallback(() => setTopo(null), [])
  const aberto = topo !== null
  useFechamento(aberto, raiz, botao, fechar)
  const Icone = ICONE_DO_GRUPO[grupo]
  return (
    <div ref={raiz}>
      <button
        ref={botao} type="button" title={grupo} aria-expanded={aberto} aria-controls={id}
        onClick={() => setTopo(aberto ? null : (botao.current?.getBoundingClientRect().top ?? 0))}
        className={classes(ITEM, contemAtual ? ATIVO : NEUTRO, aberto && !contemAtual && 'bg-white/6 text-white')}
      >
        <Icone aria-hidden className="size-5 shrink-0" /><span className="sr-only">{grupo}</span>
      </button>
      {/* Fixo, para não ser cortado pela rolagem do menu. */}
      <div id={id} hidden={!aberto} style={{ top: topo ?? 0 }} className="menu-lateral fixed left-[4.75rem] w-60 animate-surgir rounded-xl bg-marca-escura p-2 shadow-lg ring-1 ring-white/15">
        <p className="px-3 py-1.5 text-xs font-medium text-white/65">{grupo}</p>
        <ul className="space-y-0.5">
          {modulos.map((modulo) => <li key={modulo.id}><LinkDoModulo modulo={modulo} onClick={fechar} /></li>)}
        </ul>
      </div>
    </div>
  )
}

/** Menu do computador: um departamento aberto por vez, começando pelo da página atual. */
export function Navegacao({ recolhida, atual }: { recolhida: boolean; atual: Grupo | undefined }) {
  const visiveis = useModulosVisiveis()
  const [aberto, setAberto] = useState<Grupo | null>(atual ?? null)
  const [anterior, setAnterior] = useState(atual)
  if (anterior !== atual) {
    setAnterior(atual)
    if (atual) setAberto(atual)
  }
  return (
    <nav aria-label="Módulos" className="flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4">
      <ul className="space-y-1">
        {GRUPOS.map((grupo) => {
          const modulos = visiveis.filter((modulo) => modulo.grupo === grupo)
          const [unico] = modulos
          if (!unico) return null
          const Icone = ICONE_DO_GRUPO[grupo]
          const contemAtual = grupo === atual
          return (
            <li key={grupo}>
              {modulos.length === 1 ? (
                <LinkDoModulo modulo={unico} title={recolhida ? unico.titulo : undefined}>
                  <Icone aria-hidden className="size-5 shrink-0" /><span className={recolhida ? 'sr-only' : undefined}>{unico.titulo}</span>
                </LinkDoModulo>
              ) : recolhida ? (
                <Flutuante grupo={grupo} modulos={modulos} contemAtual={contemAtual} />
              ) : (
                <Expansivel grupo={grupo} modulos={modulos} contemAtual={contemAtual} aberto={aberto === grupo} aoAlternar={() => setAberto(aberto === grupo ? null : grupo)} />
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

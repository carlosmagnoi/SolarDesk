import { ChevronLeft, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Botao } from '@/components/ui/Botao'
import { EstadoCarregando } from '@/components/ui/Estados'
import { Marca } from '@/components/ui/Marca'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { Selo } from '@/components/ui/Selo'
import { useAmbiente } from '@/hooks/ambiente'
import { gravarPreferencia, lerPreferencia } from '@/hooks/armazenamento'
import { useTema } from '@/hooks/tema'
import { useCelular } from '@/hooks/useCelular'
import { useMidia } from '@/hooks/useMidia'
import { classes } from '@/lib/classes'
import { moduloDoCaminho, ROTA_MAIS } from '@/modules/catalogo'
import { BarraInferior } from './BarraInferior'
import { MenuConta } from './MenuConta'
import { Navegacao } from './Navegacao'

const CHAVE_MENU = 'solardesk:menu'

export function LayoutPrincipal() {
  const { pathname } = useLocation()
  const ambiente = useAmbiente()
  const { escuro, definir } = useTema()
  const celular = useCelular()
  const telaLarga = useMidia('(min-width: 80rem)')
  const [preferencia, setPreferencia] = useState(() => lerPreferencia(CHAVE_MENU))
  const conteudo = useRef<HTMLElement>(null)
  const caminhoAnterior = useRef(pathname)

  // Sem escolha do usuário, o menu acompanha a largura da tela.
  const recolhido = preferencia ? preferencia === 'recolhido' : !telaLarga

  // Leva o foco ao conteúdo ao trocar de página, para teclado e leitores de tela.
  useEffect(() => {
    if (caminhoAnterior.current === pathname) return
    caminhoAnterior.current = pathname
    conteudo.current?.focus({ preventScroll: true })
  }, [pathname])

  const alternarMenu = () => {
    const nova = recolhido ? 'expandido' : 'recolhido'
    setPreferencia(nova)
    gravarPreferencia(CHAVE_MENU, nova)
  }
  const caminho = pathname.slice(ambiente.prefixo.length).replace(/\/$/, '') || '/'
  const modulo = moduloDoCaminho(caminho)
  const area = caminho === ROTA_MAIS ? 'mais' : modulo?.area
  const titulo = modulo?.titulo ?? (area === 'mais' ? 'Mais' : 'SolarDesk')
  const IconeMenu = recolhido ? PanelLeftOpen : PanelLeftClose
  const IconeTema = escuro ? Sun : Moon

  return (
    <div className="flex min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <a href="#conteudo" className="fixed top-2 left-2 z-50 -translate-y-20 rounded-lg bg-acao px-4 py-2 font-medium text-sobre-acao focus:translate-y-0">
        Pular para o conteúdo
      </a>

      {!celular && (
        <aside
          className={classes(
            'menu-lateral sticky top-0 z-30 flex h-dvh shrink-0 flex-col bg-marca-escura transition-[width] duration-200',
            recolhido ? 'w-[4.25rem]' : 'w-68',
          )}
        >
          <div className="flex h-16 shrink-0 items-center overflow-hidden px-[1.375rem]"><Marca compacta={recolhido} /></div>
          <Navegacao recolhida={recolhido} atual={modulo?.grupo} />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-borda bg-superficie pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-2 px-4 md:h-16 md:px-6">
            {!celular ? (
              <>
                <Botao variante="discreto" aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'} className="-ml-3" onClick={alternarMenu}>
                  <IconeMenu aria-hidden className="size-5" />
                </Botao>
                <p className="min-w-0 truncate font-medium">
                  {modulo && modulo.grupo !== modulo.titulo && <span className="font-normal text-texto-suave max-lg:hidden">{modulo.grupo} / </span>}
                  {titulo}
                </p>
              </>
            ) : area === 'mais' && caminho === modulo?.rota ? (
              <LinkInterno to={ROTA_MAIS} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg pr-3 text-base font-medium text-acao">
                <ChevronLeft aria-hidden className="size-5" />Mais
              </LinkInterno>
            ) : (
              <Marca clara />
            )}
            <div className="ml-auto flex items-center gap-2">
              {ambiente.tipo === 'demo' && (
                <>
                  <Selo tom="alerta"><span className="sm:hidden">Demonstração</span><span className="hidden sm:inline">Demonstração com dados fictícios</span></Selo>
                  <Link to="/" className="inline-flex min-h-11 md:min-h-10 items-center rounded-lg px-2 font-medium text-acao underline-offset-4 hover:underline">Entrar</Link>
                </>
              )}
              {!celular && (
                <Botao variante="discreto" aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} className={classes(ambiente.tipo === 'demo' && '-mr-2')} onClick={() => definir(escuro ? 'claro' : 'escuro')}>
                  <IconeTema aria-hidden className="size-5" />
                </Botao>
              )}
              {ambiente.tipo === 'empresa' && <MenuConta ambiente={ambiente} />}
            </div>
          </div>
        </header>
        <main
          id="conteudo" ref={conteudo} tabIndex={-1}
          className={classes('mx-auto w-full max-w-[90rem] flex-1 p-4 outline-none md:p-6', celular && 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]')}
        >
          <Suspense fallback={<EstadoCarregando rotulo="Carregando página" />}><Outlet /></Suspense>
        </main>
      </div>
      {celular && <BarraInferior atual={area} caminho={caminho} />}
      <ScrollRestoration />
    </div>
  )
}

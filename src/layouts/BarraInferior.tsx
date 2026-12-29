import { Link } from 'react-router'
import { useEndereco } from '@/hooks/ambiente'
import { classes } from '@/lib/classes'
import { AREAS, type AreaId, ROTA_MAIS } from '@/modules/catalogo'
import { useModulosVisiveis } from '@/modules/useModulosVisiveis'

/** Navegação principal do celular. Some enquanto se digita, para não disputar espaço com o teclado virtual. */
export function BarraInferior({ atual, caminho }: { atual: AreaId | undefined; caminho: string }) {
  const endereco = useEndereco()
  const visiveis = useModulosVisiveis()
  return (
    <nav
      aria-label="Principal"
      className="barra-inferior fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-superficie pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <ul className="mx-auto flex h-16 max-w-lg">
        {AREAS.map(({ id, titulo, icone: Icone }) => {
          // Cada opção abre o primeiro módulo permitido da área; sem nenhum, a opção não aparece.
          const rota = id === 'mais' ? ROTA_MAIS : visiveis.find((modulo) => modulo.area === id)?.rota
          if (!rota) return null
          const ativa = id === atual
          return (
            <li key={id} className="min-w-0 flex-1">
              <Link
                to={endereco(rota)} aria-current={ativa ? (rota === caminho ? 'page' : 'true') : undefined}
                className={classes(
                  'group flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors duration-200 focus-visible:-outline-offset-2',
                  ativa ? 'font-semibold text-acao' : 'font-medium text-texto-suave',
                )}
              >
                <span className={classes('grid h-7 w-14 place-items-center rounded-full transition-colors duration-200', ativa ? 'bg-positivo-fundo' : 'group-active:bg-superficie-2')}>
                  <Icone aria-hidden className="size-[1.375rem]" />
                </span>
                {titulo}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

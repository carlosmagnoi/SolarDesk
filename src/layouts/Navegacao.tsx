import { NavLink } from 'react-router'
import { classes } from '@/lib/classes'
import { type Modulo, modulos } from '@/modules/catalogo'

const GRUPOS: Modulo['grupo'][] = ['Visão geral', 'Operação', 'Suprimentos', 'Gestão']

export function Navegacao({ recolhida = false }: { recolhida?: boolean }) {
  return (
    <nav aria-label="Módulos" className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
      {GRUPOS.map((grupo) => (
        <div key={grupo}>
          <p className={recolhida ? 'sr-only' : 'px-3 pb-1 text-xs whitespace-nowrap text-white/65'}>{grupo}</p>
          <ul className="space-y-0.5">
            {modulos.filter((modulo) => modulo.grupo === grupo).map(({ id, rota, titulo, icone: Icone }) => (
              <li key={id}>
                <NavLink
                  to={rota}
                  end={rota === '/'}
                  title={recolhida ? titulo : undefined}
                  className={({ isActive }) =>
                    classes(
                      'flex min-h-10 items-center whitespace-nowrap gap-3 rounded-lg px-3 transition-colors',
                      isActive ? 'bg-white/12 font-medium text-white [&_svg]:text-marca-destaque' : 'text-white/80 hover:bg-white/6 hover:text-white',
                    )
                  }
                >
                  <Icone aria-hidden className="size-[1.125rem] shrink-0" />
                  <span className={recolhida ? 'sr-only' : undefined}>{titulo}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

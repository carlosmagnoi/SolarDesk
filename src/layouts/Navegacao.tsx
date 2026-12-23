import { NavLink } from 'react-router'
import { useAmbiente, useEndereco } from '@/hooks/ambiente'
import { classes } from '@/lib/classes'
import { GRUPOS, modulos, modulosDoPerfil } from '@/modules/catalogo'

export function Navegacao({ recolhida = false }: { recolhida?: boolean }) {
  const ambiente = useAmbiente()
  const endereco = useEndereco()
  const visiveis = ambiente.tipo === 'demo' ? modulos : modulosDoPerfil(ambiente.vinculo.perfil)
  return (
    <nav aria-label="Módulos" className={classes('flex-1 overflow-y-auto px-3 pb-4', recolhida ? 'space-y-2' : 'space-y-4')}>
      {GRUPOS.filter((grupo) => visiveis.some((modulo) => modulo.grupo === grupo)).map((grupo) => (
        <div key={grupo} className={classes(recolhida && 'border-t border-white/12 pt-2 first:border-0 first:pt-0')}>
          <p className={recolhida ? 'sr-only' : 'px-3 pb-1 text-xs font-medium tracking-wide whitespace-nowrap text-white/65 uppercase'}>{grupo}</p>
          <ul className="space-y-0.5">
            {visiveis.filter((modulo) => modulo.grupo === grupo).map(({ id, rota, titulo, icone: Icone }) => (
              <li key={id}>
                <NavLink
                  to={endereco(rota)}
                  end={rota === '/'}
                  title={recolhida ? titulo : undefined}
                  className={({ isActive }) =>
                    classes(
                      'relative flex min-h-10 items-center gap-3 rounded-lg px-3 whitespace-nowrap transition-colors',
                      isActive
                        ? 'bg-white/12 font-medium text-white before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-marca-destaque [&_svg]:text-marca-destaque'
                        : 'text-white/80 hover:bg-white/6 hover:text-white',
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

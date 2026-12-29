import type { ReactNode } from 'react'
import type { EstadoConsulta } from '@/hooks/useConsulta'
import { classes } from '@/lib/classes'
import { EstadoCarregando, EstadoErro } from './Estados'

/** Trata carregamento e erro; a página só escreve o caso de sucesso. */
export function Consulta<T>({ estado, children }: { estado: EstadoConsulta<T>; children: (dados: T) => ReactNode }) {
  if (estado.status === 'carregando') return <EstadoCarregando />
  if (estado.status === 'erro') return <EstadoErro aoTentarNovamente={estado.tentarNovamente} />
  return (
    <div aria-busy={estado.atualizando} className={classes('animate-surgir space-y-4 md:space-y-6 transition-opacity', estado.atualizando && 'opacity-60')}>
      {children(estado.dados)}
    </div>
  )
}

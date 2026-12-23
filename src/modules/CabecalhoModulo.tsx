import type { ReactNode } from 'react'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { Selo } from '@/components/ui/Selo'
import type { Modulo } from './catalogo'

/** Título do módulo, com aviso quando a operação ainda não existe. */
export function CabecalhoModulo({ modulo, descricao, acoes }: { modulo: Modulo; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <CabecalhoPagina
      titulo={modulo.titulo}
      descricao={descricao ?? modulo.descricao}
      acoes={acoes ?? (modulo.previsto && <Selo tom="info">Em desenvolvimento: somente consulta</Selo>)}
    />
  )
}

import type { ReactNode } from 'react'
import type { RecursoCadastro } from '@/domain/calculations/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { CabecalhoModulo } from '../CabecalhoModulo'
import { type ModuloId, moduloPorId } from '../catalogo'
import { ProximasEtapas } from '../ProximasEtapas'
import { LinkNovo } from './ListaDeCadastro'

interface PaginaDeCadastroProps {
  modulo: ModuloId
  recurso: RecursoCadastro
  rota: string
  rotuloNovo: string
  descricao: string
  children: ReactNode
}

/** Página de um módulo cujo cadastro já funciona em uma empresa real. */
export function PaginaDeCadastro({ modulo: id, recurso, rota, rotuloNovo, descricao, children }: PaginaDeCadastroProps) {
  const pode = usePermissao()
  const modulo = moduloPorId(id)
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} descricao={descricao} acoes={pode('criar', recurso) ? <LinkNovo rota={rota}>{rotuloNovo}</LinkNovo> : <span />} />
      {children}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

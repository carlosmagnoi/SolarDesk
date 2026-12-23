import { type ComponentType, lazy } from 'react'
import type { RouteObject } from 'react-router'
import { LayoutPrincipal } from '@/layouts/LayoutPrincipal'
import { type ModuloId, modulos } from '@/modules/catalogo'
import { ErroDaAplicacao } from './ErroDaAplicacao'

/** O tipo obriga todo módulo do catálogo a ter página. */
const paginas: Record<ModuloId, ComponentType> = {
  dashboard: lazy(() => import('@/pages/Dashboard')),
  clientes: lazy(() => import('@/pages/Clientes')),
  comercial: lazy(() => import('@/pages/Comercial')),
  obras: lazy(() => import('@/pages/Obras')),
  'notas-fiscais': lazy(() => import('@/pages/NotasFiscais')),
  estoque: lazy(() => import('@/pages/Estoque')),
  compras: lazy(() => import('@/pages/Compras')),
  'mao-de-obra': lazy(() => import('@/pages/MaoDeObra')),
  financeiro: lazy(() => import('@/pages/Financeiro')),
  tributario: lazy(() => import('@/pages/Tributario')),
  lucratividade: lazy(() => import('@/pages/Lucratividade')),
  'pos-obra': lazy(() => import('@/pages/PosObra')),
  relatorios: lazy(() => import('@/pages/Relatorios')),
  configuracoes: lazy(() => import('@/pages/Configuracoes')),
}
const ObraDetalhe = lazy(() => import('@/pages/ObraDetalhe'))
const NaoEncontrada = lazy(() => import('@/pages/NaoEncontrada'))

export const rotas: RouteObject[] = [
  {
    element: <LayoutPrincipal />,
    errorElement: <ErroDaAplicacao />,
    children: [
      ...modulos.map(({ id, rota }) => {
        const Pagina = paginas[id]
        return { path: rota, element: <Pagina /> }
      }),
      { path: '/obras/:obraId', element: <ObraDetalhe /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]

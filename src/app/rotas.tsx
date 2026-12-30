import { type ComponentType, lazy, Suspense } from 'react'
import { Outlet, type RouteObject } from 'react-router'
import { EstadoCarregando } from '@/components/ui/Estados'
import { LayoutAcesso } from '@/layouts/LayoutAcesso'
import { LayoutConta } from '@/layouts/LayoutConta'
import { type ModuloId, modulos, ROTA_MAIS } from '@/modules/catalogo'
import { AmbienteDemo, AmbienteEmpresa, Entrada } from './ambientes'
import { ErroDaAplicacao } from './ErroDaAplicacao'
import { ExigirSessao, SomenteVisitante } from './guardas/ExigirSessao'
import { RotaModulo } from './guardas/RotaModulo'
import { ProvedorSessao } from './ProvedorSessao'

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
const FormularioDeObra = lazy(() => import('@/pages/FormularioDeObra'))
const Mais = lazy(() => import('@/pages/Mais'))
const NaoEncontrada = lazy(() => import('@/pages/NaoEncontrada'))
const Entrar = lazy(() => import('@/pages/acesso/Entrar'))
const Cadastro = lazy(() => import('@/pages/acesso/Cadastro'))
const RecuperarSenha = lazy(() => import('@/pages/acesso/RecuperarSenha'))
const ConfirmarEmail = lazy(() => import('@/pages/acesso/ConfirmarEmail'))
const NovaSenha = lazy(() => import('@/pages/acesso/NovaSenha'))
const Empresas = lazy(() => import('@/pages/empresas/Empresas'))
const NovaEmpresa = lazy(() => import('@/pages/empresas/NovaEmpresa'))

/** Fichas dos cadastros: criação em `<rota>/novo` e registro em `<rota>/<id>`. */
const fichas: { modulo: ModuloId; rota: string; Pagina: ComponentType }[] = [
  { modulo: 'clientes', rota: 'clientes', Pagina: lazy(() => import('@/pages/cadastros/Cliente')) },
  { modulo: 'compras', rota: 'compras/fornecedores', Pagina: lazy(() => import('@/pages/cadastros/Fornecedor')) },
  { modulo: 'mao-de-obra', rota: 'mao-de-obra/pessoas', Pagina: lazy(() => import('@/pages/cadastros/Pessoa')) },
  { modulo: 'estoque', rota: 'estoque/materiais', Pagina: lazy(() => import('@/pages/cadastros/Material')) },
  { modulo: 'configuracoes', rota: 'configuracoes/categorias', Pagina: lazy(() => import('@/pages/cadastros/Categoria')) },
]
const ImportarNota = lazy(() => import('@/pages/ImportarNota'))
const NotaImportada = lazy(() => import('@/pages/NotaImportada'))
const FormularioDePedido = lazy(() => import('@/pages/FormularioDePedido'))
const PedidoDeCompra = lazy(() => import('@/pages/PedidoDeCompra'))
const Categorias = lazy(() => import('@/pages/cadastros/Categorias'))

function Raiz() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-6"><EstadoCarregando rotulo="Carregando página" /></div>}>
      <Outlet />
    </Suspense>
  )
}

/** As mesmas páginas servem à demonstração e às empresas; o que muda é o ambiente em volta. */
const rotasDosModulos = (extras: RouteObject[] = []): RouteObject[] => [
  ...modulos.map(({ id, rota }): RouteObject => {
    const Pagina = paginas[id]
    const element = <RotaModulo modulo={id}><Pagina /></RotaModulo>
    return rota === '/' ? { index: true, element } : { path: rota.slice(1), element }
  }),
  { path: 'obras/:obraId', element: <RotaModulo modulo="obras"><ObraDetalhe /></RotaModulo> },
  { path: ROTA_MAIS.slice(1), element: <Mais /> },
  ...extras,
  { path: '*', element: <NaoEncontrada /> },
]
/** Só em uma empresa real: a demonstração não grava nada. */
const rotasDosCadastros: RouteObject[] = [
  { path: 'configuracoes/categorias', element: <RotaModulo modulo="configuracoes"><Categorias /></RotaModulo> },
  { path: 'notas-fiscais/importar', element: <RotaModulo modulo="notas-fiscais"><ImportarNota /></RotaModulo> },
  { path: 'notas-fiscais/:notaId', element: <RotaModulo modulo="notas-fiscais"><NotaImportada /></RotaModulo> },
  ...['obras/novo', 'obras/:obraId/editar'].map((path): RouteObject => (
    { path, element: <RotaModulo modulo="obras"><FormularioDeObra key={path} /></RotaModulo> }
  )),
  ...['compras/pedidos/novo', 'compras/pedidos/:pedidoId/editar'].map((path): RouteObject => (
    { path, element: <RotaModulo modulo="compras"><FormularioDePedido key={path} /></RotaModulo> }
  )),
  { path: 'compras/pedidos/:pedidoId', element: <RotaModulo modulo="compras"><PedidoDeCompra /></RotaModulo> },
  ...fichas.flatMap(({ modulo, rota, Pagina }) => [`${rota}/novo`, `${rota}/:registroId`].map((path): RouteObject => (
    { path, element: <RotaModulo modulo={modulo}><Pagina key={path} /></RotaModulo> }
  ))),
]

export const rotas: RouteObject[] = [
  {
    element: <Raiz />,
    errorElement: <ErroDaAplicacao />,
    children: [
      { path: '/demo', element: <AmbienteDemo />, children: rotasDosModulos() },
      {
        element: <ProvedorSessao />,
        children: [
          {
            element: <LayoutAcesso />,
            children: [
              {
                element: <SomenteVisitante />,
                children: [
                  { path: '/entrar', element: <Entrar /> },
                  { path: '/cadastro', element: <Cadastro /> },
                  { path: '/recuperar-senha', element: <RecuperarSenha /> },
                ],
              },
              // Abertas pelos links dos e-mails, com ou sem sessão.
              { path: '/auth/confirmar', element: <ConfirmarEmail /> },
              { path: '/auth/nova-senha', element: <NovaSenha /> },
            ],
          },
          {
            element: <ExigirSessao />,
            children: [
              { path: '/', element: <Entrada /> },
              {
                element: <LayoutConta />,
                children: [
                  { path: '/empresas', element: <Empresas /> },
                  { path: '/empresas/nova', element: <NovaEmpresa /> },
                ],
              },
              { path: '/empresa/:empresaId', element: <AmbienteEmpresa />, children: rotasDosModulos(rotasDosCadastros) },
            ],
          },
        ],
      },
      { path: '*', element: <main className="mx-auto max-w-3xl p-6"><NaoEncontrada /></main> },
    ],
  },
]

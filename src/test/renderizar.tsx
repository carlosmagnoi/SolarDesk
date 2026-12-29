import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { criarAplicacao, type Fontes } from '@/app/aplicacao'
import { rotas } from '@/app/rotas'
import { TemaProvider } from '@/app/TemaProvider'
import { AplicacaoContext } from '@/hooks/aplicacao'
import type { FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { acessoFalso, administracaoFalsa, autenticacaoFalsa } from './acesso'
import { fonteApiFalsa } from './fonteApi'
import { notasFalsas } from './notas'
import { fonteRemotaFalsa } from './fonteRemota'

/** Abre qualquer endereço da aplicação, sem rede. Sem fontes informadas, a pessoa é visitante. */
export function renderizar(caminho: string, fontes: Partial<Fontes> = {}) {
  const aplicacao = criarAplicacao({
    demo: criarRepositoriosDemo(),
    fonteRemota: fonteRemotaFalsa(),
    fonteApi: fonteApiFalsa(),
    autenticacao: autenticacaoFalsa().autenticacao,
    acesso: acessoFalso(),
    administracao: administracaoFalsa(),
    leitorDeNotas: notasFalsas().leitor,
    ...fontes,
  })
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  const tela = render(
    <TemaProvider>
      <AplicacaoContext value={aplicacao}>
        <RouterProvider router={router} />
      </AplicacaoContext>
    </TemaProvider>,
  )
  return { ...tela, router }
}

/** Abre um módulo da demonstração. */
export const renderizarApp = (caminho = '/', alterar: Partial<Repositorios> = {}, fonteRemota: FonteRemota = fonteRemotaFalsa()) =>
  renderizar(`/demo${caminho === '/' ? '' : caminho.replace(/^\/\?/, '?')}`, { demo: { ...criarRepositoriosDemo(), ...alterar }, fonteRemota })

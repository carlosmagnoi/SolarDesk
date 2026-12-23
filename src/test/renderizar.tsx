import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { rotas } from '@/app/rotas'
import { TemaProvider } from '@/app/TemaProvider'
import { ServicosContext } from '@/hooks/servicos'
import type { FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { criarServicos } from '@/services'
import { fonteRemotaFalsa } from './fonteRemota'

export function renderizarApp(caminho = '/', alterar: Partial<Repositorios> = {}, fonteRemota: FonteRemota = fonteRemotaFalsa()) {
  const servicos = criarServicos({ ...criarRepositoriosDemo(), ...alterar }, fonteRemota)
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  return render(
    <TemaProvider>
      <ServicosContext value={servicos}>
        <RouterProvider router={router} />
      </ServicosContext>
    </TemaProvider>,
  )
}

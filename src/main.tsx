import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { criarRepositorios } from '@/app/repositorios'
import { rotas } from '@/app/rotas'
import { TemaProvider } from '@/app/TemaProvider'
import { ServicosContext } from '@/hooks/servicos'
import { criarServicos } from '@/services'
import '@/styles/index.css'

const router = createBrowserRouter(rotas, { basename: import.meta.env.BASE_URL })
const servicos = criarServicos(criarRepositorios())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TemaProvider>
      <ServicosContext value={servicos}>
        <RouterProvider router={router} />
      </ServicosContext>
    </TemaProvider>
  </StrictMode>,
)

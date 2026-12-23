import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { criarAplicacao } from '@/app/aplicacao'
import { criarFontes } from '@/app/repositorios'
import { rotas } from '@/app/rotas'
import { TemaProvider } from '@/app/TemaProvider'
import { AplicacaoContext } from '@/hooks/aplicacao'
import '@/styles/index.css'

const router = createBrowserRouter(rotas, { basename: import.meta.env.BASE_URL })
const aplicacao = criarAplicacao(criarFontes())

// A aplicação carregou: libera uma nova tentativa automática em uma publicação futura (ver index.html).
try {
  sessionStorage.removeItem('solardesk:recarregou')
} catch {
  // Sem armazenamento não há recarga automática.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TemaProvider>
      <AplicacaoContext value={aplicacao}>
        <RouterProvider router={router} />
      </AplicacaoContext>
    </TemaProvider>
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { criarFonteRemota, criarRepositorios } from '@/app/repositorios'
import { rotas } from '@/app/rotas'
import { TemaProvider } from '@/app/TemaProvider'
import { ServicosContext } from '@/hooks/servicos'
import { criarServicos } from '@/services'
import '@/styles/index.css'

const router = createBrowserRouter(rotas, { basename: import.meta.env.BASE_URL })
const servicos = criarServicos(criarRepositorios(), criarFonteRemota())

// A aplicação carregou: libera uma nova tentativa automática em uma publicação futura (ver index.html).
try {
  sessionStorage.removeItem('solardesk:recarregou')
} catch {
  // Sem armazenamento não há recarga automática.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TemaProvider>
      <ServicosContext value={servicos}>
        <RouterProvider router={router} />
      </ServicosContext>
    </TemaProvider>
  </StrictMode>,
)

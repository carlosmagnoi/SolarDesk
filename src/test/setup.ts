import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Recursos do navegador que o jsdom não oferece.
vi.stubGlobal('matchMedia', (consulta: string) => ({
  matches: consulta.includes('min-width'),
  media: consulta,
  addEventListener: () => {},
  removeEventListener: () => {},
}))
vi.stubGlobal('scrollTo', () => {})
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

afterEach(() => {
  cleanup()
  // Os testes de banco rodam sem navegador.
  if (typeof localStorage !== 'undefined') localStorage.clear()
})

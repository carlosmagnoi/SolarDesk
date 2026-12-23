import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** O GitHub Pages serve 404.html em rotas desconhecidas; a cópia entrega a aplicação. */
function paginaDeRotas(): Plugin {
  return {
    name: 'solardesk-404',
    apply: 'build',
    writeBundle({ dir }) {
      if (dir) copyFileSync(`${dir}/index.html`, `${dir}/404.html`)
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), paginaDeRotas()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
})

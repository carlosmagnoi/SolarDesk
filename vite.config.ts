import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { ehChavePrivilegiada } from './src/repositories/supabase/configuracao.ts'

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

/** Variáveis VITE_* vão para o JavaScript público: uma chave privilegiada interrompe antes de ser embutida. */
function recusarChavePrivilegiada(): Plugin {
  return {
    name: 'solardesk-chave-publica',
    config(_, { mode }) {
      for (const [nome, valor] of Object.entries(loadEnv(mode, process.cwd(), 'VITE_'))) {
        if (ehChavePrivilegiada(valor)) {
          throw new Error(`${nome} contém uma chave privilegiada do Supabase. Use a chave publicável e revogue a chave exposta.`)
        }
      }
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [recusarChavePrivilegiada(), react(), tailwindcss(), paginaDeRotas()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
})

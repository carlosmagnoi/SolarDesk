import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/** `npm run diagnostico`: fala com o Supabase de verdade. Fica fora de `npm test`, que não usa a rede. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.diagnostico.ts'], testTimeout: 30_000, reporters: ['verbose'] },
})

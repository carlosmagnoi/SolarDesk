import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const proibir = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns: [bibliotecaSupabase, ...patterns] }],
})
const bibliotecaSupabase = {
  group: ['@supabase/*'],
  message: 'O Supabase só é acessado por repositories/supabase.',
}
const dadosDemo = {
  group: ['@/data/*', '**/data/demo*'],
  message: 'Dados demonstrativos só podem ser lidos por repositories/demo.',
}

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: { globals: globals.browser },
    rules: { 'no-console': 'error' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/repositories/demo/**', 'src/data/**', 'src/test/**', '**/*.test.{ts,tsx}'],
    rules: proibir(dadosDemo),
  },
  {
    // Toda chamada de rede passa por um repositório: o da API em Python ou o do Supabase.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/repositories/**', 'src/**/*.diagnostico.ts'],
    rules: { 'no-restricted-globals': ['error', { name: 'fetch', message: 'Use um repositório em repositories/api ou repositories/supabase.' }] },
  },
  {
    files: ['src/repositories/supabase/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [dadosDemo] }] },
  },
  {
    files: ['src/domain/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: proibir({
      group: ['react', 'react-*', '@/app/*', '@/pages/*', '@/modules/*', '@/components/*', '@/services/*', '@/repositories/*', '@/data/*', '@/hooks/*', '@/layouts/*'],
      message: 'O domínio não depende de outras camadas.',
    }),
  },
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: proibir({
      group: ['@/domain/*', '@/services/*', '@/repositories/*', '@/data/*', '@/modules/*', '@/pages/*'],
      message: 'Componentes visuais não conhecem o negócio.',
    }),
  },
  {
    files: ['src/pages/**/*.tsx', 'src/modules/**/*.{ts,tsx}'],
    rules: proibir(dadosDemo, {
      group: ['@/repositories/*'],
      message: 'Páginas e módulos acessam dados por um serviço.',
    }),
  },
  {
    // Exporta a configuração de rotas, e não um componente.
    files: ['src/app/rotas.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
])

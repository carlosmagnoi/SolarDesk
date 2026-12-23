import type { Repositorios } from '@/repositories/contratos'
import { criarRepositoriosDemo } from '@/repositories/demo'

/** Ponto único de troca da fonte de dados (ver docs/ARQUITETURA.md). */
export const criarRepositorios = (): Repositorios => criarRepositoriosDemo()

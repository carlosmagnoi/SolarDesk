import { useMidia } from './useMidia'

/** Abaixo de 768 px: barra inferior, cartões no lugar de tabelas e filtros recolhidos. */
export const useCelular = () => !useMidia('(min-width: 48rem)')

import { useAmbiente } from '@/hooks/ambiente'
import { modulos, modulosDoPerfil } from './catalogo'

/** Módulos que a pessoa pode abrir no ambiente atual (RN-19). */
export function useModulosVisiveis() {
  const ambiente = useAmbiente()
  return ambiente.tipo === 'demo' ? modulos : modulosDoPerfil(ambiente.vinculo.perfil)
}

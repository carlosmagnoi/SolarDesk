import { useCallback, useSyncExternalStore } from 'react'

export function useMidia(consulta: string): boolean {
  const assinar = useCallback(
    (avisar: () => void) => {
      const midia = window.matchMedia(consulta)
      midia.addEventListener('change', avisar)
      return () => midia.removeEventListener('change', avisar)
    },
    [consulta],
  )
  return useSyncExternalStore(assinar, () => window.matchMedia(consulta).matches)
}

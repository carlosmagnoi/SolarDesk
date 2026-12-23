import { useCallback, useMemo, useState } from 'react'
import { type EstadoConsulta, useConsulta } from './useConsulta'

/** Consulta que pode ser refeita depois de uma gravação, sem tirar da tela o que já foi lido. `consultar` precisa ser estável. */
export function useRecarregavel<T>(consultar: () => Promise<T>): [EstadoConsulta<T>, () => void] {
  const [versao, setVersao] = useState(0)
  const estado = useConsulta(useMemo(() => {
    void versao
    return () => consultar()
  }, [consultar, versao]))
  return [estado, useCallback(() => setVersao((atual) => atual + 1), [])]
}

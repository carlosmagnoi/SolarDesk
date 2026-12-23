import { useCallback, useEffect, useState } from 'react'

export type EstadoConsulta<T> =
  | { status: 'carregando' }
  | { status: 'erro'; tentarNovamente: () => void }
  | { status: 'sucesso'; dados: T; atualizando: boolean }

type Resultado<T> = { ok: true; dados: T } | { ok: false }

/**
 * Executa uma leitura assíncrona. `consultar` precisa ser estável (useCallback).
 * Enquanto uma nova leitura não termina, mantém os dados anteriores na tela.
 */
export function useConsulta<T>(consultar: () => Promise<T>): EstadoConsulta<T> {
  const [tentativa, setTentativa] = useState(0)
  const [atual, setAtual] = useState<{ consultar: typeof consultar; tentativa: number; resultado: Resultado<T> } | null>(null)
  const tentarNovamente = useCallback(() => setTentativa((valor) => valor + 1), [])

  useEffect(() => {
    let ativa = true
    const concluir = (resultado: Resultado<T>) => {
      if (ativa) setAtual({ consultar, tentativa, resultado })
    }
    consultar().then(
      (dados) => concluir({ ok: true, dados }),
      () => concluir({ ok: false }),
    )
    return () => {
      ativa = false
    }
  }, [consultar, tentativa])

  const emDia = atual?.consultar === consultar && atual.tentativa === tentativa
  if (atual?.resultado.ok) return { status: 'sucesso', dados: atual.resultado.dados, atualizando: !emDia }
  if (atual && emDia) return { status: 'erro', tentarNovamente }
  return { status: 'carregando' }
}

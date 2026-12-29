import { useSearchParams } from 'react-router'

/** Parte da página escolhida no endereço. Valor ausente ou desconhecido equivale ao primeiro. */
export function useSecao<T extends string>(parametro: string, secoes: readonly [T, ...T[]]): T {
  const [parametros] = useSearchParams()
  const valor = parametros.get(parametro)
  return secoes.find((secao) => secao === valor) ?? secoes[0]
}

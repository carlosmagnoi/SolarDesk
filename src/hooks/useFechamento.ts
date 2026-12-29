import { type RefObject, useEffect } from 'react'

/** Fecha um painel flutuante com clique fora, Esc ou quando o Tab sai dele. Esc devolve o foco ao botão. */
export function useFechamento(aberto: boolean, raiz: RefObject<HTMLElement | null>, botao: RefObject<HTMLElement | null>, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return
    const fora = (evento: Event) => {
      if (!raiz.current?.contains(evento.target as Node)) fechar()
    }
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      fechar()
      botao.current?.focus()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('focusin', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('focusin', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto, raiz, botao, fechar])
}

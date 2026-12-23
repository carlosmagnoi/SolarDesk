import { useRef, useState } from 'react'
import { type Falha, motivoDaFalha } from '@/services/falhas'

/** Executa uma gravação por vez e guarda o motivo da falha. Devolve se deu certo. */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState<Falha | null>(null)
  const ocupado = useRef(false)

  const enviar = async (acao: () => Promise<void>): Promise<boolean> => {
    // Um segundo clique antes de a tela atualizar não repete o envio.
    if (ocupado.current) return false
    ocupado.current = true
    setEnviando(true)
    setFalha(null)
    try {
      await acao()
      return true
    } catch (erro) {
      setFalha(motivoDaFalha(erro))
      return false
    } finally {
      ocupado.current = false
      setEnviando(false)
    }
  }
  return { enviando, falha, enviar }
}

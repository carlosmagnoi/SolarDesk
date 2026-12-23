import { LogOut } from 'lucide-react'
import { Botao } from '@/components/ui/Botao'
import { useSessao } from '@/hooks/sessao'
import { useEnvio } from '@/hooks/useEnvio'
import { MENSAGENS } from './mensagens'

export function BotaoSair({ className }: { className?: string }) {
  const { sair } = useSessao()
  const { enviando, falha, enviar } = useEnvio()
  return (
    <>
      <Botao variante="discreto" aria-disabled={enviando} className={className} onClick={() => void enviar(sair)}>
        <LogOut aria-hidden className="size-4" /> {enviando ? 'Saindo…' : 'Sair'}
      </Botao>
      {falha && <span role="alert" className="text-xs">Você continua conectado. {MENSAGENS[falha]}</span>}
    </>
  )
}

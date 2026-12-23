import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Marca } from '@/components/ui/Marca'
import { Navegacao } from './Navegacao'

/** Menu do celular. O <dialog> nativo prende o foco e fecha com Esc. */
export function MenuGaveta({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (aberto && !dialogo.open) dialogo.showModal()
    if (!aberto && dialogo.open) dialogo.close()
  }, [aberto])

  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onClose={aoFechar}
      onClick={(evento) => {
        const alvo = evento.target as Element
        if (alvo === ref.current || alvo.closest('a')) aoFechar()
      }}
      className="menu-lateral m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-marca-escura p-0 backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-6">
          <Marca />
          <button type="button" aria-label="Fechar menu" onClick={aoFechar} className="grid size-10 place-items-center rounded-lg text-white/80 hover:bg-white/10">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <Navegacao />
      </div>
    </dialog>
  )
}

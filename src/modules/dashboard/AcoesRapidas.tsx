import { HardHat, type LucideIcon, ReceiptText, ScanLine, ShoppingCart, UserPlus } from 'lucide-react'
import { LinkInterno } from '@/components/ui/LinkInterno'
import type { RecursoCadastro } from '@/domain/calculations/cadastros'
import { usePermissao } from '@/hooks/permissao'

interface Acao {
  titulo: string
  icone: LucideIcon
  /** Nulo enquanto a operação não existe: a ação não aparece. Ao criá-la, basta informar rota e recurso. */
  destino: { rota: string; recurso: RecursoCadastro } | null
}

const ACOES: Acao[] = [
  { titulo: 'Nova obra', icone: HardHat, destino: { rota: '/obras/novo', recurso: 'obras' } },
  { titulo: 'Importar nota fiscal', icone: ScanLine, destino: { rota: '/notas-fiscais/importar', recurso: 'notas_fiscais' } },
  { titulo: 'Novo pedido', icone: ShoppingCart, destino: { rota: '/compras/pedidos/novo', recurso: 'pedidos_compra' } },
  { titulo: 'Lançar custo', icone: ReceiptText, destino: null },
  { titulo: 'Novo cliente', icone: UserPlus, destino: { rota: '/clientes/novo', recurso: 'clientes' } },
]

/** Só o que já funciona e o perfil pode fazer. Na demonstração nada é gravado, então nada aparece. */
export function AcoesRapidas() {
  const pode = usePermissao()
  const disponiveis = ACOES.flatMap(({ destino, ...acao }) => (destino && pode('criar', destino.recurso) ? [{ ...acao, rota: destino.rota }] : []))
  if (disponiveis.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold">Ações rápidas</h2>
      <ul className="grid grid-cols-2 gap-3 md:flex">
        {disponiveis.map(({ titulo, icone: Icone, rota }) => (
          <li key={rota} className="last:odd:col-span-2">
            <LinkInterno to={rota} className="flex min-h-12 items-center gap-3 rounded-xl border border-borda bg-superficie px-4 font-medium transition-colors hover:bg-superficie-2">
              <Icone aria-hidden className="size-5 shrink-0 text-acao" />{titulo}
            </LinkInterno>
          </li>
        ))}
      </ul>
    </section>
  )
}

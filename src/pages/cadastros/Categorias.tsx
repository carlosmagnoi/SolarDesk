import { ArrowLeft } from 'lucide-react'
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { usePermissao } from '@/hooks/permissao'
import { ListaDeCategorias } from '@/modules/cadastros/Categorias'
import { LinkNovo } from '@/modules/cadastros/ListaDeCadastro'

export default function Categorias() {
  const pode = usePermissao()
  return (
    <div className="space-y-4 md:space-y-6">
      <LinkInterno to="/configuracoes" className="inline-flex min-h-11 md:min-h-10 items-center gap-2 font-medium text-acao underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden className="size-4" />Configurações
      </LinkInterno>
      <CabecalhoPagina
        titulo="Categorias de custo" descricao="Como a empresa separa custos diretos, indiretos e despesas fixas e variáveis."
        acoes={pode('criar', 'categorias_custo') && <LinkNovo rota="/configuracoes/categorias">Nova categoria</LinkNovo>}
      />
      <ListaDeCategorias />
    </div>
  )
}

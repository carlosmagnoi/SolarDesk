import { Aviso } from '@/components/ui/Aviso'
import { Cartao } from '@/components/ui/Cartao'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { CustosDaObra } from '@/domain/calculations/custos'
import { usePermissao } from '@/hooks/permissao'
import { formatarMoeda } from '@/lib/formatar'
import type { DetalheDaObra } from '@/services/obras'
import { CATEGORIA_CUSTO } from '../rotulos'
import { LINK, ROTA_PEDIDOS } from './partes'

type Linha = CustosDaObra['porCategoria'][number]
const colunas: Coluna<Linha>[] = [
  { titulo: 'Categoria', celula: ({ categoria }) => CATEGORIA_CUSTO[categoria] },
  { titulo: 'Comprometido', celula: ({ comprometido }) => formatarMoeda(comprometido), numerica: true },
]

/** O que os pedidos aprovados já comprometem nesta obra (RN-02 e RN-34). */
export function ComprasDaObra({ detalhe: { obra, custos, acompanhamento: { orcamento }, acimaDoOrcamento } }: { detalhe: DetalheDaObra }) {
  const pode = usePermissao()
  return (
    <Cartao titulo="Compras comprometidas" descricao="Total dos pedidos aprovados para esta obra. Rascunhos, cancelados e encerrados não entram.">
      <p className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <strong className="text-lg tabular-nums">{formatarMoeda(custos.comprometido)}</strong>
        <span className="text-texto-suave tabular-nums">{orcamento === null ? 'Sem custo estimado para comparar' : `Custo estimado: ${formatarMoeda(orcamento)}`}</span>
      </p>
      {acimaDoOrcamento && <div className="mb-4"><Aviso tom="critico" titulo="As compras passam do custo estimado">Reveja os pedidos ou a estimativa da obra.</Aviso></div>}
      <Tabela legenda="Compras comprometidas por categoria" colunas={colunas} linhas={custos.porCategoria.filter(({ comprometido }) => comprometido > 0)} chave={({ categoria }) => categoria} vazio="Nenhum pedido aprovado para esta obra" />
      <div className="mt-4 flex flex-wrap gap-x-6 border-t border-borda pt-4">
        <LinkInterno to={`/compras?obra=${obra.id}`} className={LINK}>Ver os pedidos desta obra</LinkInterno>
        {pode('criar', 'pedidos_compra') && !obra.arquivada && obra.situacao !== 'cancelada' && <LinkInterno to={`${ROTA_PEDIDOS}/novo?obra=${obra.id}`} className={LINK}>Novo pedido</LinkInterno>}
      </div>
    </Cartao>
  )
}

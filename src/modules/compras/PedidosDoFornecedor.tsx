import { useCallback } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { LinkInterno } from '@/components/ui/LinkInterno'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { PedidoNaLista } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { COLUNA_PARA, COLUNA_PEDIDO, COLUNAS_FINAIS, LINK, ROTA_PEDIDOS } from './partes'

const RECENTES = 5
const colunas: Coluna<PedidoNaLista>[] = [COLUNA_PEDIDO, COLUNA_PARA, ...COLUNAS_FINAIS]

export function PedidosDoFornecedor({ fornecedorId }: { fornecedorId: string }) {
  const { compras } = useCadastros()
  const pode = usePermissao()
  const estado = useConsulta(useCallback(
    () => compras.pagina({ termo: '', filtros: { status: '', fornecedorId, obraId: '' }, pagina: 1, porPagina: RECENTES }), [compras, fornecedorId],
  ))
  return (
    <Cartao
      titulo="Pedidos de compra" descricao="Os mais recentes deste fornecedor."
      acoes={pode('criar', 'pedidos_compra') && <LinkInterno to={`${ROTA_PEDIDOS}/novo?fornecedor=${fornecedorId}`} className={`${LINK} shrink-0`}>Novo pedido</LinkInterno>}
    >
      <Consulta estado={estado}>
        {({ itens, total }) => (
          <>
            <Tabela legenda="Pedidos do fornecedor" colunas={colunas} linhas={itens} chave={({ id }) => id} vazio="Nenhum pedido ainda" />
            {total > itens.length && <LinkInterno to={`/compras?fornecedor=${fornecedorId}`} className={`${LINK} mt-3`}>Ver os {total} pedidos</LinkInterno>}
          </>
        )}
      </Consulta>
    </Cartao>
  )
}

import { useCallback } from 'react'
import { Cartao } from '@/components/ui/Cartao'
import { Consulta } from '@/components/ui/Consulta'
import { type Coluna, Tabela } from '@/components/ui/Tabela'
import type { CompraDoMaterial } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { useConsulta } from '@/hooks/useConsulta'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/lib/formatar'
import { COLUNA_PEDIDO } from './partes'

const colunas: Coluna<CompraDoMaterial>[] = [
  { titulo: COLUNA_PEDIDO.titulo, celula: ({ pedido }) => COLUNA_PEDIDO.celula(pedido) },
  { titulo: 'Fornecedor', celula: ({ fornecedor }) => fornecedor },
  { titulo: 'Data', celula: ({ data }) => formatarData(data) },
  { titulo: 'Quantidade', celula: ({ quantidade, unidade }) => `${formatarQuantidade(quantidade)} ${unidade}`, numerica: true },
  { titulo: 'Preço unitário', celula: ({ valorUnitario }) => formatarMoeda(valorUnitario), numerica: true },
]

export function ComprasDoMaterial({ materialId }: { materialId: string }) {
  const { compras } = useCadastros()
  const estado = useConsulta(useCallback(() => compras.comprasDoMaterial(materialId), [compras, materialId]))
  return (
    <Cartao titulo="Últimas compras" descricao="Preço combinado em pedidos aprovados, sem frete e desconto. Não é o custo do estoque.">
      <Consulta estado={estado}>
        {(linhas) => <Tabela legenda="Últimas compras do material" colunas={colunas} linhas={linhas} chave={({ id }) => id} vazio="Nenhuma compra aprovada deste material" />}
      </Consulta>
    </Cartao>
  )
}

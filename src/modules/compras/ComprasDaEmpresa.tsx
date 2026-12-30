import { useCallback } from 'react'
import { Abas } from '@/components/ui/Abas'
import type { ConsultaCadastro, PedidoNaLista, StatusPedido } from '@/domain/types'
import { useCadastros } from '@/hooks/cadastros'
import { usePermissao } from '@/hooks/permissao'
import { useConsulta } from '@/hooks/useConsulta'
import { useSecao } from '@/hooks/useSecao'
import { CabecalhoModulo } from '../CabecalhoModulo'
import { ListaDeFornecedores } from '../cadastros/Fornecedores'
import { type ColunaDaLista, LinkNovo, ListaDeCadastro } from '../cadastros/ListaDeCadastro'
import { moduloPorId } from '../catalogo'
import { ProximasEtapas } from '../ProximasEtapas'
import { STATUS_PEDIDO } from '../rotulos'
import { COLUNA_PARA, COLUNAS_FINAIS, ROTA_PEDIDOS } from './partes'

const colunas: ColunaDaLista<PedidoNaLista>[] = [
  { titulo: 'Pedido', celula: (linha) => <span className="whitespace-nowrap">{linha.numero}</span> },
  { titulo: 'Fornecedor', celula: (linha) => linha.fornecedor },
  COLUNA_PARA, ...COLUNAS_FINAIS,
]
const SITUACOES = Object.fromEntries(Object.entries(STATUS_PEDIDO).map(([status, { texto }]) => [status, texto]))

function ListaDePedidos() {
  const { compras } = useCadastros()
  const opcoes = useConsulta(compras.opcoesDeFiltro)
  const { fornecedores, obras } = opcoes.status === 'sucesso' ? opcoes.dados : { fornecedores: [], obras: [] }
  const consultar = useCallback(({ termo, filtros, pagina, porPagina }: ConsultaCadastro) => compras.pagina({
    termo, pagina, porPagina,
    filtros: { status: (filtros.status ?? '') in SITUACOES ? filtros.status as StatusPedido : '', fornecedorId: filtros.fornecedor ?? '', obraId: filtros.obra ?? '' },
  }), [compras])
  return (
    <ListaDeCadastro
      recurso="pedidos_compra" titulo="Pedidos de compra" rota={ROTA_PEDIDOS} rotuloNovo="Novo pedido" semSituacao
      dicaDaBusca="Número, fornecedor ou item" consultar={consultar} colunas={colunas}
      filtros={[
        { campo: 'status', rotulo: 'Situação', opcoes: SITUACOES },
        { campo: 'fornecedor', rotulo: 'Fornecedor', opcoes: Object.fromEntries(fornecedores.map(({ id, nome }) => [id, nome])) },
        { campo: 'obra', rotulo: 'Obra', opcoes: Object.fromEntries(obras.map(({ id, codigo, nome }) => [id, `${codigo} · ${nome}`])) },
      ]}
      convite="Registre o que vai comprar, de quem e para qual obra. Depois de aprovado, o valor aparece como comprometido na obra."
    />
  )
}

export function ComprasDaEmpresa() {
  const pode = usePermissao()
  const modulo = moduloPorId('compras')
  const secao = useSecao('secao', ['pedidos', 'fornecedores'])
  const novo = secao === 'pedidos'
    ? pode('criar', 'pedidos_compra') && <LinkNovo rota={ROTA_PEDIDOS}>Novo pedido</LinkNovo>
    : pode('criar', 'fornecedores') && <LinkNovo rota="/compras/fornecedores">Novo fornecedor</LinkNovo>
  return (
    <div className="space-y-4 md:space-y-6">
      <CabecalhoModulo modulo={modulo} descricao="O que a empresa pediu, de quem e para qual obra." acoes={novo || <span />} />
      <Abas
        rotulo="Compras"
        abas={[
          { rotulo: 'Pedidos', para: '/compras', ativa: secao === 'pedidos' },
          { rotulo: 'Fornecedores', para: '/compras?secao=fornecedores', ativa: secao === 'fornecedores' },
        ]}
      />
      {/* A chave recomeça pesquisa e filtros: os de uma lista não servem à outra. */}
      {secao === 'pedidos' ? <ListaDePedidos key="pedidos" /> : <ListaDeFornecedores key="fornecedores" />}
      <ProximasEtapas modulo={modulo} />
    </div>
  )
}

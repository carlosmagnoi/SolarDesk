import { Plus, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { Botao } from '@/components/ui/Botao'
import { CampoArea } from '@/components/ui/CampoArea'
import { CampoSelecao } from '@/components/ui/CampoSelecao'
import { CampoTexto } from '@/components/ui/CampoTexto'
import {
  campoDoItem, CATEGORIAS_DE_COMPRA, conferirPedido, type ItemDigitado, itemVazio, MAXIMO_DE_ITENS, type PedidoDigitado, totaisDigitados, totalDigitado,
} from '@/domain/calculations/compras'
import type { FichaPedido } from '@/domain/types'
import { useFicha } from '@/hooks/useFicha'
import { AUSENTE, formatarMoeda } from '@/lib/formatar'
import type { OpcoesDoPedido } from '@/services/compras'
import { Opcoes } from '../cadastros/campos'
import { Formulario } from '../cadastros/FichaDeCadastro'
import { CATEGORIA_CUSTO, DESTINACAO_DA_COMPRA } from '../rotulos'

/** Prefixo da chave dos itens incluídos nesta tela, que recebem o foco ao aparecer. */
const INCLUIDO = 'n'

interface CamposDoItemProps {
  item: ItemDigitado
  numero: number
  materiais: OpcoesDoPedido['materiais']
  erros: Partial<Record<string, string>>
  novo: boolean
  aoMudar: (mudanca: Partial<ItemDigitado>) => void
  aoRemover?: (() => void) | undefined
}

function CamposDoItem({ item, numero, materiais, erros, novo, aoMudar, aoRemover }: CamposDoItemProps) {
  const total = totalDigitado(item)
  const doCatalogo = item.materialId !== ''
  const campo = (nome: 'descricao' | 'unidade' | 'quantidade' | 'valorUnitario') => ({
    name: campoDoItem(item.chave, nome), value: item[nome], erro: erros[campoDoItem(item.chave, nome)], autoComplete: 'off',
    onChange: (evento: { target: { value: string } }) => aoMudar({ [nome]: evento.target.value }),
  })
  return (
    <fieldset className="min-w-0 border-t border-borda pt-4 first-of-type:border-0 first-of-type:pt-0">
      <legend className="sr-only">Item {numero}</legend>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3 md:min-h-10">
        <p aria-hidden className="font-medium">Item {numero}</p>
        {aoRemover && <Botao variante="discreto" aria-label={`Remover item ${numero}`} onClick={aoRemover}><Trash2 aria-hidden className="size-4" />Remover</Botao>}
      </div>
      <div className="grid gap-4 sm:grid-cols-6">
        <CampoSelecao
          rotulo="Material do catálogo (opcional)" formulario autoFocus={novo} className="sm:col-span-3" name={campoDoItem(item.chave, 'materialId')} value={item.materialId}
          onChange={(evento) => {
            const material = materiais.find(({ id }) => id === evento.target.value)
            aoMudar(material ? { materialId: material.id, descricao: material.descricao, unidade: material.unidade } : { materialId: '' })
          }}
        >
          <option value="">Fora do catálogo</option>
          {doCatalogo && !materiais.some(({ id }) => id === item.materialId) && <option value={item.materialId}>{item.descricao} (inativo)</option>}
          {materiais.map(({ id, codigo, descricao }) => <option key={id} value={id}>{descricao} · {codigo}</option>)}
        </CampoSelecao>
        <CampoTexto rotulo="Descrição" maxLength={300} className="sm:col-span-3" {...campo('descricao')} />
        <CampoTexto rotulo="Quantidade" inputMode="decimal" maxLength={20} className="sm:col-span-2" {...campo('quantidade')} />
        <CampoTexto rotulo="Unidade" maxLength={20} readOnly={doCatalogo} dica={doCatalogo ? 'A do catálogo.' : 'Por exemplo: un, m ou serviço.'} className="sm:col-span-2" {...campo('unidade')} />
        <CampoTexto rotulo="Preço unitário (R$)" inputMode="decimal" maxLength={20} className="sm:col-span-2" {...campo('valorUnitario')} />
      </div>
      <p className="mt-3 text-right text-texto-suave">Total do item: <strong className="text-texto tabular-nums">{total === null ? AUSENTE : formatarMoeda(total)}</strong></p>
    </fieldset>
  )
}

export function FormularioPedido({ inicial, opcoes: { fornecedores, obras, materiais }, existente, aoSalvar }: {
  inicial: PedidoDigitado
  opcoes: OpcoesDoPedido
  existente: boolean
  aoSalvar: (ficha: FichaPedido) => Promise<void>
}) {
  const { valores, erros, campo, definir, enviando, falha, salvar, formulario } = useFicha(inicial, conferirPedido, aoSalvar)
  const adicionar = useRef<HTMLButtonElement>(null)
  const chaves = useRef(0)
  const { valorItens, valorTotal, completo } = totaisDigitados(valores)

  const mudarItem = (chave: string, mudanca: Partial<ItemDigitado>) => definir(
    { itens: valores.itens.map((item) => (item.chave === chave ? { ...item, ...mudanca } : item)) },
    (Object.keys(mudanca) as (keyof ItemDigitado)[]).map((nome) => campoDoItem(chave, nome)),
  )
  const incluir = () => {
    chaves.current += 1
    definir({ itens: [...valores.itens, itemVazio(`${INCLUIDO}${chaves.current}`)] })
  }
  const remover = (chave: string) => {
    definir({ itens: valores.itens.filter((item) => item.chave !== chave) })
    // O botão em foco deixa de existir.
    adicionar.current?.focus()
  }
  return (
    <Formulario editavel enviando={enviando} falha={falha} formulario={formulario} rotulo={existente ? 'Salvar rascunho' : 'Criar rascunho'} aoEnviar={(evento) => void salvar(evento)}>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Compra</legend>
        <CampoSelecao rotulo="Fornecedor" formulario {...campo('fornecedorId')} dica={fornecedores.some(({ ativo }) => ativo) ? '' : 'Nenhum fornecedor ativo. Cadastre um em Compras, Fornecedores.'}>
          <option value="">Escolha</option>
          {fornecedores.filter(({ id, ativo }) => ativo || id === inicial.fornecedorId).map(({ id, nome, ativo }) => <option key={id} value={id}>{nome}{!ativo && ' (inativo)'}</option>)}
        </CampoSelecao>
        <CampoSelecao rotulo="Tipo de compra" formulario {...campo('categoria')} dica="Em que linha do custo da obra a compra entra.">
          <option value="">Escolha</option>
          {CATEGORIAS_DE_COMPRA.map((categoria) => <option key={categoria} value={categoria}>{CATEGORIA_CUSTO[categoria]}</option>)}
        </CampoSelecao>
        <CampoSelecao rotulo="Destinação da compra" formulario {...campo('destinacao')}>
          <option value="">Escolha</option>
          <Opcoes de={DESTINACAO_DA_COMPRA} />
        </CampoSelecao>
        {valores.destinacao === 'obra' && (
          <CampoSelecao rotulo="Obra" formulario {...campo('obraId')} dica="Depois de aprovado, o total fica comprometido nesta obra.">
            <option value="">Escolha</option>
            {obras.filter(({ id, aberta }) => aberta || id === inicial.obraId).map(({ id, codigo, nome }) => <option key={id} value={id}>{codigo} · {nome}</option>)}
          </CampoSelecao>
        )}
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-semibold">Prazo e pagamento</legend>
        <CampoTexto rotulo="Data do pedido" type="date" {...campo('dataPedido')} />
        <CampoTexto rotulo="Previsão de entrega" opcional type="date" min={valores.dataPedido} {...campo('previsaoEntrega')} />
        <CampoTexto rotulo="Condições de pagamento" opcional autoComplete="off" maxLength={300} className="sm:col-span-2" dica="Só para registro. As parcelas não vão para contas a pagar." {...campo('condicoesPagamento')} />
      </fieldset>
      <fieldset className="min-w-0 space-y-6">
        <legend className="mb-4 font-semibold">Itens</legend>
        {valores.itens.map((item, indice) => (
          <CamposDoItem
            key={item.chave} item={item} numero={indice + 1} materiais={materiais} erros={erros} novo={item.chave.startsWith(INCLUIDO)}
            aoMudar={(mudanca) => mudarItem(item.chave, mudanca)} aoRemover={valores.itens.length > 1 ? () => remover(item.chave) : undefined}
          />
        ))}
        <Botao ref={adicionar} className="max-sm:w-full" onClick={incluir} disabled={valores.itens.length >= MAXIMO_DE_ITENS}><Plus aria-hidden className="size-4" />Adicionar item</Botao>
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 sm:grid-cols-3">
        <legend className="mb-4 font-semibold">Valores do pedido</legend>
        <CampoTexto rotulo="Frete (R$)" opcional inputMode="decimal" autoComplete="off" maxLength={20} {...campo('valorFrete')} />
        <CampoTexto rotulo="Impostos e outras cobranças (R$)" opcional inputMode="decimal" autoComplete="off" maxLength={20} dica="O que é somado ao preço, como IPI e ICMS-ST." {...campo('valorOutras')} />
        <CampoTexto rotulo="Desconto (R$)" opcional inputMode="decimal" autoComplete="off" maxLength={20} {...campo('valorDesconto')} />
        <div role="group" aria-label="Total do pedido" className="rounded-lg bg-superficie-2 p-4 sm:col-span-3">
          <dl className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <div className="flex gap-2"><dt className="text-texto-suave">Itens</dt><dd className="tabular-nums">{formatarMoeda(valorItens)}</dd></div>
            <div className="flex items-baseline gap-2"><dt className="text-texto-suave">{completo ? 'Total' : 'Total até aqui'}</dt><dd className="text-lg font-semibold tabular-nums">{formatarMoeda(valorTotal)}</dd></div>
          </dl>
        </div>
      </fieldset>
      <CampoArea rotulo="Observações" opcional maxLength={2000} {...campo('observacoes')} />
    </Formulario>
  )
}

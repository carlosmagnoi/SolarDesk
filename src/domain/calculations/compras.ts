import type { Centavos, DataISO, DestinacaoDaCompra, FichaPedido, ItemDoPedido, NotaDoPedido, StatusPedido, CategoriaDeCompra } from '../types'
import { type Erros, escreverDecimal, lerDecimal } from './cadastros'
import { centavos, milesimos, somar, somarPor, subtrair, valorDaQuantidade, ZERO } from './dinheiro'

export const CATEGORIAS_DE_COMPRA: CategoriaDeCompra[] = ['materiais', 'servicos_terceiros', 'logistica']
export const MAXIMO_DE_ITENS = 200
/** Os mesmos limites do banco: o total de qualquer pedido continua um inteiro exato. */
const LIMITE = 1_000_000_000

// ---------------------------------------------------------------- Totais (RN-34)

export const totalDoItem = ({ quantidade, valorUnitario }: Pick<ItemDoPedido, 'quantidade' | 'valorUnitario'>) => valorDaQuantidade(quantidade, valorUnitario)

/** Itens + frete + outras cobranças − desconto. Cada item é arredondado uma vez, como no banco; um teste compara os dois. */
export function totaisDoPedido({ itens, valorFrete, valorOutras, valorDesconto }: Pick<FichaPedido, 'itens' | 'valorFrete' | 'valorOutras' | 'valorDesconto'>) {
  const valorItens = somarPor(itens, totalDoItem)
  return { valorItens, valorTotal: subtrair(somar([valorItens, valorFrete, valorOutras]), valorDesconto) }
}

// ---------------------------------------------------------------- Situação (RN-33)

export type MudancaDePedido = 'aprovar' | 'devolver' | 'encerrar' | 'reabrir' | 'cancelar'
interface Regra { para: StatusPedido; exigeMotivo: boolean; daDirecao: boolean; impedidaPorNota: boolean }
const REGRAS: Record<StatusPedido, Partial<Record<MudancaDePedido, Regra>>> = {
  rascunho: {
    aprovar: { para: 'aprovado', exigeMotivo: false, daDirecao: true, impedidaPorNota: false },
    cancelar: { para: 'cancelado', exigeMotivo: true, daDirecao: false, impedidaPorNota: false },
  },
  aprovado: {
    encerrar: { para: 'encerrado', exigeMotivo: false, daDirecao: false, impedidaPorNota: false },
    devolver: { para: 'rascunho', exigeMotivo: true, daDirecao: true, impedidaPorNota: true },
    cancelar: { para: 'cancelado', exigeMotivo: true, daDirecao: true, impedidaPorNota: true },
  },
  encerrado: { reabrir: { para: 'aprovado', exigeMotivo: false, daDirecao: true, impedidaPorNota: false } },
  cancelado: {},
}

/** O que a pessoa pode fazer agora. O banco confere de novo. */
export const mudancasPossiveis = (status: StatusPedido, pode: { editar: boolean; aprovar: boolean }, temNotas: boolean) =>
  (Object.entries(REGRAS[status] as Record<MudancaDePedido, Regra>) as [MudancaDePedido, Regra][])
    .filter(([, regra]) => pode.editar && (pode.aprovar || !regra.daDirecao) && !(temNotas && regra.impedidaPorNota))
    .map(([mudanca, { para, exigeMotivo }]) => ({ mudanca, para, exigeMotivo }))

/** Aprovado e com a previsão vencida. Não diz que falta material: o recebimento ainda não é registrado. */
export const previsaoVencida = ({ status, previsaoEntrega }: { status: StatusPedido; previsaoEntrega: DataISO | null }, referencia: DataISO) =>
  status === 'aprovado' && previsaoEntrega !== null && previsaoEntrega < referencia

// ---------------------------------------------------------------- Pedido e notas (RN-35)

export interface ConferenciaDasNotas {
  faturado: Centavos
  /** Pedido − notas. Negativo quando foi cobrado mais do que o pedido. */
  diferenca: Centavos
  situacao: 'sem_notas' | 'parcial' | 'igual' | 'acima'
}

/** Compara totais, e não item a item: os produtos da nota ainda não são ligados ao catálogo. */
export function conferirNotas(valorDoPedido: Centavos, notas: readonly Pick<NotaDoPedido, 'valorTotal'>[]): ConferenciaDasNotas {
  const faturado = somarPor(notas, (nota) => nota.valorTotal)
  const diferenca = subtrair(valorDoPedido, faturado)
  return { faturado, diferenca, situacao: notas.length === 0 ? 'sem_notas' : diferenca === 0 ? 'igual' : diferenca > 0 ? 'parcial' : 'acima' }
}

export type DiferencaDaNota = 'homologacao' | 'destinacao' | 'obra'

/** O que a pessoa informou na nota e no pedido e não combina. Só avisa: a compra pode ter mudado de destino. */
export function diferencasDaNota(nota: Pick<NotaDoPedido, 'ambiente' | 'destinacao' | 'obraId'>, pedido: Pick<FichaPedido, 'destinacao' | 'obraId'>): DiferencaDaNota[] {
  const diferencas: DiferencaDaNota[] = nota.ambiente === 'homologacao' ? ['homologacao'] : []
  if (nota.destinacao !== pedido.destinacao) return [...diferencas, 'destinacao']
  return pedido.obraId !== null && nota.obraId !== pedido.obraId ? [...diferencas, 'obra'] : diferencas
}

// ---------------------------------------------------------------- Ficha

/** Item como é digitado. `chave` identifica a linha na tela, mesmo depois de remover outra. */
export interface ItemDigitado { chave: string; materialId: string; descricao: string; unidade: string; quantidade: string; valorUnitario: string }
export interface PedidoDigitado {
  fornecedorId: string
  destinacao: DestinacaoDaCompra | ''
  obraId: string
  categoria: CategoriaDeCompra | ''
  dataPedido: string
  previsaoEntrega: string
  condicoesPagamento: string
  observacoes: string
  valorFrete: string
  valorOutras: string
  valorDesconto: string
  itens: ItemDigitado[]
}

export const itemVazio = (chave: string): ItemDigitado => ({ chave, materialId: '', descricao: '', unidade: 'un', quantidade: '', valorUnitario: '' })

export const digitarPedido = (ficha: FichaPedido): PedidoDigitado => ({
  ...ficha, obraId: ficha.obraId ?? '', previsaoEntrega: ficha.previsaoEntrega ?? '',
  valorFrete: ficha.valorFrete ? escreverDecimal(ficha.valorFrete, 2) : '', valorOutras: ficha.valorOutras ? escreverDecimal(ficha.valorOutras, 2) : '',
  valorDesconto: ficha.valorDesconto ? escreverDecimal(ficha.valorDesconto, 2) : '',
  itens: ficha.itens.map((item, indice) => ({
    chave: `i${indice}`, materialId: item.materialId ?? '', descricao: item.descricao, unidade: item.unidade,
    quantidade: escreverDecimal(item.quantidade, 3, 0), valorUnitario: escreverDecimal(item.valorUnitario, 2),
  })),
})

/** Nome do campo de um item no formulário e nos erros. */
export const campoDoItem = (chave: string, campo: keyof ItemDigitado) => `item-${chave}-${campo}`
export type ErrosDoPedido = Erros<PedidoDigitado> & Partial<Record<string, string>>

const lerQuantidade = (texto: string) => {
  const valor = lerDecimal(texto, 3)
  return valor !== null && valor > 0 && valor <= LIMITE ? milesimos(valor) : null
}
const lerValor = (texto: string) => {
  const valor = lerDecimal(texto, 2)
  return valor !== null && valor <= LIMITE ? centavos(valor) : null
}

/** Total de um item ainda em digitação, ou null enquanto não dá para calcular. */
export function totalDigitado({ quantidade, valorUnitario }: Pick<ItemDigitado, 'quantidade' | 'valorUnitario'>): Centavos | null {
  const [lida, unitario] = [lerQuantidade(quantidade), lerValor(valorUnitario)]
  return lida === null || unitario === null ? null : valorDaQuantidade(lida, unitario)
}

/** Total do que já foi digitado. `completo` é falso enquanto falta algum número ou ele não é aceito. */
export function totaisDigitados({ itens, valorFrete, valorOutras, valorDesconto }: PedidoDigitado) {
  const dosItens = itens.map(totalDigitado)
  const adicionais = [valorFrete, valorOutras, valorDesconto].map((texto) => (texto.trim() ? lerValor(texto) : ZERO))
  const [frete, outras, desconto] = adicionais.map((valor) => valor ?? ZERO) as [Centavos, Centavos, Centavos]
  const valorItens = somar(dosItens.map((valor) => valor ?? ZERO))
  return {
    valorItens, valorTotal: subtrair(somar([valorItens, frete, outras]), desconto),
    completo: itens.length > 0 && [...dosItens, ...adicionais].every((valor) => valor !== null),
  }
}

export function conferirPedido(digitado: PedidoDigitado): { dados: FichaPedido; erros: ErrosDoPedido } {
  const erros: ErrosDoPedido = {}
  const adicional = (campo: 'valorFrete' | 'valorOutras' | 'valorDesconto') => {
    if (!digitado[campo].trim()) return ZERO
    const valor = lerValor(digitado[campo])
    if (valor === null) erros[campo] = 'Informe um valor com até duas casas, como 150,00.'
    return valor ?? ZERO
  }
  const itens = digitado.itens.map((item): ItemDoPedido => {
    const quantidade = lerQuantidade(item.quantidade)
    const valorUnitario = lerValor(item.valorUnitario)
    if (!item.descricao.trim()) erros[campoDoItem(item.chave, 'descricao')] = 'Descreva o item.'
    if (!item.unidade.trim()) erros[campoDoItem(item.chave, 'unidade')] = 'Informe a unidade.'
    if (quantidade === null) erros[campoDoItem(item.chave, 'quantidade')] = 'Informe a quantidade, com até três casas.'
    if (valorUnitario === null) erros[campoDoItem(item.chave, 'valorUnitario')] = 'Informe o preço com até duas casas, como 12,50.'
    return { materialId: item.materialId || null, descricao: item.descricao.trim(), unidade: item.unidade.trim(), quantidade: quantidade ?? milesimos(0), valorUnitario: valorUnitario ?? ZERO }
  })
  const dados: FichaPedido = {
    fornecedorId: digitado.fornecedorId, destinacao: digitado.destinacao || 'outra',
    obraId: digitado.destinacao === 'obra' ? digitado.obraId || null : null, categoria: digitado.categoria || 'materiais',
    dataPedido: digitado.dataPedido, previsaoEntrega: digitado.previsaoEntrega || null,
    condicoesPagamento: digitado.condicoesPagamento.trim(), observacoes: digitado.observacoes.trim(),
    valorFrete: adicional('valorFrete'), valorOutras: adicional('valorOutras'), valorDesconto: adicional('valorDesconto'), itens,
  }
  if (!dados.fornecedorId) erros.fornecedorId = 'Escolha o fornecedor.'
  if (!digitado.destinacao) erros.destinacao = 'Escolha para que é a compra.'
  if (digitado.destinacao === 'obra' && !dados.obraId) erros.obraId = 'Escolha a obra.'
  if (!digitado.categoria) erros.categoria = 'Escolha o tipo de compra.'
  if (!dados.dataPedido) erros.dataPedido = 'Informe a data do pedido.'
  else if (dados.previsaoEntrega && dados.previsaoEntrega < dados.dataPedido) erros.previsaoEntrega = 'A previsão não pode ser anterior ao pedido.'
  if (itens.length === 0) erros.itens = 'Inclua ao menos um item.'
  if (Object.keys(erros).length === 0 && totaisDoPedido(dados).valorTotal < 0) erros.valorDesconto = 'O desconto é maior que o total do pedido.'
  return { dados, erros }
}

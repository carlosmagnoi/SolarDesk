import type { Centavos, DestinacaoDaCompra, DestinoDaNota, NotaFiscal, SegmentoFornecedor } from '../types'
import { type Conferencia, type Erros, normalizarBusca } from './cadastros'
import { somarPor } from './dinheiro'

export const notaValida = (nota: NotaFiscal) => nota.situacao === 'autorizada'

/** Nota autorizada que ainda não foi validada e, por isso, não alimenta o sistema (RN-15). */
export const aguardaConferencia = (nota: NotaFiscal) => notaValida(nota) && nota.statusValidacao !== 'validada'

/** Chave de unicidade da nota (RN-13). */
export const chaveDaNota = (nota: NotaFiscal) =>
  [nota.tipo, nota.fornecedorId ?? 'proprio', nota.serie, nota.numero].join(':')

export const rateioFecha = (nota: NotaFiscal) =>
  somarPor(nota.rateios, (rateio) => rateio.valor) === nota.valorTotal

export const valorNaObra = (nota: NotaFiscal, obraId: string): Centavos =>
  somarPor(
    nota.rateios.filter((rateio) => rateio.obraId === obraId),
    (rateio) => rateio.valor,
  )

export interface DecisaoDigitada {
  destinacao: DestinacaoDaCompra | ''
  obraId: string
  /** Categoria do fornecedor a cadastrar; vazio se não há o que cadastrar. */
  segmento: SegmentoFornecedor | ''
}

/** A obra é obrigatória só quando a compra é para uma obra (RN-30). `exigirSegmento`: o emitente ainda não é fornecedor. */
export function conferirDecisao(
  { destinacao, obraId, segmento }: DecisaoDigitada, exigirSegmento: boolean,
): Conferencia<DecisaoDigitada, DestinoDaNota & { cadastrarFornecedor: SegmentoFornecedor | null }> {
  const erros: Erros<DecisaoDigitada> = {}
  if (exigirSegmento && !segmento) erros.segmento = 'Escolha a categoria para cadastrar o fornecedor.'
  if (!destinacao) erros.destinacao = 'Escolha para que foi a compra.'
  if (destinacao === 'obra' && !obraId) erros.obraId = 'Escolha a obra.'
  return { dados: { destinacao: destinacao || 'outra', obraId: obraId || null, cadastrarFornecedor: exigirSegmento && segmento ? segmento : null }, erros }
}

// ---------------------------------------------------------------- Fornecedor sem documento (RN-25)

/** Palavras que quase toda empresa tem: iguais, não indicam o mesmo fornecedor. */
const PALAVRAS_COMUNS = new Set('ltda limitada me epp mei eireli sa cia companhia comercio comercial industria importacao exportacao servicos de do da dos das e em para'.split(' '))
const palavrasDoNome = (nome: string) =>
  normalizarBusca(nome).replace(/\bs\s*[./]\s*a\b\.?/g, ' ').split(/[^0-9a-z]+/).filter((palavra) => palavra && !PALAVRAS_COMUNS.has(palavra))

function nomesParecidos(um: string, outro: string) {
  const [a, b] = [palavrasDoNome(um), palavrasDoNome(outro)].sort((x, y) => x.length - y.length) as [string[], string[]]
  return a.length > 0 && a.every((palavra) => b.includes(palavra))
}

/** Cadastros sem CNPJ ou CPF que podem ser o emitente da nota. É uma sugestão: quem decide é a pessoa. */
export function fornecedoresParecidos<F extends { nome: string; nomeFantasia: string; documento: string }>(
  { nome, nomeFantasia }: { nome: string | null; nomeFantasia: string | null }, fornecedores: readonly F[],
): F[] {
  const daNota = [nome, nomeFantasia].filter((texto) => texto !== null)
  return fornecedores.filter((fornecedor) => !fornecedor.documento
    && [fornecedor.nome, fornecedor.nomeFantasia].some((cadastrado) => daNota.some((lido) => nomesParecidos(cadastrado, lido))))
}

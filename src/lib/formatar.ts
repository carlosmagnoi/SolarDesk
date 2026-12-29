const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const moedaCompacta = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 1,
})
const moedaDeEixo = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1,
})
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const mesCurto = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const mesLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export const AUSENTE = '—'

/** Conversões apenas para exibição; cálculos usam inteiros. */
/** `|| 0` evita exibir "-R$ 0,00" quando o zero vem de uma negação. */
export const formatarMoeda = (centavos: number) => moeda.format((centavos || 0) / 100)
/** Abaixo de mil reais não há o que abreviar. */
export const formatarMoedaCompacta = (centavos: number) =>
  Math.abs(centavos) < 100_000 ? formatarMoeda(centavos) : moedaCompacta.format(centavos / 100)
export const formatarMoedaDeEixo = (centavos: number) => moedaDeEixo.format(centavos / 100)
export const formatarPercentual = (pontosBase: number | null) =>
  pontosBase === null ? AUSENTE : percentual.format(pontosBase / 10_000)
export const formatarQuantidade = (milesimos: number) => numero.format(milesimos / 1000)
/** Número decimal em texto ("1234.5000" → "1.234,5"), com todas as casas que tem e sem ponto flutuante (RN-31). */
export const formatarDecimal = (texto: string, minimoDeCasas = 0) => {
  const [inteiro = '0', fracao = ''] = texto.split('.')
  const casas = fracao.replace(/0+$/, '').padEnd(minimoDeCasas, '0')
  return numero.format(BigInt(inteiro)) + (casas && `,${casas}`)
}
const potencia = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
export const formatarPotencia = (wp: number) => `${potencia.format(wp / 1000)} kWp`

/** AAAA-MM-DD → DD/MM/AAAA, sem passar por fuso horário. */
export const formatarData = (data: string | null) =>
  data ? data.split('-').reverse().join('/') : AUSENTE

const dataDaCompetencia = (competencia: string) => new Date(`${competencia}-01T00:00:00Z`)
/** 2026-01 → jan/26 */
export const formatarMesCurto = (competencia: string) =>
  `${mesCurto.format(dataDaCompetencia(competencia)).replace('.', '')}/${competencia.slice(2, 4)}`
export const formatarMesLongo = (competencia: string) => mesLongo.format(dataDaCompetencia(competencia))

const dataDoInstante = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
/** Instante ISO 8601 → data no fuso de quem lê. */
export const formatarInstante = (instante: string) => dataDoInstante.format(new Date(instante))

const momentoDoInstante = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const formatarMomento = (instante: string) => momentoDoInstante.format(new Date(instante))

/** 11 números viram CPF, 14 caracteres viram CNPJ. */
export const formatarDocumento = (documento: string) => {
  if (!documento) return AUSENTE
  return documento.length === 11
    ? documento.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
    : documento.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
}
/** Em listas o CPF aparece incompleto: quem consulta reconhece a pessoa sem expor o documento (LGPD). */
export const formatarDocumentoNaLista = (documento: string) =>
  documento.length === 11 ? `***.${documento.slice(3, 6)}.${documento.slice(6, 9)}-**` : formatarDocumento(documento)
export const formatarTelefone = (telefone: string) =>
  telefone ? telefone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') : AUSENTE

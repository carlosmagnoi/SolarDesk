declare const marca: unique symbol
type Marcado<Nome extends string> = number & { readonly [marca]: Nome }

/** Dinheiro em centavos inteiros. */
export type Centavos = Marcado<'Centavos'>
/** Quantidade em milésimos inteiros da unidade. */
export type Milesimos = Marcado<'Milesimos'>
/** Percentual em pontos-base inteiros: 1% = 100. */
export type PontosBase = Marcado<'PontosBase'>

/** AAAA-MM-DD */
export type DataISO = string
/** AAAA-MM */
export type Competencia = string

export interface Entidade {
  id: string
  empresaId: string
}

/** Intervalo de datas, com início e fim incluídos. */
export interface Periodo {
  inicio: DataISO
  fim: DataISO
}

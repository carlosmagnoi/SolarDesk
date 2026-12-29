import { useId } from 'react'

interface GrupoOpcoesProps<T extends string | number> {
  legenda: string
  opcoes: { valor: T; rotulo: string }[]
  valor: T
  aoMudar: (valor: T) => void
}

/** Escolha única entre poucas opções, com semântica de botões de rádio. */
export function GrupoOpcoes<T extends string | number>({ legenda, opcoes, valor, aoMudar }: GrupoOpcoesProps<T>) {
  const nome = useId()
  return (
    <fieldset className="flex rounded-lg border border-borda bg-superficie p-1">
      <legend className="sr-only">{legenda}</legend>
      {opcoes.map((opcao) => (
        <label
          key={opcao.valor}
          className="flex min-h-11 md:min-h-9 cursor-pointer items-center rounded-md px-3 font-medium text-texto-suave transition-colors hover:text-texto has-checked:bg-acao has-checked:text-sobre-acao has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acao"
        >
          <input type="radio" name={nome} className="sr-only" checked={opcao.valor === valor} onChange={() => aoMudar(opcao.valor)} />
          {opcao.rotulo}
        </label>
      ))}
    </fieldset>
  )
}

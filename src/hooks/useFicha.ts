import { type ChangeEvent, type FormEvent, useRef, useState } from 'react'
import type { Conferencia, Erros } from '@/domain/calculations/cadastros'
import { useEnvio } from './useEnvio'

type Elemento = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** Estado de um formulário: valores, erros por campo e envio. `conferir` normaliza e aponta o que falta. */
export function useFicha<T extends object, D>(inicial: T, conferir: (valores: T) => Conferencia<T, D>, aoSalvar: (dados: D) => Promise<void>) {
  const [valores, setValores] = useState(inicial)
  const [erros, setErros] = useState<Erros<T>>({})
  const { enviando, falha, enviar } = useEnvio()
  const formulario = useRef<HTMLFormElement>(null)

  /** `resolvidos`: erros que deixam de valer. Sem ele, os dos próprios campos alterados. */
  const definir = (mudanca: Partial<T>, resolvidos: string[] = Object.keys(mudanca)) => {
    setValores((atuais) => ({ ...atuais, ...mudanca }))
    setErros((atuais) => ({ ...atuais, ...Object.fromEntries(resolvidos.map((campo) => [campo, undefined])) }))
  }
  const campo = <K extends keyof T & string>(nome: K) => ({
    name: nome,
    value: valores[nome] as string,
    onChange: (evento: ChangeEvent<Elemento>) => definir({ [nome]: evento.target.value } as unknown as Partial<T>),
    erro: erros[nome] as string | undefined,
  })
  /** Devolve se gravou. */
  const salvar = async (evento: FormEvent): Promise<boolean> => {
    evento.preventDefault()
    const { dados, erros: encontrados } = conferir(valores)
    setErros(encontrados)
    const nomes = Object.keys(encontrados)
    if (nomes.length === 0) return enviar(() => aoSalvar(dados))
    // Leva ao primeiro campo com problema, na ordem da tela.
    const primeiro = [...(formulario.current?.elements ?? [])].find((elemento) => nomes.includes((elemento as HTMLInputElement).name))
    if (primeiro instanceof HTMLElement) primeiro.focus()
    return false
  }
  const limpar = () => {
    setValores(inicial)
    setErros({})
  }
  return { valores, erros, definir, campo, enviando, falha, salvar, limpar, formulario }
}

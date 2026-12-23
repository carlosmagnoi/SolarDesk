/** localStorage pode estar bloqueado; preferências são opcionais. */
export function lerPreferencia(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

export function gravarPreferencia(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    // Sem armazenamento, a preferência vale só nesta visita.
  }
}

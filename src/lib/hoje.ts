/** Hoje (AAAA-MM-DD), no fuso de quem usa. */
export function hoje(agora = new Date()) {
  const dois = (numero: number) => String(numero).padStart(2, '0')
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
}

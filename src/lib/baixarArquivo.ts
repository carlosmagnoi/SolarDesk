/** Entrega um arquivo que já está na memória. O endereço temporário só existe neste navegador. */
export function baixarArquivo(conteudo: Blob, nome: string) {
  const endereco = URL.createObjectURL(conteudo)
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  link.click()
  // O navegador já começou a gravar; liberar na mesma hora cancelaria em alguns deles.
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000)
}

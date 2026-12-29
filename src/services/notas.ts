import type { ConfirmacaoDaNota, Obra } from '@/domain/types'
import type { LeitorDeNotas, RepositorioDeNotas, RepositorioLeitura } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'

/** O mesmo limite da API: não adianta enviar o que ela recusará. */
const TAMANHO_MAXIMO = 1024 * 1024

/** Notas de compra de uma empresa real. Importar não gera custo, título nem estoque (RN-30). */
export function criarServicoNotas(empresaId: string, notas: RepositorioDeNotas, leitor: LeitorDeNotas, obras: Pick<RepositorioLeitura<Obra>, 'listar'>) {
  return {
    ...notas,
    async analisar(arquivo: File) {
      if (arquivo.size > TAMANHO_MAXIMO) throw new ErroDeAcesso('arquivo_grande')
      if (arquivo.size === 0) throw new ErroDeAcesso('xml_invalido')
      return leitor.analisar(empresaId, arquivo)
    },
    confirmar: (arquivo: File, decisao: ConfirmacaoDaNota) => leitor.confirmar(empresaId, arquivo, decisao),
    /** Das mais novas para as mais antigas. Inclui as encerradas: a nota pode chegar depois. */
    async opcoesDeObra() {
      const todas = await obras.listar()
      return todas.map(({ id, codigo, nome, arquivada }) => ({ id, codigo, nome, arquivada })).sort((a, b) => b.codigo.localeCompare(a.codigo))
    },
  }
}

export type ServicoNotas = ReturnType<typeof criarServicoNotas>

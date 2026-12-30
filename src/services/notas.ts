import { fornecedoresParecidos } from '@/domain/calculations/notas'
import type { ConfirmacaoDaNota, ConsultaCadastro, Obra, ParticipanteDaNota } from '@/domain/types'
import type { GestaoCadastros, LeitorDeNotas, RepositorioDeNotas, RepositorioLeitura } from '@/repositories/contratos'
import { ErroDeAcesso } from '@/repositories/erros'

/** O mesmo limite da API: não adianta enviar o que ela recusará. */
const TAMANHO_MAXIMO = 1024 * 1024
const FORNECEDORES: ConsultaCadastro = { termo: '', situacao: 'todos', filtros: {}, ordem: 'nome', crescente: true, pagina: 1, porPagina: 1000 }

/** Notas de compra de uma empresa real. Importar não gera custo, título nem estoque (RN-30). */
export function criarServicoNotas(
  empresaId: string, notas: RepositorioDeNotas, leitor: LeitorDeNotas, obras: Pick<RepositorioLeitura<Obra>, 'listar'>,
  fornecedores: GestaoCadastros['fornecedores'],
) {
  return {
    ...notas,
    async analisar(arquivo: File) {
      if (arquivo.size > TAMANHO_MAXIMO) throw new ErroDeAcesso('arquivo_grande')
      if (arquivo.size === 0) throw new ErroDeAcesso('xml_invalido')
      return leitor.analisar(empresaId, arquivo)
    },
    confirmar: (arquivo: File, decisao: ConfirmacaoDaNota) => leitor.confirmar(empresaId, arquivo, decisao),
    /** Cadastros sem documento que podem ser o emitente, inclusive inativos (RN-25). */
    async fornecedoresParecidos(emitente: ParticipanteDaNota) {
      return fornecedoresParecidos(emitente, (await fornecedores.pagina(FORNECEDORES)).itens).map(({ id, nome, ativo }) => ({ id, nome, ativo }))
    },
    /** Põe o documento da nota no cadastro que ainda não tinha um. O resto da ficha não muda. */
    async completarFornecedor(id: string, documento: string) {
      const cadastro = await fornecedores.obter(id)
      if (!cadastro) throw new ErroDeAcesso('registro_indisponivel')
      // Uma tentativa anterior pode ter gravado antes de a resposta se perder.
      if (cadastro.documento === documento) return
      if (cadastro.documento) throw new ErroDeAcesso('cadastro_repetido')
      await fornecedores.atualizar(id, { ...cadastro, documento })
    },
    /** Das mais novas para as mais antigas. Inclui as encerradas: a nota pode chegar depois. */
    async opcoesDeObra() {
      const todas = await obras.listar()
      return todas.map(({ id, codigo, nome, arquivada }) => ({ id, codigo, nome, arquivada })).sort((a, b) => b.codigo.localeCompare(a.codigo))
    },
  }
}

export type ServicoNotas = ReturnType<typeof criarServicoNotas>

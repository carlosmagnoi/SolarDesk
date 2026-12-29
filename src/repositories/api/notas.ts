import type { ConfirmacaoDaNota, PreviaDaNota } from '@/domain/types'
import type { LeitorDeNotas } from '../contratos'
import { ErroDeConexao } from '../erros'
import { type Linha, lerItem, lerNota, lerTributo } from '../notas'
import type { ClienteApi } from './cliente'

/** Base64 leva o arquivo byte a byte: ler como texto poderia trocar a codificação do XML original. */
function comoBase64(arquivo: Blob): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver((leitor.result as string).replace(/^data:.*?,/, ''))
    leitor.onerror = () => rejeitar(leitor.error ?? new Error('arquivo'))
    leitor.readAsDataURL(arquivo)
  })
}
const objeto = (valor: unknown): valor is Linha => typeof valor === 'object' && valor !== null

export function criarLeitorDeNotas(cliente: ClienteApi): LeitorDeNotas {
  const caminho = (empresaId: string) => `/empresas/${encodeURIComponent(empresaId)}/notas`
  const corpo = async (arquivo: File) => ({ arquivo: arquivo.name, conteudo: await comoBase64(arquivo) })
  return {
    async analisar(empresaId, arquivo): Promise<PreviaDaNota> {
      const lida = await cliente.enviar(`${caminho(empresaId)}/analise`, await corpo(arquivo))
      if (!objeto(lida) || !objeto(lida.nota) || !Array.isArray(lida.itens) || !Array.isArray(lida.tributos)) throw new ErroDeConexao('resposta_inesperada')
      return {
        nota: lerNota(lida.nota),
        itens: (lida.itens as Linha[]).map(lerItem),
        tributos: (lida.tributos as Linha[]).map(lerTributo),
        fornecedor: lida.fornecedor as PreviaDaNota['fornecedor'],
        notaExistente: lida.nota_existente as string | null,
      }
    },
    async confirmar(empresaId, arquivo, { destinacao, obraId, cadastrarFornecedor }: ConfirmacaoDaNota) {
      const gravada = await cliente.enviar(caminho(empresaId), {
        ...(await corpo(arquivo)), destinacao, obra_id: obraId, cadastrar_fornecedor: cadastrarFornecedor,
      })
      if (!objeto(gravada) || typeof gravada.nota_id !== 'string') throw new ErroDeConexao('resposta_inesperada')
      return { id: gravada.nota_id, repetida: gravada.resultado === 'repetida' }
    },
  }
}

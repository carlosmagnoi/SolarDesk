import { centavos } from '@/domain/calculations/dinheiro'
import type { NotaImportada, ParticipanteDaNota, PreviaDaNota, TentativaDeImportacao } from '@/domain/types'
import type { LeitorDeNotas, RepositorioDeNotas } from '@/repositories/contratos'

const participante: ParticipanteDaNota = {
  documento: 'TESTE000000161', nome: 'Distribuidora Fictícia Ltda', nomeFantasia: null, inscricaoEstadual: null, cep: '01000000', endereco: 'Rua do Exemplo, 100', municipio: 'Cidade', uf: 'SP',
}

export const PREVIA: PreviaDaNota = {
  nota: {
    chave: '3526'.padEnd(44, '0'), numero: '1234', serie: '1', emissao: '2026-12-10', naturezaOperacao: 'Venda', tipoOperacao: 'saida', finalidade: 1, ambiente: 'producao',
    protocolo: '135260000000001', autorizadaEm: '2026-12-10T12:31:00+00:00', emitente: participante, destinatario: { ...participante, documento: '12ABC34501DE35', nome: 'Empresa A' },
    valorProdutos: centavos(105000), valorDesconto: centavos(5000), valorFrete: centavos(0), valorSeguro: null, valorOutras: null, valorTotal: centavos(110200), valorTotalReforma: null, avisos: [],
  },
  itens: [{
    numero: 1, codigo: 'MOD', descricao: 'Módulo fictício', ncm: '85414300', cfop: '5102', cest: null, unidade: 'UN', quantidade: '3.0000', valorUnitario: '333.3333333333',
    valorTotal: centavos(100000), valorDesconto: null, valorFrete: null, valorSeguro: null, valorOutras: null, compoeTotal: true,
  }],
  tributos: [
    { item: 1, tributo: 'icms', cst: '00', baseCalculo: centavos(100000), aliquota: '18.0000', valor: centavos(18000) },
    { item: null, tributo: 'icms', cst: null, baseCalculo: centavos(100000), aliquota: null, valor: centavos(18000) },
    { item: null, tributo: 'ipi', cst: null, baseCalculo: null, aliquota: null, valor: centavos(0) },
  ],
  fornecedor: null, notaExistente: null,
}

/** Importação em memória: o que é confirmado passa a aparecer na lista, na ficha e no histórico. */
export function notasFalsas(previa: PreviaDaNota = PREVIA) {
  const gravadas = new Map<string, NotaImportada>()
  const tentativas: TentativaDeImportacao[] = []
  const leitor: LeitorDeNotas = {
    analisar: async () => ({ ...previa, notaExistente: gravadas.size > 0 ? [...gravadas.keys()][0]! : previa.notaExistente }),
    async confirmar(_, arquivo, { destinacao, obraId }) {
      const id = `n${gravadas.size + 1}`
      const { nota, itens, tributos } = previa
      const obra = obraId ? { id: obraId, codigo: 'OB-2026-001', nome: 'Residência Um' } : null
      gravadas.set(id, { id, nota, itens, tributos, destinacao, obraId, obra, pedido: null, fornecedor: { id: 'f1', nome: nota.emitente.nome! }, arquivo: arquivo.name, importadaEm: '2026-12-29T12:00:00Z' })
      tentativas.unshift({ id: `t${tentativas.length}`, resultado: 'importada', motivo: null, arquivo: arquivo.name, notaId: id, autor: 'Pessoa Fictícia', em: '2026-12-29T12:00:00Z' })
      return { id, repetida: false }
    },
  }
  const notas: RepositorioDeNotas = {
    async pagina({ filtros, pagina }) {
      const itens = [...gravadas.values()].filter((nota) => !filtros.destinacao || nota.destinacao === filtros.destinacao)
        .map(({ id, nota, destinacao, obra }) => ({ id, numero: nota.numero, serie: nota.serie, emissao: nota.emissao, emitente: nota.emitente.nome!, valorTotal: nota.valorTotal, destinacao, obra }))
      return { itens, total: itens.length, pagina }
    },
    obter: async (id) => gravadas.get(id) ?? null,
    async destinar(id, { destinacao, obraId }) { gravadas.set(id, { ...gravadas.get(id)!, destinacao, obraId, obra: null }) },
    arquivo: async () => new Blob(['<NFe/>']),
    tentativas: async (pagina) => ({ itens: tentativas, total: tentativas.length, pagina }),
  }
  return { leitor, notas, tentativas }
}

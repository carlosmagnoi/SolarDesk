import { palavrasDaBusca } from '@/domain/calculations/cadastros'
import { periodoDaCompetencia } from '@/domain/calculations/datas'
import type { NotaNaLista, TentativaDeImportacao } from '@/domain/types'
import type { RepositorioDeNotas } from '../contratos'
import { COLUNAS_ITEM, COLUNAS_NOTA, COLUNAS_TRIBUTO, type Linha, lerItem, lerNota, lerTributo } from '../notas'
import { comoTexto, criarChamadas, naPaginaExistente, RECUSAS, UUID } from './chamadas'
import type { ClienteSupabase } from './cliente'

/** Limite padrão da API por chamada. */
const LINHAS_POR_VEZ = 1000
/** Em texto: como número, o navegador perderia as últimas casas (RN-31). */
const comTexto = (colunas: Record<string, string>, ...campos: string[]) =>
  Object.values(colunas).map((coluna) => (campos.includes(coluna) ? `${coluna}::text` : coluna)).join(', ')

interface LinhaDaLista {
  id: string; numero: string; serie: string; emissao: string; emitente_nome: string; valor_total: NotaNaLista['valorTotal']
  destinacao: NotaNaLista['destinacao']; obras: { codigo: string; nome: string } | null
}
interface LinhaTentativa {
  id: string; resultado: TentativaDeImportacao['resultado']; motivo: string | null; arquivo: string; nota_id: string | null; autor: string; criado_em: string
}

/** Consulta das notas já importadas. A gravação passa pela API em Python, que lê o arquivo. Quem autoriza é o RLS. */
export function criarNotasSupabase(obterCliente: () => Promise<ClienteSupabase>, empresaId: string): RepositorioDeNotas {
  const { executar, executarContando, alterarUma } = criarChamadas(obterCliente)

  async function todosOsTributos(id: string) {
    const linhas: Linha[] = []
    for (;;) {
      const novas = await executar<Linha[]>((cliente, sinal) => cliente.from('notas_fiscais_tributos')
        .select(comTexto(COLUNAS_TRIBUTO, 'aliquota')).eq('empresa_id', empresaId).eq('nota_id', id)
        .order('item', { nullsFirst: true }).order('tributo').range(linhas.length, linhas.length + LINHAS_POR_VEZ - 1).abortSignal(sinal))
      linhas.push(...novas)
      if (novas.length < LINHAS_POR_VEZ) return linhas
    }
  }

  return {
    pagina: ({ termo, filtros: { destinacao, obraId, mes }, pagina, porPagina }) => naPaginaExistente(pagina, async (atual) => {
      const { linhas, total } = await executarContando<LinhaDaLista>((cliente, sinal) => {
        let pedido = cliente.from('notas_fiscais').select('id, numero, serie, emissao, emitente_nome, valor_total, destinacao, obras (codigo, nome)', { count: 'exact' })
          .eq('empresa_id', empresaId)
        if (destinacao) pedido = pedido.eq('destinacao', destinacao)
        if (UUID.test(obraId)) pedido = pedido.eq('obra_id', obraId)
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
          const { inicio, fim } = periodoDaCompetencia(mes)
          pedido = pedido.gte('emissao', inicio).lte('emissao', fim)
        }
        for (const palavra of palavrasDaBusca(termo)) pedido = pedido.ilike('busca', comoTexto(palavra))
        return pedido.order('emissao', { ascending: false }).order('id').range((atual - 1) * porPagina, atual * porPagina - 1).abortSignal(sinal)
      })
      return {
        itens: linhas.map(({ emitente_nome, valor_total, obras, ...linha }) => ({ ...linha, emitente: emitente_nome, valorTotal: valor_total, obra: obras })),
        total, pagina: atual,
      }
    }),

    async obter(id) {
      if (!UUID.test(id)) return null
      const [[linha], itens, tributos] = await Promise.all([
        executar<Linha[]>((cliente, sinal) => cliente.from('notas_fiscais')
          .select(`${Object.values(COLUNAS_NOTA).join(', ')}, destinacao, criado_em, fornecedores (id, nome), obras (id, codigo, nome), pedidos_compra (id, numero), notas_fiscais_arquivos (nome)`)
          .eq('empresa_id', empresaId).eq('id', id).abortSignal(sinal)),
        executar<Linha[]>((cliente, sinal) => cliente.from('notas_fiscais_itens')
          .select(comTexto(COLUNAS_ITEM, 'quantidade', 'valor_unitario')).eq('empresa_id', empresaId).eq('nota_id', id).order('numero').abortSignal(sinal)),
        todosOsTributos(id),
      ])
      if (!linha) return null
      const { fornecedores: fornecedor, obras: obra, pedidos_compra: pedido, notas_fiscais_arquivos: arquivo, destinacao, criado_em } = linha as unknown as {
        fornecedores: { id: string; nome: string }; obras: { id: string; codigo: string; nome: string } | null
        pedidos_compra: { id: string; numero: string } | null; notas_fiscais_arquivos: { nome: string } | null; destinacao: NotaNaLista['destinacao']; criado_em: string
      }
      return {
        id, nota: lerNota(linha), itens: itens.map(lerItem), tributos: tributos.map(lerTributo),
        fornecedor, obra, pedido, obraId: obra?.id ?? null, destinacao, arquivo: arquivo?.nome ?? '', importadaEm: criado_em,
      }
    },

    destinar: (id, { destinacao, obraId }) => alterarUma((cliente, sinal) => cliente.from('notas_fiscais')
      .update({ destinacao, obra_id: obraId }).eq('empresa_id', empresaId).eq('id', id).select('id').abortSignal(sinal), RECUSAS),

    async arquivo(id) {
      const [linha] = await executar<{ conteudo: string }[]>((cliente, sinal) => cliente.from('notas_fiscais_arquivos')
        .select('conteudo').eq('empresa_id', empresaId).eq('nota_id', id).abortSignal(sinal))
      if (!linha) return null
      // bytea chega em hexadecimal, com o prefixo \x.
      const bytes = Uint8Array.from(linha.conteudo.slice(2).match(/../g) ?? [], (par) => parseInt(par, 16))
      return new Blob([bytes], { type: 'application/xml' })
    },

    tentativas: (pagina, porPagina) => naPaginaExistente(pagina, async (atual) => {
      const { linhas, total } = await executarContando<LinhaTentativa>((cliente, sinal) => cliente.from('importacoes_fiscais')
        .select('id, resultado, motivo, arquivo, nota_id, autor, criado_em', { count: 'exact' }).eq('empresa_id', empresaId)
        .order('criado_em', { ascending: false }).order('id').range((atual - 1) * porPagina, atual * porPagina - 1).abortSignal(sinal))
      return { itens: linhas.map(({ nota_id, criado_em, ...linha }) => ({ ...linha, notaId: nota_id, em: criado_em })), total, pagina: atual }
    }),
  }
}

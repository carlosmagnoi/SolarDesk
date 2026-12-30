import type { DetalhesObra, EventoDaObra, FichaObra, PessoaDaObra } from '@/domain/types'
import type { FichasDeObra, GestaoDeObras } from '../contratos'
import { criarChamadas, RECUSAS, UUID } from './chamadas'
import type { ClienteSupabase } from './cliente'

/** Coluna de cada campo que fica na própria tabela de obras. Equipe e valores têm tabela e permissão próprias. */
const COLUNAS: Record<Exclude<keyof FichaObra, 'equipe' | 'valorContrato' | 'custoEstimado'>, string> = {
  nome: 'nome', clienteId: 'cliente_id', cep: 'cep', endereco: 'endereco', cidade: 'cidade', uf: 'uf',
  responsavelTecnicoId: 'responsavel_tecnico_id', responsavelComercialId: 'responsavel_comercial_id', potenciaWp: 'potencia_wp',
  modulos: 'quantidade_modulos', inversorModelo: 'modelo_inversor', inversores: 'quantidade_inversores', estrutura: 'tipo_estrutura',
  telhado: 'tipo_telhado', dataInicio: 'data_inicio', dataPrevistaConclusao: 'data_prevista_conclusao', dataConclusao: 'data_conclusao',
  observacoes: 'observacoes',
}
/** Nos demais campos, não informado é texto vazio. */
const ANULAVEIS: readonly string[] = ['modulos', 'inversores', 'dataConclusao'] satisfies (keyof FichaObra)[]

type Linha = Record<string, unknown>
interface LinhaEvento { id: string; evento: EventoDaObra['tipo']; de: string | null; para: string | null; motivo: string | null; autor: string; criado_em: string }

export function criarFichasDeObra(obterCliente: () => Promise<ClienteSupabase>, empresaId: string): FichasDeObra {
  const { executar } = criarChamadas(obterCliente)
  return {
    async obter(id): Promise<DetalhesObra | null> {
      if (!UUID.test(id)) return null
      // Equipe e valores vêm vazios para o perfil que não pode vê-los.
      const [[linha], [valores], equipe] = await Promise.all([
        executar<Linha[]>((cliente, sinal) => cliente.from('obras')
          .select([...Object.values(COLUNAS), 'motivo_situacao'].join(', ')).eq('empresa_id', empresaId).eq('id', id).abortSignal(sinal)),
        executar<{ valor_contrato: FichaObra['valorContrato']; custo_estimado: FichaObra['custoEstimado'] }[]>((cliente, sinal) => cliente.from('obras_valores')
          .select('valor_contrato, custo_estimado').eq('empresa_id', empresaId).eq('obra_id', id).abortSignal(sinal)),
        executar<{ funcionario_id: string }[]>((cliente, sinal) => cliente.from('obras_equipe')
          .select('funcionario_id').eq('empresa_id', empresaId).eq('obra_id', id).order('criado_em').order('id').abortSignal(sinal)),
      ])
      if (!linha) return null
      const ficha = {
        ...Object.fromEntries(Object.entries(COLUNAS).map(([campo, coluna]) => [campo, linha[coluna] ?? (ANULAVEIS.includes(campo) ? null : '')])),
        equipe: equipe.map((membro) => membro.funcionario_id),
        valorContrato: valores?.valor_contrato ?? null, custoEstimado: valores?.custo_estimado ?? null,
      } as FichaObra
      const envolvidos = [...new Set([ficha.responsavelTecnicoId, ficha.responsavelComercialId, ...ficha.equipe])].filter(Boolean)
      const pessoas = envolvidos.length === 0 ? [] : await executar<PessoaDaObra[]>((cliente, sinal) => cliente.from('funcionarios')
        .select('id, nome, funcao').eq('empresa_id', empresaId).in('id', envolvidos).order('nome').abortSignal(sinal))
      return { ficha, motivo: (linha.motivo_situacao as string | null) ?? '', pessoas }
    },
    async historico(id) {
      if (!UUID.test(id)) return []
      const linhas = await executar<LinhaEvento[]>((cliente, sinal) => cliente.from('obras_historico')
        .select('id, evento, de, para, motivo, autor, criado_em').eq('empresa_id', empresaId).eq('obra_id', id)
        .order('criado_em', { ascending: false }).abortSignal(sinal))
      return linhas.map(({ evento, criado_em, motivo, ...linha }) => ({ ...linha, tipo: evento, em: criado_em, motivo: motivo ?? '' }) as EventoDaObra)
    },
  }
}

/** Gravação de obras. Quem autoriza cada chamada é o RLS. */
export function criarGestaoDeObras(obterCliente: () => Promise<ClienteSupabase>, empresaId: string): GestaoDeObras {
  const { executar, alterarUma } = criarChamadas(obterCliente)
  const salvar = (id: string | null, ficha: FichaObra, envio?: string) => executar<string>((cliente, sinal) => cliente.rpc('salvar_obra', {
    p_empresa: empresaId,
    p_obra: id,
    p_ficha: { ...Object.fromEntries(Object.entries(COLUNAS).map(([campo, coluna]) => [coluna, ficha[campo as keyof typeof COLUNAS] || null])), ...(envio && { envio }) },
    p_equipe: ficha.equipe,
    p_valores: { valor_contrato: ficha.valorContrato, custo_estimado: ficha.custoEstimado },
  }).abortSignal(sinal), RECUSAS)
  const alterar = (id: string, mudanca: Linha) => alterarUma((cliente, sinal) => cliente.from('obras')
    .update(mudanca).eq('empresa_id', empresaId).eq('id', id).select('id').abortSignal(sinal), RECUSAS)
  return {
    criar: (ficha, envio) => salvar(null, ficha, envio),
    atualizar: async (id, ficha) => { await salvar(id, ficha) },
    mudarAndamento: (id, { etapa, situacao, motivo, dataConclusao }) =>
      alterar(id, { etapa, situacao, motivo_situacao: motivo || null, data_conclusao: dataConclusao }),
    arquivar: (id, arquivada) => alterar(id, { arquivada }),
  }
}

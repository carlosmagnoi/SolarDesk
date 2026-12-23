import { DATA_REFERENCIA, gerarDadosDemonstrativos } from '@/data/demo'
import type { Entidade } from '@/domain/types'
import type { RepositorioLeitura, Repositorios } from '../contratos'

function emMemoria<T extends Entidade>(itens: T[]): RepositorioLeitura<T> {
  return {
    listar: async () => structuredClone(itens),
    obterPorId: async (id) => structuredClone(itens.find((item) => item.id === id) ?? null),
  }
}

export function criarRepositoriosDemo(): Repositorios {
  const dados = gerarDadosDemonstrativos()
  return {
    dataReferencia: async () => DATA_REFERENCIA,
    clientes: emMemoria(dados.clientes),
    contratos: emMemoria(dados.contratos),
    obras: emMemoria(dados.obras),
    orcamento: emMemoria(dados.orcamento),
    fornecedores: emMemoria(dados.fornecedores),
    pedidos: emMemoria(dados.pedidos),
    materiais: emMemoria(dados.materiais),
    movimentos: emMemoria(dados.movimentos),
    equipes: emMemoria(dados.equipes),
    apontamentos: emMemoria(dados.apontamentos),
    despesas: emMemoria(dados.despesas),
    notas: emMemoria(dados.notas),
    titulos: emMemoria(dados.titulos),
    apuracoes: emMemoria(dados.apuracoes),
    chamados: emMemoria(dados.chamados),
    garantias: emMemoria(dados.garantias),
  }
}

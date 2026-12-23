import type { FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarServicoAlertas } from './alertas'
import { criarServicoConexao } from './conexao'
import { criarServicoConsultas } from './consultas'
import { criarServicoFiscal } from './fiscal'
import { criarServicoLucratividade } from './lucratividade'
import { criarServicoObras } from './obras'
import { criarServicoPainel } from './painel'

export function criarServicos(repositorios: Repositorios, fonteRemota: FonteRemota) {
  return {
    painel: criarServicoPainel(repositorios),
    obras: criarServicoObras(repositorios),
    alertas: criarServicoAlertas(repositorios),
    lucratividade: criarServicoLucratividade(repositorios),
    fiscal: criarServicoFiscal(repositorios),
    consultas: criarServicoConsultas(repositorios),
    conexao: criarServicoConexao(fonteRemota),
  }
}

export type Servicos = ReturnType<typeof criarServicos>

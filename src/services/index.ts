import type { FonteApi, FonteRemota, Repositorios } from '@/repositories/contratos'
import { criarServicoAlertas } from './alertas'
import { criarServicoApi } from './api'
import { criarServicoConexao } from './conexao'
import { criarServicoConsultas } from './consultas'
import { criarServicoFiscal } from './fiscal'
import { criarServicoLucratividade } from './lucratividade'
import { criarServicoObras } from './obras'
import { criarServicoPainel } from './painel'

/** Fontes fora do navegador, comuns à demonstração e às empresas. */
export interface FontesRemotas {
  fonteRemota: FonteRemota
  fonteApi: FonteApi
}

/** `empresaId` é null na demonstração. */
export function criarServicos(repositorios: Repositorios, { fonteRemota, fonteApi }: FontesRemotas, empresaId: string | null) {
  return {
    painel: criarServicoPainel(repositorios),
    obras: criarServicoObras(repositorios),
    alertas: criarServicoAlertas(repositorios),
    lucratividade: criarServicoLucratividade(repositorios),
    fiscal: criarServicoFiscal(repositorios),
    consultas: criarServicoConsultas(repositorios),
    conexao: criarServicoConexao(fonteRemota),
    api: criarServicoApi(fonteApi, empresaId),
  }
}

export type Servicos = ReturnType<typeof criarServicos>

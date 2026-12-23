import type { Repositorios } from '@/repositories/contratos'
import { criarServicoConsultas } from './consultas'
import { criarServicoFiscal } from './fiscal'
import { criarServicoObras } from './obras'
import { criarServicoPainel } from './painel'

export function criarServicos(repositorios: Repositorios) {
  return {
    painel: criarServicoPainel(repositorios),
    obras: criarServicoObras(repositorios),
    fiscal: criarServicoFiscal(repositorios),
    consultas: criarServicoConsultas(repositorios),
  }
}

export type Servicos = ReturnType<typeof criarServicos>

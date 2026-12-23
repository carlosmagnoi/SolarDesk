import type { Repositorios } from '@/repositories/contratos'
import { indexar } from './base'

export function criarServicoFiscal(repositorios: Repositorios) {
  return {
    async listarDocumentos() {
      const [notas, fornecedores, clientes, materiais, obras] = await Promise.all([
        repositorios.notas.listar(),
        repositorios.fornecedores.listar(),
        repositorios.clientes.listar(),
        repositorios.materiais.listar(),
        repositorios.obras.listar(),
      ])
      const fornecedor = indexar(fornecedores, 'Fornecedor')
      const cliente = indexar(clientes, 'Cliente')
      const material = indexar(materiais, 'Material')
      const obra = indexar(obras, 'Obra')
      return notas
        .map((nota) => ({
          nota,
          fornecedor: nota.fornecedorId ? fornecedor(nota.fornecedorId) : null,
          participante: nota.fornecedorId
            ? fornecedor(nota.fornecedorId).nome
            : nota.clienteId
              ? cliente(nota.clienteId).nome
              : 'Não identificado',
          itens: nota.itens.map((item) => ({
            ...item,
            material: item.materialId ? material(item.materialId) : null,
          })),
          rateios: nota.rateios.map((rateio) => ({
            ...rateio,
            obra: rateio.obraId ? obra(rateio.obraId) : null,
          })),
        }))
        .sort((a, b) => b.nota.emissao.localeCompare(a.nota.emissao) || b.nota.id.localeCompare(a.nota.id))
    },
  }
}

export type DocumentoFiscal = Awaited<
  ReturnType<ReturnType<typeof criarServicoFiscal>['listarDocumentos']>
>[number]

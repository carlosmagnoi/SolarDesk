import { describe, expect, it } from 'vitest'
import { consolidarCustos } from '@/domain/calculations/custos'
import { somarPor } from '@/domain/calculations/dinheiro'
import { chaveDoTitulo } from '@/domain/calculations/financeiro'
import { chaveDaNota, notaValida, rateioFecha } from '@/domain/calculations/notas'
import { DATA_REFERENCIA, EMPRESA_ID, gerarDadosDemonstrativos } from '.'

const dados = gerarDadosDemonstrativos()
const semRepeticao = (valores: string[]) => expect(new Set(valores).size).toBe(valores.length)

describe('integridade dos dados demonstrativos', () => {
  it('RN-11: gera sempre o mesmo conjunto', () => {
    expect(gerarDadosDemonstrativos()).toEqual(dados)
  })

  it('RN-01 e RN-13: não repete identificadores nem chaves', () => {
    for (const lista of Object.values(dados)) semRepeticao(lista.map((item) => item.id))
    semRepeticao(dados.obras.map((obra) => obra.codigo))
    semRepeticao(dados.categoriasCusto.map((categoria) => categoria.codigo))
    semRepeticao(dados.notas.map(chaveDaNota))
    semRepeticao(dados.titulos.map(chaveDoTitulo))
    expect(() => consolidarCustos(dados)).not.toThrow()
  })

  it('RN-04: cada nota fecha com seus itens e rateios', () => {
    for (const nota of dados.notas) {
      expect(somarPor(nota.itens, (item) => item.valorTotal)).toBe(nota.valorTotal)
      expect(rateioFecha(nota)).toBe(true)
    }
    expect(dados.notas.some((nota) => new Set(nota.rateios.map((rateio) => rateio.obraId)).size > 2)).toBe(true)
  })

  it('RN-14 e RN-15: só nota válida e validada gera títulos, e pelo valor total', () => {
    for (const nota of dados.notas) {
      const titulos = dados.titulos.filter((titulo) => titulo.origem.tipo === 'nota_fiscal' && titulo.origem.id === nota.id)
      const esperado = notaValida(nota) && nota.statusValidacao === 'validada' ? nota.valorTotal : 0
      expect(somarPor(titulos, (titulo) => titulo.valor)).toBe(esperado)
    }
  })

  it('não baixa mais que o valor do título nem depois da referência', () => {
    for (const titulo of dados.titulos) {
      expect(somarPor(titulo.baixas, (baixa) => baixa.valor)).toBeLessThanOrEqual(titulo.valor)
      expect(titulo.baixas.every((baixa) => baixa.data <= DATA_REFERENCIA)).toBe(true)
    }
  })

  it('RN-03: nunca consome material que ainda não chegou', () => {
    for (const material of dados.materiais) {
      const movimentos = dados.movimentos
        .filter((movimento) => movimento.materialId === material.id)
        .sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === 'entrada' ? -1 : 1))
      let saldo = 0
      for (const movimento of movimentos) {
        saldo += movimento.tipo === 'saida_obra' ? -movimento.quantidade : movimento.quantidade
        expect(saldo, `${material.codigo} em ${movimento.data}`).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('toda obra concluída, e só ela, tem garantia contada da conclusão', () => {
    for (const obra of dados.obras) {
      const garantias = dados.garantias.filter((garantia) => garantia.obraId === obra.id)
      expect(garantias).toHaveLength(obra.dataConclusao ? 2 : 0)
      expect(garantias.every((garantia) => garantia.inicio === obra.dataConclusao && garantia.fim > garantia.inicio)).toBe(true)
    }
  })

  it('todo custo e despesa tem categoria cadastrada, e todo registro é da empresa demonstrativa', () => {
    const grupos = new Set<string>(dados.categoriasCusto.map((categoria) => categoria.grupo))
    for (const item of [...dados.orcamento, ...dados.pedidos, ...dados.despesas]) expect(grupos.has(item.categoria), item.categoria).toBe(true)
    for (const lista of Object.values(dados)) expect(lista.every((item) => item.empresaId === EMPRESA_ID)).toBe(true)
  })

  it('só aponta para registros existentes', () => {
    const ids = Object.fromEntries(
      Object.entries(dados).map(([nome, lista]) => [nome, new Set<string>(lista.map((item) => item.id))]),
    ) as Record<keyof typeof dados, Set<string>>
    const existe = (conjunto: Set<string>, id: string | null) => expect(id === null || conjunto.has(id), String(id)).toBe(true)

    for (const obra of dados.obras) {
      existe(ids.clientes, obra.clienteId)
      existe(ids.contratos, obra.contratoId)
    }
    for (const contrato of dados.contratos) existe(ids.obras, contrato.obraId)
    for (const item of [...dados.orcamento, ...dados.apontamentos, ...dados.despesas, ...dados.chamados, ...dados.garantias, ...dados.pedidos]) existe(ids.obras, item.obraId)
    for (const item of [...dados.movimentos, ...dados.despesas]) existe(ids.pedidos, item.pedidoId)
    for (const movimento of dados.movimentos) {
      existe(ids.materiais, movimento.materialId)
      existe(ids.obras, movimento.obraId)
      existe(ids.notas, movimento.notaFiscalId)
    }
    for (const pedido of dados.pedidos) existe(ids.fornecedores, pedido.fornecedorId)
    for (const nota of dados.notas) {
      existe(ids.fornecedores, nota.fornecedorId)
      existe(ids.clientes, nota.clienteId)
      for (const rateio of nota.rateios) existe(ids.obras, rateio.obraId)
      for (const item of nota.itens) existe(ids.materiais, item.materialId)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { somarPor } from '@/domain/calculations/dinheiro'
import { criarRepositoriosDemo } from '@/repositories/demo'
import { criarServicoObras } from './obras'

describe('ficha da obra', () => {
  it('RN-02 e RN-03: materiais e equipes somam o realizado de cada categoria', async () => {
    const servico = criarServicoObras(criarRepositoriosDemo())
    for (const { obra } of await servico.listar()) {
      const { custos, materiais, equipes } = (await servico.obter(obra.id))!
      const realizado = (categoria: string) => custos.porCategoria.find((linha) => linha.categoria === categoria)?.realizado
      expect(somarPor(materiais, ({ valor }) => valor)).toBe(realizado('materiais'))
      expect(somarPor(equipes, ({ custo }) => custo)).toBe(realizado('mao_de_obra'))
    }
  })
})

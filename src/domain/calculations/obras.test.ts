import { describe, expect, it } from 'vitest'
import type { EventoDaObra, FichaObra, Obra } from '../types'
import { centavos } from './dinheiro'
import {
  acompanharOrcamento, atendeAoFiltro, conferirAndamento, conferirObra, digitarObra, entradasNasEtapas, estaAtrasada, etapaVizinha, type FiltroDeObras,
} from './obras'

const HOJE = '2026-06-15'
const obra = (mudancas: Partial<Obra> = {}): Obra => ({
  id: 'o1', empresaId: 'a', codigo: 'OB-2026-001', nome: 'Residência', clienteId: 'c1', contratoId: null, status: 'em_andamento', etapa: 'em_instalacao',
  situacao: 'ativa', arquivada: false, potenciaWp: 5850, cidade: 'São Carlos', uf: 'SP', dataInicio: '2026-05-01', dataPrevistaConclusao: '2026-07-01', dataConclusao: null, ...mudancas,
})
const FICHA: FichaObra = {
  nome: 'Residência', clienteId: 'c1', cep: '', endereco: '', cidade: 'Cidade', uf: 'SP', responsavelTecnicoId: '', responsavelComercialId: '', equipe: [],
  potenciaWp: 5850, modulos: 10, inversorModelo: '', inversores: null, estrutura: '', telhado: '', valorContrato: centavos(4_500_000), custoEstimado: null,
  dataInicio: '2026-05-01', dataPrevistaConclusao: '2026-07-01', dataConclusao: null, observacoes: '',
}

describe('RN-26: andamento', () => {
  it('a sequência tem começo e fim', () => {
    expect(etapaVizinha('planejamento', -1)).toBeNull()
    expect(etapaVizinha('aguardando_conexao', 1)).toBe('concluida')
    expect(etapaVizinha('concluida', 1)).toBeNull()
  })

  it('atrasa quem passou da previsão sem terminar', () => {
    const vencida = { dataPrevistaConclusao: '2026-06-14' }
    expect(estaAtrasada(obra(vencida), HOJE)).toBe(true)
    expect(estaAtrasada(obra({ ...vencida, status: 'suspensa' }), HOJE)).toBe(true)
    expect(estaAtrasada(obra({ ...vencida, status: 'concluida' }), HOJE)).toBe(false)
    expect(estaAtrasada(obra({ ...vencida, status: 'cancelada' }), HOJE)).toBe(false)
    expect(estaAtrasada(obra({ dataPrevistaConclusao: HOJE }), HOJE)).toBe(false)
  })

  it('exige motivo para parar e data coerente para concluir', () => {
    const conferir = (mudancas: object) => conferirAndamento({ etapa: 'projeto', situacao: 'ativa', motivo: '', dataConclusao: null, ...mudancas }, '2026-05-01', HOJE)
    expect(conferir({ situacao: 'suspensa', motivo: ' ' }).erros).toHaveProperty('motivo')
    expect(conferir({ situacao: 'suspensa', motivo: ' Chuva ' })).toEqual({ dados: expect.objectContaining({ motivo: 'Chuva' }) as unknown, erros: {} })
    expect(conferir({ motivo: 'sobra', dataConclusao: HOJE }).dados).toMatchObject({ motivo: '', dataConclusao: null })
    expect(conferir({ etapa: 'concluida' }).erros).toHaveProperty('dataConclusao')
    expect(conferir({ etapa: 'concluida', dataConclusao: '2026-04-30' }).erros).toHaveProperty('dataConclusao')
    expect(conferir({ etapa: 'concluida', dataConclusao: '2026-06-16' }).erros).toHaveProperty('dataConclusao')
    expect(conferir({ etapa: 'concluida', dataConclusao: HOJE }).erros).toEqual({})
  })

  it('a linha do tempo usa a última entrada e esquece o que foi desfeito', () => {
    const evento = (dia: number, para: string): EventoDaObra => ({ id: String(dia), em: `2026-05-0${dia}T12:00:00Z`, autor: '', tipo: 'etapa', de: 'planejamento', para } as EventoDaObra)
    const entradas = entradasNasEtapas([evento(4, 'projeto'), evento(3, 'homologacao'), evento(2, 'projeto')], 'projeto')
    expect(entradas).toEqual({ projeto: '2026-05-04T12:00:00Z' })
  })
})

describe('filtros', () => {
  const vazio: FiltroDeObras = { termo: '', clienteId: '', situacao: '', de: '', ate: '' }
  const atende = (mudancas: Partial<FiltroDeObras>, alvo = obra()) => atendeAoFiltro(alvo, 'João Fictício', { ...vazio, ...mudancas }, HOJE)

  it('procura em nome, código, cliente e município, sem acento', () => {
    for (const termo of ['residencia', 'ob-2026-001', 'joao', 'sao carlos', 'JOÃO residência']) expect(atende({ termo }), termo).toBe(true)
    expect(atende({ termo: 'joao outro' })).toBe(false)
    expect(atende({ clienteId: 'c2' })).toBe(false)
  })

  it('RN-27: a arquivada só aparece quando é procurada', () => {
    const arquivada = obra({ arquivada: true, status: 'concluida' })
    expect(atende({}, arquivada)).toBe(false)
    expect(atende({ situacao: 'concluida' }, arquivada)).toBe(false)
    expect(atende({ situacao: 'arquivada' }, arquivada)).toBe(true)
    expect(atende({ situacao: 'arquivada' })).toBe(false)
  })

  it('o período pega a obra em execução em qualquer dia dele', () => {
    expect(atende({ de: '2026-06-01', ate: '2026-06-30' })).toBe(true)
    expect(atende({ ate: '2026-04-30' })).toBe(false)
    expect(atende({ de: '2026-07-02' })).toBe(false)
    // Atrasada: continua em execução até hoje.
    expect(atende({ de: '2026-06-10' }, obra({ dataPrevistaConclusao: '2026-06-01' }))).toBe(true)
    expect(atende({ de: '2026-06-10' }, obra({ status: 'concluida', dataConclusao: '2026-06-01' }))).toBe(false)
  })
})

describe('RN-29: orçamento', () => {
  it('compara orçamento e custo, sem produzir lucro', () => {
    expect(acompanharOrcamento(centavos(1000), centavos(300), centavos(100))).toEqual({ contratado: 1000, orcamento: 300, realizado: 100, diferenca: 200, execucao: 3333 })
    expect(acompanharOrcamento(null, centavos(100), centavos(150))).toMatchObject({ diferenca: -50, execucao: 15_000 })
  })
  it('sem orçamento não há diferença nem percentual', () => {
    expect(acompanharOrcamento(centavos(1000), null, centavos(0))).toMatchObject({ diferenca: null, execucao: null })
    expect(acompanharOrcamento(null, centavos(0), centavos(0))).toMatchObject({ diferenca: 0, execucao: null })
  })
})

describe('ficha', () => {
  const conferir = (mudancas: object, concluida = false) => conferirObra({ ...digitarObra(FICHA), ...mudancas }, HOJE, concluida)

  it('o que foi gravado volta igual depois de passar pelo formulário', () => {
    expect(conferir({})).toEqual({ dados: FICHA, erros: {} })
    expect(digitarObra(FICHA).potenciaWp).toBe('5,85')
  })

  it('lê a potência em kWp e não adivinha o ponto', () => {
    expect(conferir({ potenciaWp: '5,85' }).dados.potenciaWp).toBe(5850)
    expect(conferir({ potenciaWp: '1250' }).dados.potenciaWp).toBe(1_250_000)
    expect(conferir({ potenciaWp: '1.250,5' }).dados.potenciaWp).toBe(1_250_500)
    for (const potenciaWp of ['5.850', '0', '', 'abc', '5,8505']) expect(conferir({ potenciaWp }).erros, potenciaWp).toHaveProperty('potenciaWp')
  })

  it('aponta cada campo que falta', () => {
    const vazia = Object.fromEntries(Object.entries(digitarObra(FICHA)).map(([campo, valor]) => [campo, Array.isArray(valor) ? [] : '']))
    expect(Object.keys(conferir(vazia).erros).sort()).toEqual(['cidade', 'clienteId', 'dataInicio', 'dataPrevistaConclusao', 'nome', 'potenciaWp', 'uf'])
    expect(Object.keys(conferir({ modulos: '1.000', inversores: '0', valorContrato: 'x', dataPrevistaConclusao: '2026-04-01', cep: '123' }).erros).sort())
      .toEqual(['cep', 'dataPrevistaConclusao', 'inversores', 'modulos', 'valorContrato'])
  })

  it('RN-10: valores em centavos, e a conclusão só na obra concluída', () => {
    expect(conferir({ valorContrato: '45.000,50', custoEstimado: '' }).dados).toMatchObject({ valorContrato: 4_500_050, custoEstimado: null })
    expect(conferir({ dataConclusao: '2026-06-01' }).dados.dataConclusao).toBeNull()
    expect(conferir({ dataConclusao: '2026-06-01' }, true).dados.dataConclusao).toBe('2026-06-01')
    expect(conferir({ dataConclusao: '' }, true).erros).toHaveProperty('dataConclusao')
  })
})

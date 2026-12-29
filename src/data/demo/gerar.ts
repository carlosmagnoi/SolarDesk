import { competenciaDe, competenciasDoPeriodo, diasEntre, somarDias, somarMeses } from '@/domain/calculations/datas'
import {
  aplicarPercentual, centavos, milesimos, ratear, somar, somarPor, subtrair, valorDaQuantidade, ZERO,
} from '@/domain/calculations/dinheiro'
import { notaValida } from '@/domain/calculations/notas'
import { ETAPAS } from '@/domain/calculations/obras'
import type {
  ApontamentoMaoDeObra, ApuracaoTributaria, Baixa, CategoriaCusto, Centavos, ChamadoPosObra, Contrato,
  Despesa, DetalhesObra, EventoDaObra, Garantia, ItemNotaFiscal, ItemOrcamento, MovimentoEstoque, NotaFiscal, Obra, PedidoCompra,
  RateioNotaFiscal, TituloFinanceiro,
} from '@/domain/types'
import {
  categoriasCusto, clientes, CUSTO_HORA_EQUIPE, DATA_REFERENCIA, despesasMensais, EMPRESA_ID, equipes, ETAPA_DA_OBRA, fornecedores,
  funcionarios, lotesDeCompra, materiais, type MaterialId, MESES_DE_GARANTIA, PERCENTUAIS_FICTICIOS, PRECO_NOTA, premissasObras,
  type PremissaObra, premissasPosObra, PRIMEIRA_COMPETENCIA,
} from './parametros'

const empresaId = EMPRESA_ID
const ate = DATA_REFERENCIA
const dois = (numero: number) => String(numero).padStart(2, '0')
const obraIdDe = (numero: number) => `obra-${dois(numero)}`
const IDS_MATERIAL = Object.keys(PRECO_NOTA) as MaterialId[]

const custoLiquido = (material: MaterialId) =>
  subtrair(PRECO_NOTA[material], aplicarPercentual(PRECO_NOTA[material], PERCENTUAIS_FICTICIOS.creditoNaEntrada))

function quantidadesPlanejadas(modulos: number): Record<MaterialId, number> {
  return {
    'mat-modulo': modulos,
    'mat-inversor': Math.ceil((modulos * 585) / 12_500),
    'mat-estrutura': Math.ceil(modulos / 4),
    'mat-cabo': modulos * 6,
    'mat-quadro': Math.ceil(modulos / 40),
  }
}

/** Complementos sofrem desvio; módulos e inversores seguem o projeto. */
function quantidadeConsumida(premissa: PremissaObra, material: MaterialId): number {
  const planejada = quantidadesPlanejadas(premissa.modulos)[material]
  return material === 'mat-estrutura' || material === 'mat-cabo'
    ? Math.round((planejada * premissa.desvio.complementos) / 100)
    : planejada
}

const HORAS_POR_MODULO_MILESIMOS = 1100

/**
 * Gera os documentos a partir das premissas. É determinístico: não usa relógio nem números
 * aleatórios. Nenhum indicador é produzido aqui; todos são calculados a partir dos documentos.
 */
export function gerarDadosDemonstrativos() {
  const obras: Obra[] = []
  const contratos: Contrato[] = []
  const fichasDeObra: Record<string, DetalhesObra> = {}
  const historicoDeObra: Record<string, EventoDaObra[]> = {}
  const orcamento: ItemOrcamento[] = []
  const pedidos: PedidoCompra[] = []
  const movimentos: MovimentoEstoque[] = []
  const apontamentos: ApontamentoMaoDeObra[] = []
  const despesas: Despesa[] = []
  const notas: NotaFiscal[] = []
  const titulos: TituloFinanceiro[] = []
  const apuracoes: ApuracaoTributaria[] = []

  const baixaEm = (data: string, valor: Centavos): Baixa[] => (data <= ate ? [{ data, valor }] : [])
  const lancarTitulo = (
    tipo: TituloFinanceiro['tipo'],
    origem: TituloFinanceiro['origem'],
    descricao: string,
    parcela: number,
    valor: Centavos,
    vencimento: string,
    baixas = baixaEm(vencimento, valor),
  ) => {
    if (valor === 0) return
    titulos.push({
      id: `tit-${origem.id}-${parcela}`, empresaId, tipo, origem, descricao, parcela, valor, vencimento, baixas,
    })
  }

  // Obras, contratos, orçamento, pedidos e execução.
  let numeroSaida = 1000
  for (const premissa of premissasObras) {
    const { numero, inicio, semanas, desvio, status } = premissa
    const obraId = obraIdDe(numero)
    const codigo = `OB-${inicio.slice(0, 4)}-${String(numero).padStart(3, '0')}`
    const dias = semanas * 7
    const fim = somarDias(inicio, dias)
    const potenciaWp = premissa.modulos * 585
    const valorContrato = centavos(potenciaWp * premissa.precoWp)
    const concluida = status === 'concluida'

    obras.push({
      id: obraId, empresaId, codigo, nome: premissa.nome, clienteId: premissa.clienteId,
      contratoId: `con-${dois(numero)}`, status, potenciaWp,
      etapa: concluida ? 'concluida' : ETAPA_DA_OBRA[numero]!, situacao: 'ativa', arquivada: false,
      cidade: clientes.find((cliente) => cliente.id === premissa.clienteId)?.cidade ?? '',
      uf: clientes.find((cliente) => cliente.id === premissa.clienteId)?.uf ?? '',
      dataInicio: inicio, dataPrevistaConclusao: fim, dataConclusao: concluida ? fim : null,
    })
    const dataAssinatura = somarDias(inicio, status === 'planejada' ? -55 : -20)
    contratos.push({
      id: `con-${dois(numero)}`, empresaId, numero: `CT-${dataAssinatura.slice(0, 4)}-${String(numero).padStart(3, '0')}`,
      clienteId: premissa.clienteId, obraId, valor: valorContrato, dataAssinatura,
      status: concluida ? 'encerrado' : 'vigente',
    })

    const planejadas = quantidadesPlanejadas(premissa.modulos)
    const custoHora = CUSTO_HORA_EQUIPE[premissa.equipeId]
    const horasPlanejadas = premissa.modulos * HORAS_POR_MODULO_MILESIMOS
    const servicos = aplicarPercentual(valorContrato, PERCENTUAIS_FICTICIOS.orcamentoServicos)
    const logistica = aplicarPercentual(valorContrato, PERCENTUAIS_FICTICIOS.orcamentoLogistica)
    const custoMateriais = somarPor(IDS_MATERIAL, (material) =>
      valorDaQuantidade(milesimos(planejadas[material] * 1000), custoLiquido(material)),
    )
    const previstos: [CategoriaCusto, Centavos][] = [
      ['materiais', custoMateriais],
      ['mao_de_obra', valorDaQuantidade(milesimos(horasPlanejadas), custoHora)],
      ['servicos_terceiros', servicos],
      ['logistica', logistica],
      ['pos_obra', aplicarPercentual(valorContrato, PERCENTUAIS_FICTICIOS.orcamentoPosObra)],
    ]
    for (const [categoria, valorPrevisto] of previstos) {
      orcamento.push({ id: `orc-${dois(numero)}-${categoria}`, empresaId, obraId, categoria, valorPrevisto })
    }

    const noSolo = premissa.nome.includes('solo') || premissa.nome.includes('irrigação')
    const { cidade, uf, etapa, clienteId } = obras.at(-1)!
    const naObra = funcionarios.filter((pessoa) => pessoa.id !== 'fun-04')
    fichasDeObra[obraId] = {
      motivo: '',
      pessoas: naObra.map(({ id, nome, funcao }) => ({ id, nome, funcao })),
      ficha: {
        nome: premissa.nome, clienteId, cep: '', endereco: '', cidade, uf, responsavelTecnicoId: 'fun-01', responsavelComercialId: '',
        equipe: naObra.map((pessoa) => pessoa.id), potenciaWp, modulos: premissa.modulos,
        inversorModelo: 'Inversor string 10 kW', inversores: planejadas['mat-inversor'],
        estrutura: noSolo ? 'solo' : 'mini_trilho', telhado: noSolo ? 'sem_telhado' : premissa.equipeId === 'eq-02' ? 'metalico' : 'ceramico',
        valorContrato, custoEstimado: somar(previstos.map(([, valorPrevisto]) => valorPrevisto)),
        dataInicio: inicio, dataPrevistaConclusao: fim, dataConclusao: concluida ? fim : null, observacoes: '',
      },
    }
    // As etapas vencidas se distribuem por igual entre a assinatura e a conclusão, ou a data de referência.
    const vencidas = ETAPAS.slice(0, ETAPAS.indexOf(etapa) + 1)
    const intervalo = diasEntre(dataAssinatura, concluida ? fim : ate)
    historicoDeObra[obraId] = vencidas.map((para, indice): EventoDaObra => {
      const passo = concluida ? vencidas.length - 1 : vencidas.length
      const base = { id: `his-${dois(numero)}-${indice}`, em: `${somarDias(dataAssinatura, Math.floor((intervalo * indice) / passo))}T12:00:00Z`, autor: 'Pessoa fictícia' }
      return indice === 0 ? { ...base, tipo: 'criacao', para } : { ...base, tipo: 'etapa', de: vencidas[indice - 1]!, para }
    }).reverse()

    const pedidoMateriais = `ped-${dois(numero)}-mat`
    const pedidoServicos = `ped-${dois(numero)}-srv`
    const statusPedido = concluida ? 'encerrado' : status === 'planejada' ? 'rascunho' : 'aprovado'
    const dataPedido = status === 'planejada' ? '2026-11-24' : somarDias(inicio, -12)
    pedidos.push(
      {
        id: pedidoMateriais, empresaId, numero: `PC-${String(numero * 2 - 1).padStart(4, '0')}`,
        fornecedorId: numero % 2 ? 'for-01' : 'for-02', obraId, categoria: 'materiais',
        data: dataPedido, valor: custoMateriais, status: statusPedido,
      },
      {
        id: pedidoServicos, empresaId, numero: `PC-${String(numero * 2).padStart(4, '0')}`,
        fornecedorId: 'for-03', obraId, categoria: 'servicos_terceiros',
        data: dataPedido, valor: servicos, status: statusPedido,
      },
    )
    if (status === 'planejada') continue

    const marco = (percentual: number) => somarDias(inicio, Math.round((dias * percentual) / 100))

    for (const material of IDS_MATERIAL) {
      ratear(centavos(quantidadeConsumida(premissa, material)), [40, 40, 20]).forEach((quantidade, etapa) => {
        const data = marco([15, 45, 75][etapa]!)
        if (quantidade === 0 || data > ate) return
        movimentos.push({
          id: `mov-${dois(numero)}-${material}-${etapa + 1}`, empresaId, materialId: material, tipo: 'saida_obra',
          data, quantidade: milesimos(quantidade * 1000), custoUnitario: custoLiquido(material),
          obraId, pedidoId: pedidoMateriais, notaFiscalId: null,
        })
      })
    }

    const horasReais = Math.round((horasPlanejadas * desvio.horas) / 100)
    ratear(centavos(horasReais), Array.from({ length: semanas }, () => 1)).forEach((horas, semana) => {
      const data = somarDias(inicio, semana * 7 + 4)
      if (data > ate) return
      apontamentos.push({
        id: `apt-${dois(numero)}-${dois(semana + 1)}`, empresaId, equipeId: premissa.equipeId, obraId, data,
        horas: milesimos(horas), custoHora,
      })
    })

    const servicosReais = centavos(Math.round((servicos * desvio.servicos) / 100))
    ratear(servicosReais, [1, 1]).forEach((valor, etapa) => {
      const data = marco([25, 90][etapa]!)
      if (data > ate) return
      despesas.push({
        id: `des-${dois(numero)}-srv-${etapa + 1}`, empresaId, categoria: 'servicos_terceiros', data, valor,
        descricao: `${etapa ? 'Homologação' : 'Projeto executivo'} — ${codigo}`, obraId, pedidoId: pedidoServicos,
      })
    })
    if (marco(10) <= ate) {
      despesas.push({
        id: `des-${dois(numero)}-log`, empresaId, categoria: 'logistica', data: marco(10), valor: logistica,
        descricao: `Frete e içamento — ${codigo}`, obraId, pedidoId: null,
      })
    }

    // Faturamento por marcos do contrato: 30%, 40% e 30%.
    ratear(valorContrato, [30, 40, 30]).forEach((valor, etapa) => {
      const emissao = marco([0, 45, 100][etapa]!)
      if (emissao > ate) return
      const emitir = (situacao: NotaFiscal['situacao']) => {
        numeroSaida += 1
        const descricao = ['Sinal e mobilização', 'Entrega de equipamentos', 'Conclusão e comissionamento'][etapa]!
        const nota: NotaFiscal = {
          id: `nfs-${numeroSaida}`, empresaId, tipo: 'saida', serie: 'D', numero: String(numeroSaida), emissao,
          fornecedorId: null, clienteId: premissa.clienteId, situacao, statusValidacao: 'validada',
          observacaoValidacao: situacao === 'cancelada' ? 'Cancelada e substituída pela nota seguinte.' : null,
          itens: [{ descricao: `${descricao} — ${codigo}`, materialId: null, quantidade: milesimos(1000), valorUnitario: valor, valorTotal: valor }],
          rateios: [{ obraId, valor }], valorTotal: valor,
          tributosDestacados: aplicarPercentual(valor, PERCENTUAIS_FICTICIOS.tributosSobreReceita),
          tributosRecuperaveis: ZERO,
        }
        notas.push(nota)
        return nota
      }
      if (numero === 8 && etapa === 1) emitir('cancelada')
      const nota = emitir('autorizada')
      const vencimento = somarDias(emissao, 30)
      const atraso = [0, 2, 0, 5][(numero + etapa) % 4]!
      const recebimento = somarDias(vencimento, atraso)
      // Duas pendências de clientes: uma parcial (obra 12) e uma integral (obra 14).
      const baixas =
        numero === 12 && etapa === 2 ? baixaEm(vencimento, ratear(valor, [1, 1])[0]!)
        : numero === 14 && etapa === 0 ? []
        : baixaEm(recebimento, valor)
      lancarTitulo('receber', { tipo: 'nota_fiscal', id: nota.id }, `Nota ${nota.numero} — ${premissa.nome}`, 1, valor, vencimento, baixas)
    })
  }

  // Notas de entrada: compra por lote, com uma reserva que fica no estoque geral.
  const registrarEntrada = (
    id: string,
    numero: string,
    dados: Pick<NotaFiscal, 'emissao' | 'fornecedorId' | 'statusValidacao' | 'observacaoValidacao' | 'itens' | 'rateios'>,
  ) => {
    const valorTotal = somarPor(dados.itens, (item) => item.valorTotal)
    const nota: NotaFiscal = {
      id, empresaId, tipo: 'entrada', serie: 'D', numero, clienteId: null, situacao: 'autorizada',
      valorTotal, tributosDestacados: ZERO,
      // Crédito por unidade, para que o custo líquido do estoque feche com a nota.
      tributosRecuperaveis: somarPor(dados.itens, (item) =>
        valorDaQuantidade(item.quantidade, aplicarPercentual(item.valorUnitario, PERCENTUAIS_FICTICIOS.creditoNaEntrada)),
      ),
      ...dados,
    }
    notas.push(nota)
    if (nota.statusValidacao !== 'validada') return
    nota.itens.forEach((item, indice) => {
      if (!item.materialId) return
      movimentos.push({
        id: `mov-${id}-${indice + 1}`, empresaId, materialId: item.materialId, tipo: 'entrada', data: nota.emissao,
        quantidade: item.quantidade, custoUnitario: custoLiquido(item.materialId as MaterialId),
        obraId: null, pedidoId: null, notaFiscalId: id,
      })
    })
    ratear(valorTotal, [1, 1]).forEach((valor, parcela) => {
      lancarTitulo('pagar', { tipo: 'nota_fiscal', id }, `Nota ${numero} — materiais`, parcela + 1, valor, somarDias(nota.emissao, 28 * (parcela + 1)))
    })
  }

  const itemDe = (material: MaterialId, quantidade: number): ItemNotaFiscal => ({
    descricao: materiais.find((item) => item.id === material)?.descricao ?? material,
    materialId: material, quantidade: milesimos(quantidade * 1000), valorUnitario: PRECO_NOTA[material],
    valorTotal: valorDaQuantidade(milesimos(quantidade * 1000), PRECO_NOTA[material]),
  })

  lotesDeCompra.forEach((lote, indice) => {
    const doLote = premissasObras.filter((premissa) => lote.includes(premissa.numero))
    const reserva = (material: MaterialId, total: number) =>
      material === 'mat-cabo' || material === 'mat-estrutura' ? Math.ceil((total * 14) / 100) : 0
    const itens = IDS_MATERIAL.map((material) => {
      const total = doLote.reduce((soma, premissa) => soma + quantidadesPlanejadas(premissa.modulos)[material], 0)
      return itemDe(material, total + reserva(material, total))
    })
    const rateios: RateioNotaFiscal[] = doLote.map((premissa) => ({
      obraId: obraIdDe(premissa.numero),
      valor: somarPor(IDS_MATERIAL, (material) =>
        valorDaQuantidade(milesimos(quantidadesPlanejadas(premissa.modulos)[material] * 1000), PRECO_NOTA[material]),
      ),
    }))
    const total = somarPor(itens, (item) => item.valorTotal)
    rateios.push({ obraId: null, valor: subtrair(total, ...rateios.map((rateio) => rateio.valor)) })
    registrarEntrada(`nfe-${dois(indice + 1)}`, String(5001 + indice), {
      emissao: somarDias(doLote[0]!.inicio, -3), fornecedorId: indice % 2 ? 'for-02' : 'for-01',
      statusValidacao: 'validada', observacaoValidacao: null, itens, rateios,
    })
  })

  // Notas ainda não validadas: aparecem na central fiscal, mas não alimentam o sistema (RN-15).
  const semClasse = (descricao: string, quantidade: number, unitario: number): ItemNotaFiscal => ({
    descricao, materialId: null, quantidade: milesimos(quantidade * 1000), valorUnitario: centavos(unitario),
    valorTotal: valorDaQuantidade(milesimos(quantidade * 1000), centavos(unitario)),
  })
  const paraEstoque = (itens: ItemNotaFiscal[]): RateioNotaFiscal[] => [
    { obraId: null, valor: somarPor(itens, (item) => item.valorTotal) },
  ]
  const ferragens = [semClasse('Parafuso autobrocante inox (caixa)', 12, 8_450), semClasse('Vedação para telhado metálico', 40, 1_290)]
  registrarEntrada('nfe-11', '7311', {
    emissao: '2026-11-18', fornecedorId: 'for-04', statusValidacao: 'divergente', itens: ferragens, rateios: paraEstoque(ferragens),
    observacaoValidacao: 'Não há pedido de compra correspondente.',
  })
  const complemento = [itemDe('mat-cabo', 300), semClasse('Conector MC4 (par)', 60, 1_480)]
  registrarEntrada('nfe-12', '7340', {
    emissao: '2026-11-24', fornecedorId: 'for-01', statusValidacao: 'em_conferencia', itens: complemento,
    rateios: ratear(somarPor(complemento, (item) => item.valorTotal), [60, 40]).map((valor, indice) => ({
      obraId: obraIdDe([14, 15][indice]!), valor,
    })),
    observacaoValidacao: 'Há produto sem classificação.',
  })
  const quadros = [itemDe('mat-quadro', 2)]
  registrarEntrada('nfe-13', '7352', {
    emissao: '2026-11-27', fornecedorId: 'for-02', statusValidacao: 'pendente', itens: quadros, rateios: paraEstoque(quadros),
    observacaoValidacao: null,
  })

  // Despesas operacionais.
  const competencias = competenciasDoPeriodo({ inicio: `${PRIMEIRA_COMPETENCIA}-01`, fim: ate })
  competencias.forEach((competencia, mes) => {
    despesasMensais.forEach((modelo, indice) => {
      despesas.push({
        id: `des-op-${competencia}-${indice + 1}`, empresaId, descricao: modelo.descricao, categoria: modelo.categoria,
        data: `${competencia}-${dois(20 + indice)}`, obraId: null, pedidoId: null,
        valor: centavos((modelo.base + modelo.variacao[mes % modelo.variacao.length]!) * 100),
      })
    })
  })

  // Pós-obra: o custo pertence à obra original (RN-05).
  const chamados: ChamadoPosObra[] = premissasPosObra.map((premissa, indice) => ({
    id: `cha-${dois(indice + 1)}`, empresaId, obraId: obraIdDe(premissa.obra), tipo: premissa.tipo,
    descricao: premissa.descricao, abertura: premissa.abertura, status: premissa.status,
    custos: premissa.custos.map(([descricao, data, valor], custo) => ({
      id: `cha-${dois(indice + 1)}-c${custo + 1}`, descricao, data, valor: centavos(valor * 100),
    })),
  }))

  const garantias: Garantia[] = obras.flatMap(({ id: obraId, dataConclusao }) =>
    dataConclusao === null
      ? []
      : (['instalacao', 'inversor'] as const).map((cobertura) => ({
          id: `gar-${obraId}-${cobertura}`, empresaId, obraId, cobertura, inicio: dataConclusao,
          fim: `${somarMeses(competenciaDe(dataConclusao), MESES_DE_GARANTIA[cobertura])}${dataConclusao.slice(7)}`,
        })),
  )

  // Títulos a pagar das demais origens.
  for (const despesa of despesas) {
    lancarTitulo('pagar', { tipo: 'despesa', id: despesa.id }, despesa.descricao, 1, despesa.valor, somarDias(despesa.data, 10))
  }
  for (const custo of chamados.flatMap((chamado) => chamado.custos)) {
    lancarTitulo('pagar', { tipo: 'chamado', id: custo.id }, custo.descricao, 1, custo.valor, somarDias(custo.data, 15))
  }
  for (const competencia of competencias) {
    const folha = somar(
      apontamentos
        .filter((item) => competenciaDe(item.data) === competencia)
        .map((item) => valorDaQuantidade(item.horas, item.custoHora)),
    )
    lancarTitulo('pagar', { tipo: 'folha', id: `folha-${competencia}` }, `Equipes de obra — ${competencia}`, 1, folha, `${somarMeses(competencia, 1)}-05`)
  }

  // Apurações: registros fictícios que, no sistema real, virão da contabilidade.
  let creditoAcumulado = 0
  for (const competencia of competencias) {
    const doMes = notas.filter((nota) => notaValida(nota) && competenciaDe(nota.emissao) === competencia)
    const saidas = doMes.filter((nota) => nota.tipo === 'saida')
    const debitos = somarPor(saidas, (nota) => nota.tributosDestacados)
    creditoAcumulado += somarPor(
      doMes.filter((nota) => nota.tipo === 'entrada' && nota.statusValidacao === 'validada'),
      (nota) => nota.tributosRecuperaveis,
    )
    const creditos = centavos(Math.min(debitos, creditoAcumulado))
    creditoAcumulado -= creditos
    const sobreResultado = aplicarPercentual(
      somarPor(saidas, (nota) => nota.valorTotal),
      PERCENTUAIS_FICTICIOS.tributosSobreResultado,
    )
    apuracoes.push(
      { id: `apu-${competencia}-receita`, empresaId, competencia, incidencia: 'receita', descricao: 'Tributos sobre a receita', debitos, creditos, devido: subtrair(debitos, creditos) },
      { id: `apu-${competencia}-resultado`, empresaId, competencia, incidencia: 'resultado', descricao: 'Tributos sobre o resultado', debitos: sobreResultado, creditos: ZERO, devido: sobreResultado },
    )
  }
  for (const apuracao of apuracoes) {
    const vencimento = `${somarMeses(apuracao.competencia, 1)}-20`
    // Uma guia paga só em parte, para exercitar "devido" diferente de "pago".
    const parcial = apuracao.id === 'apu-2026-09-resultado'
    lancarTitulo('pagar', { tipo: 'tributo', id: apuracao.id }, `${apuracao.descricao} — ${apuracao.competencia}`, 1, apuracao.devido, vencimento,
      baixaEm(vencimento, parcial ? ratear(apuracao.devido, [1, 1])[0]! : apuracao.devido))
  }

  return {
    clientes, contratos, obras, orcamento, fornecedores, pedidos, materiais, movimentos, equipes,
    apontamentos, despesas, notas, titulos, apuracoes, chamados, garantias, funcionarios, categoriasCusto,
    fichasDeObra, historicoDeObra,
  }
}

export type DadosDemonstrativos = ReturnType<typeof gerarDadosDemonstrativos>

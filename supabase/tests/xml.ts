import type { Linha } from './banco'

const reais = (centavos: unknown) => (Number(centavos) / 100).toFixed(2)
const tag = (nome: string, valor: unknown) => (valor === null || valor === undefined ? '' : `<${nome}>${String(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</${nome}>`)
const dinheiro = (nome: string, valor: unknown) => (valor === null || valor === undefined ? '' : tag(nome, reais(valor)))
const participante = (nome: string, endereco: string, dados: Linha) => {
  const documento = String(dados.documento)
  return `<${nome}>${tag(documento.length === 11 ? 'CPF' : 'CNPJ', documento)}${tag('xNome', dados.nome)}${tag('xFant', dados.nome_fantasia)}<${endereco}>${tag('xMun', dados.municipio)}${tag('UF', dados.uf)}${tag('CEP', dados.cep)}</${endereco}>${tag('IE', dados.inscricao_estadual)}</${nome}>`
}
/** Só os tributos que os testes do banco usam. A leitura completa é provada nos testes da API e na integração. */
const TRIBUTOS: Record<string, (valor: unknown) => string> = {
  icms: (valor) => `<ICMS><ICMS00>${dinheiro('vICMS', valor)}</ICMS00></ICMS>`,
  ipi: (valor) => `<IPI><IPITrib>${dinheiro('vIPI', valor)}</IPITrib></IPI>`,
}
const TOTAIS: Record<string, string> = { icms: 'vICMS', ipi: 'vIPI' }

/** NF-e fictícia com exatamente o conteúdo que a API enviaria ao banco. */
export function xmlDaNota(nota: Linha, itens: Linha[], tributos: Linha[] = []) {
  const produtos = itens.map((item) => `<det nItem="${String(item.numero)}"><prod>${tag('cProd', item.codigo)}${tag('xProd', item.descricao)}${tag('NCM', item.ncm)}${tag('CEST', item.cest)}${tag('CFOP', item.cfop)}`
    + `${tag('uCom', item.unidade)}${tag('qCom', item.quantidade)}${tag('vUnCom', item.valor_unitario)}${dinheiro('vProd', item.valor_total)}${dinheiro('vFrete', item.valor_frete)}${dinheiro('vSeg', item.valor_seguro)}`
    + `${dinheiro('vDesc', item.valor_desconto)}${dinheiro('vOutro', item.valor_outras)}${tag('indTot', item.compoe_total ? 1 : 0)}</prod><imposto>`
    + `${tributos.filter((tributo) => tributo.item === item.numero).map((tributo) => TRIBUTOS[String(tributo.tributo)]?.(tributo.valor) ?? '').join('')}</imposto></det>`)
  const totais = tributos.filter((tributo) => (tributo.item ?? null) === null).map((tributo) => dinheiro(TOTAIS[String(tributo.tributo)]!, tributo.valor)).join('')
  const corpo = `<NFe><infNFe versao="4.00" Id="NFe${String(nota.chave)}"><ide>${tag('natOp', nota.natureza_operacao)}${tag('serie', nota.serie)}${tag('nNF', nota.numero)}${tag('dhEmi', nota.emitida_em)}`
    + `${tag('tpNF', nota.tipo_operacao === 'saida' ? 1 : 0)}${tag('tpAmb', nota.ambiente === 'producao' ? 1 : 2)}${tag('finNFe', nota.finalidade)}</ide>${participante('emit', 'enderEmit', nota.emitente as Linha)}`
    + `${nota.destinatario ? participante('dest', 'enderDest', nota.destinatario as Linha) : ''}${produtos.join('')}<total><ICMSTot>${dinheiro('vProd', nota.valor_produtos)}${dinheiro('vFrete', nota.valor_frete)}`
    + `${dinheiro('vSeg', nota.valor_seguro)}${dinheiro('vDesc', nota.valor_desconto)}${dinheiro('vOutro', nota.valor_outras)}${totais}${dinheiro('vNF', nota.valor_total)}</ICMSTot>${dinheiro('vNFTot', nota.valor_total_reforma)}</total></infNFe></NFe>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">${corpo}${nota.protocolo ? `<protNFe><infProt>${tag('chNFe', nota.chave)}${tag('nProt', nota.protocolo)}</infProt></protNFe>` : ''}</nfeProc>`
}

import { valorSemCusto } from '@/domain/calculations/custos'
import { ultimosMeses } from '@/domain/calculations/datas'
import { milesimos, somarPor, subtrair, valorDaQuantidade } from '@/domain/calculations/dinheiro'
import { estoqueBaixo, posicaoDoMaterial } from '@/domain/calculations/estoque'
import { posicaoEmAberto, saldoEmAberto, situacaoDoTitulo, totalBaixado } from '@/domain/calculations/financeiro'
import { impostosDevidos } from '@/domain/calculations/resultado'
import type { Repositorios } from '@/repositories/contratos'
import { carregarLancamentos, indexar } from './base'

/** Leituras simples dos módulos que ainda não têm operação própria. */
export function criarServicoConsultas(repositorios: Repositorios) {
  return {
    async clientes() {
      const [clientes, contratos] = await Promise.all([
        repositorios.clientes.listar(),
        repositorios.contratos.listar(),
      ])
      const linhas = clientes.map((cliente) => {
        const doCliente = contratos.filter(
          (contrato) => contrato.clienteId === cliente.id && contrato.status !== 'cancelado',
        )
        return { cliente, contratos: doCliente.length, valor: somarPor(doCliente, (contrato) => contrato.valor) }
      })
      return { linhas, recorrentes: linhas.filter((linha) => linha.contratos > 1).length }
    },

    async contratos() {
      const [contratos, clientes, obras] = await Promise.all([
        repositorios.contratos.listar(),
        repositorios.clientes.listar(),
        repositorios.obras.listar(),
      ])
      const cliente = indexar(clientes, 'Cliente')
      const obra = indexar(obras, 'Obra')
      const vigentes = contratos.filter((contrato) => contrato.status === 'vigente')
      return {
        linhas: contratos
          .map((contrato) => ({
            contrato,
            cliente: cliente(contrato.clienteId),
            obra: obra(contrato.obraId),
          }))
          .sort((a, b) => b.contrato.dataAssinatura.localeCompare(a.contrato.dataAssinatura)),
        valorTotal: somarPor(contratos, (contrato) => contrato.valor),
        valorVigente: somarPor(vigentes, (contrato) => contrato.valor),
        vigentes: vigentes.length,
      }
    },

    async estoque() {
      const [materiais, movimentos] = await Promise.all([
        repositorios.materiais.listar(),
        repositorios.movimentos.listar(),
      ])
      const linhas = materiais.map((material) => {
        const posicao = posicaoDoMaterial(material.id, movimentos)
        return { material, posicao, baixo: estoqueBaixo(material, posicao) }
      })
      const valorDe = (tipo: 'entrada' | 'saida_obra' | 'devolucao_obra') =>
        somarPor(
          movimentos.filter((movimento) => movimento.tipo === tipo),
          (movimento) => valorDaQuantidade(movimento.quantidade, movimento.custoUnitario),
        )
      return {
        linhas,
        comprado: valorDe('entrada'),
        consumido: subtrair(valorDe('saida_obra'), valorDe('devolucao_obra')),
        abaixoDoMinimo: linhas.filter((linha) => linha.baixo).length,
        emEstoque: somarPor(linhas, (linha) => linha.posicao.valorEmEstoque),
      }
    },

    async compras() {
      const [pedidos, fornecedores, obras, lancamentos] = await Promise.all([
        repositorios.pedidos.listar(),
        repositorios.fornecedores.listar(),
        repositorios.obras.listar(),
        carregarLancamentos(repositorios),
      ])
      const fornecedor = indexar(fornecedores, 'Fornecedor')
      const obra = indexar(obras, 'Obra')
      const linhas = pedidos
        .map((pedido) => {
          const realizado = somarPor(
            lancamentos.filter((item) => item.pedidoId === pedido.id),
            (item) => item.valor,
          )
          return {
            pedido,
            fornecedor: fornecedor(pedido.fornecedorId),
            obra: pedido.obraId === null ? null : obra(pedido.obraId),
            realizado,
            comprometido: pedido.status === 'aprovado' ? valorSemCusto(pedido, lancamentos) : null,
          }
        })
        .sort((a, b) => b.pedido.data.localeCompare(a.pedido.data))
      return {
        linhas,
        comprometido: somarPor(
          linhas.flatMap((linha) => (linha.comprometido === null ? [] : [linha.comprometido])),
          (valor) => valor,
        ),
        aprovados: linhas.filter((linha) => linha.pedido.status === 'aprovado').length,
        fornecedores: fornecedores.length,
      }
    },

    async maoDeObra() {
      const [apontamentos, equipes, obras] = await Promise.all([
        repositorios.apontamentos.listar(),
        repositorios.equipes.listar(),
        repositorios.obras.listar(),
      ])
      const equipe = indexar(equipes, 'Equipe')
      const custo = (itens: typeof apontamentos) =>
        somarPor(itens, (item) => valorDaQuantidade(item.horas, item.custoHora))
      const horas = (itens: typeof apontamentos) =>
        milesimos(itens.reduce((soma, item) => soma + item.horas, 0))
      const linhas = obras.flatMap((obra) => {
        const daObra = apontamentos.filter((item) => item.obraId === obra.id)
        if (daObra.length === 0) return []
        return [
          {
            obra,
            equipes: [...new Set(daObra.map((item) => equipe(item.equipeId).nome))].join(', '),
            horas: horas(daObra),
            custo: custo(daObra),
          },
        ]
      })
      return { linhas, horas: horas(apontamentos), custo: custo(apontamentos), equipes: equipes.length }
    },

    async financeiro() {
      const [referencia, titulos] = await Promise.all([
        repositorios.dataReferencia(),
        repositorios.titulos.listar(),
      ])
      return {
        linhas: titulos
          .map((titulo) => ({
            titulo,
            saldo: saldoEmAberto(titulo, referencia),
            situacao: situacaoDoTitulo(titulo, referencia),
          }))
          .filter((linha) => linha.situacao !== 'quitado')
          .sort((a, b) => a.titulo.vencimento.localeCompare(b.titulo.vencimento)),
        receber: posicaoEmAberto(titulos, 'receber', referencia),
        pagar: posicaoEmAberto(titulos, 'pagar', referencia),
      }
    },

    async tributario() {
      const [referencia, apuracoes, titulos] = await Promise.all([
        repositorios.dataReferencia(),
        repositorios.apuracoes.listar(),
        repositorios.titulos.listar(),
      ])
      const periodo = ultimosMeses(referencia, 12)
      return {
        linhas: apuracoes
          .map((apuracao) => ({
            apuracao,
            pago: somarPor(
              titulos
                .filter((titulo) => titulo.origem.tipo === 'tributo' && titulo.origem.id === apuracao.id)
                .flatMap((titulo) => titulo.baixas),
              (baixa) => baixa.valor,
            ),
          }))
          .sort((a, b) => b.apuracao.competencia.localeCompare(a.apuracao.competencia)),
        destacado: somarPor(
          apuracoes.filter((apuracao) => apuracao.incidencia === 'receita'),
          (apuracao) => apuracao.debitos,
        ),
        recuperado: somarPor(apuracoes, (apuracao) => apuracao.creditos),
        devido: impostosDevidos(apuracoes, periodo),
        pago: totalBaixado(titulos, 'pagar', periodo, 'tributo'),
      }
    },

    async posObra() {
      const [chamados, obras] = await Promise.all([
        repositorios.chamados.listar(),
        repositorios.obras.listar(),
      ])
      const obra = indexar(obras, 'Obra')
      const linhas = chamados
        .map((chamado) => ({
          chamado,
          obra: obra(chamado.obraId),
          custo: somarPor(chamado.custos, (custo) => custo.valor),
        }))
        .sort((a, b) => b.chamado.abertura.localeCompare(a.chamado.abertura))
      return {
        linhas,
        custo: somarPor(linhas, (linha) => linha.custo),
        abertos: linhas.filter((linha) => linha.chamado.status !== 'resolvido').length,
      }
    },
  }
}

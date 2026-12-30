# Projeto SolarDesk

**SolarDesk — Gestão, Controle e Lucratividade** é um SaaS de gestão para empresas integradoras de energia solar fotovoltaica.

## Problema

Integradoras costumam saber quanto venderam, mas não quanto ganharam em cada obra. Materiais comprados para uma obra são usados em outra, horas de equipe não são apropriadas, garantias consomem margem meses depois da entrega e o imposto pago é confundido com o imposto devido. O resultado aparece tarde e sem explicação.

## Objetivo

Responder, com números rastreáveis até o documento de origem:

1. Onde a empresa ganha dinheiro?
2. Onde perde dinheiro?
3. Quais operações são mais lucrativas?

## Princípio central

**A obra é o centro de custos.** Receitas, materiais, mão de obra, fornecedores, despesas diretas, tributos, garantias e pós-obra convergem para ela. O que não pertence a nenhuma obra é despesa operacional da empresa e aparece separadamente.

## Público

| Perfil | O que precisa ver |
| --- | --- |
| Sócio ou diretor | Resultado, margem, obras que perdem dinheiro |
| Gestor de obras | Previsto, comprometido e realizado por obra |
| Financeiro | Títulos em aberto, vencidos, caixa |
| Compras e estoque | Pedidos, recebimentos, consumo por obra |
| Fiscal ou contador externo | Documentos, tributos por competência |

## Módulos

As rotas valem dentro de cada ambiente: `/demo` para a demonstração e `/empresa/<id>` para uma empresa real.

| Departamento | Módulo | Rota | No celular | Pergunta que responde |
| --- | --- | --- | --- | --- |
| Visão geral | Dashboard | `/` | Início | Como está a empresa? |
| Visão geral | Indicadores e relatórios | `/relatorios` | Mais | Como cada mês contribuiu? |
| Comercial | Clientes | `/clientes` | Mais | Para quem trabalhamos? |
| Comercial | Propostas e contratos | `/comercial` | Mais | O que foi vendido e por quanto? |
| Obras | Obras | `/obras` | Obras | Quanto cada obra custa e rende? |
| Obras | Mão de obra | `/mao-de-obra` | Mais | Quantas horas cada obra consumiu? |
| Obras | Pós-obra e manutenção | `/pos-obra` | Obras | Quanto custam garantia e retrabalho? |
| Suprimentos | Compras e fornecedores | `/compras` | Mais | O que está comprometido e com quem? |
| Suprimentos | Materiais e estoque | `/estoque` | Mais | O que há em estoque e o que foi consumido? |
| Notas fiscais | Notas fiscais | `/notas-fiscais` | Notas | Que documentos sustentam os números? |
| Financeiro | Financeiro | `/financeiro` | Financeiro | O que falta pagar e receber? |
| Financeiro | Tributário | `/tributario` | Financeiro | O que é devido e o que foi pago? |
| Financeiro | Lucratividade | `/lucratividade` | Financeiro | Quais obras e clientes dão lucro? |
| Configurações | Configurações | `/configuracoes` | Mais | Como o sistema se comporta? |

## Escopo das etapas 01 a 08 (atual)

Incluído: documentação, arquitetura, design system, navegação entre os 14 módulos, camada de dados demonstrativa, cálculos testados, dashboard com filtros, central de alertas, estrutura visual da central fiscal, publicação no GitHub Pages, diagnóstico da conexão com o Supabase, banco multiempresa, autenticação, cadastro de empresas, convites, perfis de acesso e cadastros de clientes, fornecedores, mão de obra, materiais e categorias de custo. A fase 2.4 reorganizou a navegação e adaptou as telas ao celular, sem acrescentar operações. A fase 2.5 criou a fundação da API em Python, hoje usada na leitura do XML das notas. Depois vieram as obras (etapa 06), a importação de NF-e (etapa 07) e os pedidos de compra (etapa 08).

Fora do escopo: outros serviços externos, APIs pagas, pagamentos, leitura de PDF e imagem, consulta à SEFAZ, folha de pagamento, orçamento por itens, estoque, horas e demais lançamentos, e qualquer cálculo de tributo com valor legal.

As próximas etapas estão em [ROADMAP.md](./ROADMAP.md).

## Glossário

| Termo | Significado no SolarDesk |
| --- | --- |
| Previsto | Valor orçado para a obra |
| Comprometido | Saldo de pedidos aprovados que ainda não virou custo |
| Realizado | Custo efetivamente incorrido pela obra |
| Aguardando custo | Saldo de pedidos encerrados que ainda não virou custo |
| Assumido | Realizado + comprometido + aguardando custo |
| Faturamento bruto | Notas de saída válidas emitidas no período |
| Receita líquida | Faturamento bruto menos tributos incidentes sobre a receita |
| Recebimento | Dinheiro que entrou, pela data da baixa |
| Resultado líquido gerencial | Receita líquida menos custos, despesas e tributos sobre o resultado. Não substitui a apuração contábil |
| Competência | Mês a que o fato pertence, independentemente do pagamento |
| Baixa | Registro de pagamento ou recebimento, total ou parcial, de um título |
| Rateio | Divisão do valor de um documento entre obras |

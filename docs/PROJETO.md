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

| # | Módulo | Rota | Pergunta que responde |
| --- | --- | --- | --- |
| 1 | Dashboard executivo | `/` | Como está a empresa? |
| 2 | Clientes | `/clientes` | Para quem trabalhamos? |
| 3 | Comercial e contratos | `/comercial` | O que foi vendido e por quanto? |
| 4 | Gestão de obras | `/obras` | Quanto cada obra custa e rende? |
| 5 | Central de notas fiscais | `/notas-fiscais` | Que documentos sustentam os números? |
| 6 | Materiais e estoque | `/estoque` | O que há em estoque e o que foi consumido? |
| 7 | Compras e fornecedores | `/compras` | O que está comprometido e com quem? |
| 8 | Mão de obra e produtividade | `/mao-de-obra` | Quantas horas cada obra consumiu? |
| 9 | Financeiro | `/financeiro` | O que falta pagar e receber? |
| 10 | Gestão tributária | `/tributario` | O que é devido e o que foi pago? |
| 11 | Pós-obra e manutenção | `/pos-obra` | Quanto custam garantia e retrabalho? |
| 12 | Relatórios e inteligência gerencial | `/relatorios` | Que padrões se repetem? |
| 13 | Configurações | `/configuracoes` | Como o sistema se comporta? |

## Escopo da fase 1 (atual)

Incluído: documentação, arquitetura, design system, navegação entre os 13 módulos, camada de dados demonstrativa, cálculos testados, dashboard, estrutura visual da central fiscal e preparação para o GitHub Pages.

Fora do escopo: banco de dados, autenticação, serviços externos, APIs pagas, pagamentos, leitura de XML/PDF/imagem, cadastros editáveis e qualquer cálculo de tributo com valor legal.

As próximas fases estão em [ROADMAP.md](./ROADMAP.md).

## Glossário

| Termo | Significado no SolarDesk |
| --- | --- |
| Previsto | Valor orçado para a obra |
| Comprometido | Saldo de pedidos aprovados que ainda não virou custo |
| Realizado | Custo efetivamente incorrido pela obra |
| Projetado | Realizado + comprometido |
| Faturamento bruto | Notas de saída válidas emitidas no período |
| Receita líquida | Faturamento bruto menos tributos incidentes sobre a receita |
| Recebimento | Dinheiro que entrou, pela data da baixa |
| Resultado líquido gerencial | Receita líquida menos custos, despesas e tributos sobre o resultado. Não substitui a apuração contábil |
| Competência | Mês a que o fato pertence, independentemente do pagamento |
| Baixa | Registro de pagamento ou recebimento, total ou parcial, de um título |
| Rateio | Divisão do valor de um documento entre obras |

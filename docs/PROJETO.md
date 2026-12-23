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

| Departamento | Módulo | Rota | Pergunta que responde |
| --- | --- | --- | --- |
| Visão gerencial | Dashboard | `/` | Como está a empresa? |
| Visão gerencial | Indicadores e relatórios | `/relatorios` | Como cada mês contribuiu? |
| Comercial | Clientes | `/clientes` | Para quem trabalhamos? |
| Comercial | Propostas e contratos | `/comercial` | O que foi vendido e por quanto? |
| Operacional | Obras | `/obras` | Quanto cada obra custa e rende? |
| Operacional | Mão de obra | `/mao-de-obra` | Quantas horas cada obra consumiu? |
| Operacional | Materiais e estoque | `/estoque` | O que há em estoque e o que foi consumido? |
| Operacional | Compras e fornecedores | `/compras` | O que está comprometido e com quem? |
| Operacional | Pós-obra e manutenção | `/pos-obra` | Quanto custam garantia e retrabalho? |
| Financeiro e fiscal | Financeiro | `/financeiro` | O que falta pagar e receber? |
| Financeiro e fiscal | Notas fiscais | `/notas-fiscais` | Que documentos sustentam os números? |
| Financeiro e fiscal | Tributário | `/tributario` | O que é devido e o que foi pago? |
| Financeiro e fiscal | Lucratividade | `/lucratividade` | Quais obras e clientes dão lucro? |
| Administração | Configurações | `/configuracoes` | Como o sistema se comporta? |

## Escopo das fases 1 a 2.3 (atual)

Incluído: documentação, arquitetura, design system, navegação entre os 14 módulos, camada de dados demonstrativa, cálculos testados, dashboard com filtros, central de alertas, estrutura visual da central fiscal, publicação no GitHub Pages, diagnóstico da conexão com o Supabase, banco multiempresa, autenticação, cadastro de empresas, convites, perfis de acesso e cadastros de clientes, fornecedores, mão de obra, materiais e categorias de custo.

Fora do escopo: outros serviços externos, APIs pagas, pagamentos, leitura de XML/PDF/imagem, folha de pagamento, abertura de obras e demais registros operacionais, e qualquer cálculo de tributo com valor legal.

As próximas fases estão em [ROADMAP.md](./ROADMAP.md).

## Glossário

| Termo | Significado no SolarDesk |
| --- | --- |
| Previsto | Valor orçado para a obra |
| Comprometido | Saldo de pedidos aprovados que ainda não virou custo |
| Realizado | Custo efetivamente incorrido pela obra |
| Assumido | Realizado + comprometido |
| Faturamento bruto | Notas de saída válidas emitidas no período |
| Receita líquida | Faturamento bruto menos tributos incidentes sobre a receita |
| Recebimento | Dinheiro que entrou, pela data da baixa |
| Resultado líquido gerencial | Receita líquida menos custos, despesas e tributos sobre o resultado. Não substitui a apuração contábil |
| Competência | Mês a que o fato pertence, independentemente do pagamento |
| Baixa | Registro de pagamento ou recebimento, total ou parcial, de um título |
| Rateio | Divisão do valor de um documento entre obras |

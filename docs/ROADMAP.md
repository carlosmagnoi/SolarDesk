# Roadmap

Cada fase começa somente após aprovação do responsável pelo projeto.

## Fase 1 — Fundação (concluída nesta entrega)

- [x] Documentação e instruções permanentes
- [x] Arquitetura em camadas com repositórios substituíveis
- [x] Design system, temas claro e escuro, navegação dos 13 módulos
- [x] Cálculos financeiros testados e dados demonstrativos conciliados
- [x] Dashboard executivo
- [x] Estrutura visual da central fiscal
- [x] Workflow de publicação no GitHub Pages
- [ ] Primeira publicação no GitHub Pages (depende da configuração do repositório)

## Fase 2 — Dados reais e acesso

- Supabase: esquema, migrações, Row Level Security por empresa
- Autenticação e perfis de acesso
- Implementação de `repositories/supabase`
- Trilha de auditoria e estornos
- Cadastros de clientes, fornecedores, materiais e equipes

## Fase 3 — Operação da obra

- Propostas, contratos e aditivos
- Orçamento por obra e controle de versões
- Pedidos de compra, recebimento, estoque com custo médio e inventário
- Apontamento de horas em campo, pelo celular

## Fase 4 — Central fiscal

- Importação de XML de NF-e e NFS-e, com chave de acesso contra duplicidade
- Armazenamento dos arquivos originais
- Conferência, classificação de materiais e rateio assistido
- Leitura de PDF e imagem, sempre com revisão humana
- Integração com compras, estoque, contas a pagar e custos

## Fase 5 — Financeiro e tributário

- Contas a pagar e receber, baixas, conciliação bancária, fluxo de caixa projetado
- Parâmetros tributários com vigência e validação contábil

## Fase 6 — Pós-obra e inteligência

- Chamados, garantias e contratos de manutenção
- Relatórios exportáveis, comparação entre obras, equipes e fornecedores
- Alertas de desvio de orçamento

## Decisões em aberto

| Tema | Pergunta | Quem decide |
| --- | --- | --- |
| Reconhecimento de receita | Por faturamento (atual) ou por avanço da obra? | Direção e contabilidade |
| Despesas operacionais | Ratear entre obras? Por qual critério? | Direção |
| Regime tributário | Quais regimes atender primeiro? | Contabilidade |
| Custo da hora | Quais encargos compõem o custo? | Direção e RH |
| Valoração do estoque | Custo médio móvel ou PEPS? | Contabilidade |
| Hospedagem de produção | GitHub Pages serve só à demonstração. Qual será o ambiente final? | Direção |

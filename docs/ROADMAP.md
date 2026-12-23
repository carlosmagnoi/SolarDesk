# Roadmap

Cada fase começa somente após aprovação do responsável pelo projeto.

## Fase 1 — Fundação (concluída)

- [x] Documentação e instruções permanentes
- [x] Arquitetura em camadas com repositórios substituíveis
- [x] Design system, temas claro e escuro, navegação dos 13 módulos
- [x] Cálculos financeiros testados e dados demonstrativos conciliados
- [x] Dashboard executivo
- [x] Estrutura visual da central fiscal
- [x] Workflow de publicação no GitHub Pages
- [x] Primeira publicação no GitHub Pages

## Fase 1.1 — Consolidação (concluída)

- [x] Menu por departamentos, com 14 módulos e identificação do que está em desenvolvimento
- [x] Dashboard com filtros por período e por obra
- [x] Oito gráficos gerenciais, com tabela equivalente
- [x] Central de alertas (RN-16)
- [x] Indicadores mês a mês e lucratividade por obra e cliente, somente consulta
- [x] Dados demonstrativos com estoque mínimo e garantias
- [x] Recuperação automática quando o navegador guarda uma versão antiga do site

## Fase 2.0 — Conexão com o Supabase (concluída)

- [x] Cliente centralizado, carregado sob demanda
- [x] Variáveis no build do GitHub Actions e `.env.example`
- [x] Validação da configuração e recusa de chave privilegiada
- [x] Diagnóstico em Configurações e no GitHub Actions, sem tabelas
- [x] Contrato e tratamento de erros da fonte remota

## Fase 2.1 — Estrutura do banco multiempresa (concluída)

- [x] Dez tabelas em quatro migrations, com relacionamento restrito à mesma empresa
- [x] Row Level Security, oito perfis e auditoria sem edição
- [x] Leitura dos cadastros pelo Supabase, ainda não ligada à interface
- [x] Testes de integridade, isolamento e permissões
- [x] Tabelas criadas e conferidas no projeto do Supabase ([passo a passo](./BANCO_DE_DADOS.md))

## Fase 2.2 — Autenticação e empresas (aguardando aprovação)

- [x] Cadastro, confirmação de e-mail, login, recuperação de senha e logout
- [x] Cadastro de empresa pela própria pessoa, com dados cadastrais e logotipo (RN-20)
- [x] Convites por e-mail e gestão da equipe (RN-21)
- [x] Seleção de empresa e módulos conforme o perfil
- [x] Dashboard da empresa, zerado e com primeiros passos; demonstração separada em `/demo`
- [x] Testes de fluxo e de isolamento em um Supabase local
- [ ] Arquivos SQL 5 e 6 e configuração da autenticação no projeto real ([passo a passo](./BANCO_DE_DADOS.md#configurar-a-autenticação))
- [ ] Teste com duas contas reais no projeto do Supabase

## Fase 2.3 — Cadastros

- Criação e edição de clientes, fornecedores, materiais e equipes
- Categorias de custo configuráveis
- Consulta da auditoria
- Envio do convite por e-mail
- Estornos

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
- Alertas configuráveis, com aviso por e-mail ou celular

## Decisões em aberto

| Tema | Pergunta | Quem decide |
| --- | --- | --- |
| Reconhecimento de receita | Por faturamento (atual) ou por avanço da obra? | Direção e contabilidade |
| Despesas operacionais | Ratear entre obras? Por qual critério? Hoje o filtro por obra não as mostra (RN-17) | Direção |
| Alertas | 15 dias para contas e 90 para garantias são prazos adequados? | Direção |
| Regime tributário | Quais regimes atender primeiro? | Contabilidade |
| Custo da hora | Quais encargos compõem o custo? | Direção e RH |
| Valoração do estoque | Custo médio móvel ou PEPS? | Contabilidade |
| Limite de empresas | Cinco por pessoa é adequado? O mesmo CNPJ pode ser cadastrado por pessoas diferentes, como hoje? | Direção |
| Custo da hora do funcionário | Gestor de obras e contador devem vê-lo, como hoje? | Direção |
| Auditoria e LGPD | Por quanto tempo guardar? Como atender pedido de exclusão de dados pessoais? | Direção e jurídico |
| Margem de contribuição | É igual ao resultado da obra (RN-09) ou exclui custos fixos, como mão de obra própria? | Direção e contabilidade |
| Hospedagem de produção | GitHub Pages serve só à demonstração. Qual será o ambiente final? | Direção |

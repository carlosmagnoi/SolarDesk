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

## Fase 2.2 — Autenticação e empresas

- [x] Cadastro, confirmação de e-mail, login, recuperação de senha e logout
- [x] Cadastro de empresa pela própria pessoa, com dados cadastrais e logotipo (RN-20)
- [x] Convites por e-mail e gestão da equipe (RN-21)
- [x] Seleção de empresa e módulos conforme o perfil
- [x] Dashboard da empresa, zerado e com primeiros passos; demonstração separada em `/demo`
- [x] Testes de fluxo e de isolamento em um Supabase local
- [x] Arquivos SQL 5 e 6 e configuração da autenticação no projeto real ([passo a passo](./BANCO_DE_DADOS.md#configurar-a-autenticação))
- [ ] Teste com duas contas reais no projeto do Supabase
- [ ] Testes de acesso no projeto real, adiados em 23/12/2026: confirmação da conta usada na "Solar Desk Teste", sessão após recarregar, sair e recuperação de senha

## Fase 2.3 — Cadastros (aguardando aprovação)

- [x] Clientes, com histórico de relacionamento
- [x] Fornecedores, identificados por CNPJ e sem duplicidade (RN-25)
- [x] Mão de obra própria, autônoma e terceirizada, com valores restritos (RN-23)
- [x] Catálogo de materiais, com código em cada fornecedor
- [x] Categorias de custo configuráveis, com 15 iniciais (RN-24)
- [x] Pesquisa, filtros, ordenação, paginação e inativação (RN-22)
- [x] Primeiros passos do dashboard ligados aos cadastros
- [x] Testes pela API e pelo navegador em um Supabase local, com duas empresas
- [x] Arquivo SQL 7 no projeto real ([passo a passo](./BANCO_DE_DADOS.md#como-executar-no-supabase))

Ficaram para depois, por não terem sido pedidos nesta etapa: consulta da auditoria na tela, envio do convite por e-mail e estornos, que dependem dos lançamentos financeiros. A formação de equipes começa na fase 3, com o apontamento de horas.

## Fase 2.4 — Refinamento UX/UI e Mobile First (aguardando aprovação)

Só experiência de uso: sem mudança no banco, nas regras de negócio, nas rotas ou nos perfis, e sem módulo operacional novo.

- [x] Barra inferior no celular: Início, Obras, Notas, Financeiro e Mais
- [x] Página Mais, por categorias e conforme o perfil
- [x] Menu do computador em sete departamentos expansíveis, recolhível
- [x] Dashboard do celular com o essencial primeiro e o restante sob demanda
- [x] Ações rápidas, limitadas ao que já funciona (hoje, só "Novo cliente")
- [x] Ficha da obra, Notas fiscais, Financeiro e Configurações divididos em abas com endereço próprio
- [x] No celular, tabelas em cartões e filtros em painel expansível
- [x] Ícones Lucide com traço único e alvos de toque de 44 px
- [x] Conferência em 360, 390, 430, 768, 1024 e 1440 px, nos dois temas
- [x] [Avaliação para PWA](./PWA.md), sem implementação
- [ ] Teste em aparelhos reais com Android e iOS

## Fase 2.5 — Fundação do backend em Python (aguardando aprovação)

Arquitetura híbrida: React, Supabase e uma API em FastAPI ([BACKEND.md](./BACKEND.md)). Sem mudança no banco, nas telas existentes ou nas regras de negócio.

- [x] API em camadas, versionada em `/api/v1`, com OpenAPI, erros em formato único, logs sem dados pessoais e CORS restrito
- [x] Sessão do Supabase conferida no servidor; consultas em nome da pessoa, com RLS
- [x] Vínculo e permissões conferidos a cada pedido, com teste que compara a matriz com a do banco
- [x] Cálculos monetários com `Decimal`, com os mesmos casos de teste do TypeScript
- [x] Camada única de acesso à API no frontend e teste em Configurações
- [x] Testes de login e isolamento com os serviços do Supabase em contêineres, também no GitHub Actions
- [x] Imagem de contêiner e configuração do Render, no plano gratuito
- [x] API hospedada no Render e ligada ao site por `VITE_API_URL`, em 29/12/2026 ([passo a passo](./BACKEND.md#colocar-a-api-no-ar-render))
- [x] API publicada conferida: recusa de visitante e de token falso, CORS só para o site
- [x] Sessão real aceita pela API, com "Conectado" em **Testar API**, informado pelo responsável em 29/12/2026
- [ ] Isolamento conferido pela API publicada com duas contas reais (hoje só no Supabase local)

As fases 3 a 6 usarão esta API. A leitura de notas fiscais só começa com aprovação.

## Fase 3 — Operação da obra

- Propostas, contratos e aditivos
- Orçamento por obra e controle de versões
- Pedidos de compra, recebimento, estoque com custo médio e inventário
- Equipes e apontamento de horas em campo, pelo celular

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
| Custo da hora | Como salário, encargos e benefícios viram custo da hora na obra? | Direção e RH |
| Valoração do estoque | Custo médio móvel ou PEPS? | Contabilidade |
| Limite de empresas | Cinco por pessoa é adequado? O mesmo CNPJ pode ser cadastrado por pessoas diferentes, como hoje? | Direção |
| Valores de mão de obra | Hoje só direção e financeiro veem (RN-23). Gestor de obras e contador precisam? | Direção |
| Auditoria e LGPD | Por quanto tempo guardar? Como atender pedido de exclusão de dados pessoais? | Direção e jurídico |
| Margem de contribuição | É igual ao resultado da obra (RN-09) ou exclui custos fixos, como mão de obra própria? | Direção e contabilidade |
| Hospedagem da API | O plano gratuito do Render adormece e não serve a clientes. Render pago ou Google Cloud Run em São Paulo? | Direção |
| Hospedagem de produção | GitHub Pages serve só à demonstração. Qual será o ambiente final? | Direção |

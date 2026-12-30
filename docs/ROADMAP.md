# Roadmap

As etapas seguem a numeração definida pelo responsável em 29/12/2026. Cada uma começa somente após a aprovação dele.

| Etapa | Nome | Situação |
| --- | --- | --- |
| 01 | Planejamento | Concluída |
| 02 | Interface | Concluída |
| 03 | Supabase | Concluída, com testes pendentes no projeto real |
| 04 | Cadastros | Concluída |
| 05 | Mobile | Concluída, falta testar em aparelhos reais |
| 06 | Obras | Concluída |
| 07 | Leitor de NF-e por XML | Concluída, falta a primeira nota real |
| 08 | Gestão de compras e fornecedores | **Atual**, aguardando publicação |
| 09 | Gestão de estoque e materiais | A fazer |
| 10 | Apropriação de materiais por obra | A fazer |
| 11 | Gestão financeira e lucratividade | A fazer |
| 12 | Relatórios e indicadores gerenciais | A fazer |
| 13 | Testes, segurança e validação | A fazer |
| 14 | Publicação do MVP | A fazer |

Até 29/12/2026 o projeto usava "fases". Commits e documentos antigos citam essa numeração, por isso ela aparece entre parênteses.

## Etapas 01 e 02 — Planejamento e interface

### Fundação (fase 1)

- [x] Documentação e instruções permanentes
- [x] Arquitetura em camadas com repositórios substituíveis
- [x] Design system, temas claro e escuro, navegação dos 13 módulos
- [x] Cálculos financeiros testados e dados demonstrativos conciliados
- [x] Dashboard executivo
- [x] Estrutura visual da central fiscal
- [x] Workflow de publicação no GitHub Pages
- [x] Primeira publicação no GitHub Pages

### Consolidação (fase 1.1)

- [x] Menu por departamentos, com 14 módulos e identificação do que está em desenvolvimento
- [x] Dashboard com filtros por período e por obra
- [x] Oito gráficos gerenciais, com tabela equivalente
- [x] Central de alertas (RN-16)
- [x] Indicadores mês a mês e lucratividade por obra e cliente, somente consulta
- [x] Dados demonstrativos com estoque mínimo e garantias
- [x] Recuperação automática quando o navegador guarda uma versão antiga do site

## Etapa 03 — Supabase

### Conexão (fase 2.0)

- [x] Cliente centralizado, carregado sob demanda
- [x] Variáveis no build do GitHub Actions e `.env.example`
- [x] Validação da configuração e recusa de chave privilegiada
- [x] Diagnóstico em Configurações e no GitHub Actions, sem tabelas
- [x] Contrato e tratamento de erros da fonte remota

### Banco multiempresa (fase 2.1)

- [x] Dez tabelas em quatro migrations, com relacionamento restrito à mesma empresa
- [x] Row Level Security, oito perfis e auditoria sem edição
- [x] Leitura dos cadastros pelo Supabase, ainda não ligada à interface
- [x] Testes de integridade, isolamento e permissões
- [x] Tabelas criadas e conferidas no projeto do Supabase ([passo a passo](./BANCO_DE_DADOS.md))

### Autenticação e empresas (fase 2.2)

- [x] Cadastro, confirmação de e-mail, login, recuperação de senha e logout
- [x] Cadastro de empresa pela própria pessoa, com dados cadastrais e logotipo (RN-20)
- [x] Convites por e-mail e gestão da equipe (RN-21)
- [x] Seleção de empresa e módulos conforme o perfil
- [x] Dashboard da empresa, zerado e com primeiros passos; demonstração separada em `/demo`
- [x] Testes de fluxo e de isolamento em um Supabase local
- [x] Arquivos SQL 5 e 6 e configuração da autenticação no projeto real ([passo a passo](./BANCO_DE_DADOS.md#configurar-a-autenticação))
- [ ] Teste com duas contas reais no projeto do Supabase
- [ ] Testes de acesso no projeto real, adiados em 23/12/2026: confirmação da conta usada na "Solar Desk Teste", sessão após recarregar, sair e recuperação de senha

### API em Python (fase 2.5)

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

A leitura de PDF e OCR só começa com aprovação.

## Etapa 04 — Cadastros (fase 2.3)

- [x] Clientes, com histórico de relacionamento
- [x] Fornecedores, identificados por CNPJ e sem duplicidade (RN-25)
- [x] Mão de obra própria, autônoma e terceirizada, com valores restritos (RN-23)
- [x] Catálogo de materiais, com código em cada fornecedor
- [x] Categorias de custo configuráveis, com 15 iniciais (RN-24)
- [x] Pesquisa, filtros, ordenação, paginação e inativação (RN-22)
- [x] Primeiros passos do dashboard ligados aos cadastros
- [x] Testes pela API e pelo navegador em um Supabase local, com duas empresas
- [x] Arquivo SQL 7 no projeto real ([passo a passo](./BANCO_DE_DADOS.md#como-executar-no-supabase))

Ficaram para depois, por não terem sido pedidos nesta etapa: consulta da auditoria na tela, envio do convite por e-mail e estornos, que dependem dos lançamentos financeiros. A formação de equipes vem com o apontamento de horas.

## Etapa 05 — Mobile (fase 2.4)

Só experiência de uso: sem mudança no banco, nas regras de negócio, nas rotas ou nos perfis, e sem módulo operacional novo.

- [x] Barra inferior no celular: Início, Obras, Notas, Financeiro e Mais
- [x] Página Mais, por categorias e conforme o perfil
- [x] Menu do computador em sete departamentos expansíveis, recolhível
- [x] Dashboard do celular com o essencial primeiro e o restante sob demanda
- [x] Ações rápidas, limitadas ao que já funciona
- [x] Ficha da obra, Notas fiscais, Financeiro e Configurações divididos em abas com endereço próprio
- [x] No celular, tabelas em cartões e filtros em painel expansível
- [x] Ícones Lucide com traço único e alvos de toque de 44 px
- [x] Conferência em 360, 390, 430, 768, 1024 e 1440 px, nos dois temas
- [x] [Avaliação para PWA](./PWA.md), sem implementação
- [ ] Teste em aparelhos reais com Android e iOS

## Etapa 06 — Obras (fase 3.1)

- [x] Cadastro, edição, consulta e arquivamento, com código automático (RN-01, RN-27)
- [x] Nove etapas, com suspensão, cancelamento e histórico (RN-26)
- [x] Lista, cards e Kanban, com filtros por cliente, período e situação
- [x] Página da obra em 11 áreas; o que depende de módulo futuro diz "Ainda não implementado"
- [x] Contrato, orçamento, custos registrados, diferença e percentual de execução, sem chamar de lucro (RN-28, RN-29)
- [x] Testes de RLS por perfil e entre empresas, e fluxo no navegador com o Supabase em contêineres
- [x] Conferência em 360, 390, 430, 768, 1024 e 1440 px, nos dois temas
- [x] Arquivo SQL 8 executado no projeto real em 29/12/2026 ([passo a passo](./BANCO_DE_DADOS.md#como-executar-no-supabase))
- [x] Na empresa real: criação com código automático, avanço, suspensão com motivo, retomada e histórico
- [x] Na empresa real: lista, cards e Kanban, também no celular

## Etapa 07 — Leitor de NF-e por XML (fase 4.1)

Antecipada pelo responsável em 29/12/2026. Só documenta a compra: não movimenta estoque, contas ou custos (RN-30).

- [x] Leitura da NF-e modelo 55, leiaute 4.00, com ou sem protocolo, incluindo IBS, CBS e IS
- [x] Recusa de DTD, entidades externas, arquivo acima de 1 MB e chave incoerente
- [x] Prévia, avisos, fornecedor pelo documento, destinação e vínculo opcional com obra
- [x] Gravação em uma só transação, com o XML original e sem duplicidade, mesmo em pedidos simultâneos
- [x] Lista com pesquisa e filtros, página da nota e histórico de importações
- [x] Validação com XML fictícios em um Supabase local, com duas empresas, no celular e no computador
- [x] Arquivo SQL 9 executado no projeto real em 29/12/2026, informado pelo responsável ([passo a passo](./BANCO_DE_DADOS.md#como-executar-no-supabase))
- [x] Site e API publicados na versão nova em 29/12/2026
- [x] No sistema publicado, empresa de teste e NF-e fictícia: arquivo inválido recusado, totais da prévia corretos, nota gravada com fornecedor e destinação, segundo envio marcado como "Já importada" e as três tentativas no histórico
- [x] No sistema publicado: tributos da nota fictícia 9001 conferidos pelo responsável
- [ ] No sistema publicado: itens da prévia, que o responsável não chegou a mencionar
- [ ] Primeira importação com um XML real, na empresa real
- [ ] Atualização automática da API no Render: configurada como "On Commit" em 29/12/2026, ainda não confirmada. A primeira prova é a publicação da etapa 08, que muda a API ([detalhes](./BACKEND.md#colocar-a-api-no-ar-render))

Não faz parte: consulta à SEFAZ, assinatura digital, certificado, PDF, OCR, câmera, NFS-e, CT-e, emissão e cálculo de impostos.

## Etapa 08 — Gestão de compras e fornecedores (atual)

O pedido registra o que foi combinado. Não movimenta estoque nem contas, e não é custo realizado (RN-34).

- [x] Pedido com itens do catálogo ou avulsos, frete, outras cobranças e desconto, com total calculado pelo banco
- [x] Código automático, rascunho editável, aprovação só pela direção, encerramento, cancelamento com motivo e histórico (RN-33)
- [x] Custo comprometido na obra e aviso quando passa do custo estimado (RN-02)
- [x] Vínculo com a nota importada e comparação entre o total pedido e o cobrado (RN-35)
- [x] Pedidos na ficha do fornecedor e últimos preços na ficha do material
- [x] Testes por perfil e entre empresas, e fluxo no navegador com o Supabase em contêineres
- [x] Conferência em 360, 390, 430, 768, 1024 e 1440 px, nos dois temas
- [x] Arquivo SQL 10 no projeto real
- [x] Correções da auditoria das etapas 01 a 08: pedido encerrado continua nos números da obra (RN-02), nota conferida com o XML pelo banco e aviso de total que não fecha (RN-31), fornecedor sem CNPJ aproveitado (RN-25), nota de homologação recusada e aviso de obra diferente (RN-35), envio repetido sem duplicar (RN-36)
- [ ] Arquivo SQL 11 no projeto real, **antes** de publicar as correções ([passo a passo](./BANCO_DE_DADOS.md#como-executar-no-supabase))
- [ ] Site e API publicados e um pedido de teste na empresa de teste

Não faz parte: recebimento de material (etapa 09), contas a pagar (etapa 11), cotação entre fornecedores, avaliação de fornecedores e conferência da nota item a item.

## Etapa 09 — Gestão de estoque e materiais

- Recebimento total ou parcial do pedido e entrada no estoque
- Saldo por movimentação, custo médio e inventário
- Ligação entre os produtos da nota e o catálogo

## Etapa 10 — Apropriação de materiais por obra

- Saída e devolução de material para a obra, com custo realizado
- Reserva de material e rateio de itens entre obras
- Orçamento por itens

## Etapa 11 — Gestão financeira e lucratividade

- Contas a pagar e receber, baixas, conciliação bancária e fluxo de caixa projetado
- Resultado por obra a partir de registros reais

## Etapa 12 — Relatórios e indicadores gerenciais

- Comparação entre obras, equipes e fornecedores, com exportação

## Etapa 13 — Testes, segurança e validação

### Pendência obrigatória antes da comercialização

- [ ] **Auditoria completa de segurança.** Registrada pelo responsável em 29/12/2026. Não impede o desenvolvimento, que segue com as validações básicas de cada fase, mas nenhum cliente entra antes dela. No mínimo:
  - isolamento entre empresas no projeto real, pela Data API e pela API publicada, com duas contas reais;
  - revisão das políticas RLS, das funções `security definer` e da matriz de permissões;
  - sessão, recuperação de senha, convites e limites de tentativas;
  - dependências, cabeçalhos do site, CORS e configurações do Supabase, do Render e do GitHub;
  - LGPD: prazo de guarda, exclusão a pedido, backup e restauração testada.

## Etapa 14 — Publicação do MVP

- Ambiente final do site e da API, fora dos planos gratuitos

## Sem etapa definida

Estavam nas fases antigas e não aparecem na lista de 01 a 14. A sugestão, ainda sem resposta do responsável, é levar o apontamento de mão de obra para a etapa 10 e deixar os demais para depois do MVP.

- Equipes e apontamento de horas em campo, pelo celular
- Propostas, contratos e aditivos
- Documentos e fotos da obra, e datas planejadas por etapa
- Leitura de PDF e imagem, com revisão humana, e XML de NFS-e. **Só começam com aprovação explícita**
- Parâmetros tributários com vigência e validação contábil
- Pós-obra: chamados, garantias e contratos de manutenção
- Cotação e avaliação de fornecedores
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
| Valores da obra | Contrato e custo estimado são vistos por direção, financeiro, comercial, gestor de obras e contador (RN-28). Está adequado? | Direção |
| Notas importadas por engano | A nota não pode ser excluída. É preciso um cancelamento com motivo? | Direção |
| Auditoria e LGPD | Por quanto tempo guardar? Como atender pedido de exclusão de dados pessoais? | Direção e jurídico |
| Margem de contribuição | É igual ao resultado da obra (RN-09) ou exclui custos fixos, como mão de obra própria? | Direção e contabilidade |
| Hospedagem da API | O plano gratuito do Render adormece e não serve a clientes. Render pago ou Google Cloud Run em São Paulo? | Direção |
| Hospedagem de produção | GitHub Pages serve só à demonstração. Qual será o ambiente final? | Direção |
| Aprovação de pedidos | Hoje só proprietário e administrador aprovam, em qualquer valor (RN-33). É preciso um limite por perfil? | Direção |
| Valor do pedido na obra | O comprometido usa o total do pedido, com impostos, porque o crédito não é apurado (RN-34). Está adequado? | Direção e contabilidade |

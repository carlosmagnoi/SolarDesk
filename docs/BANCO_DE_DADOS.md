# Banco de dados

PostgreSQL no Supabase, preparado para várias empresas. Os scripts estão em `supabase/`.

> **Situação:** tabelas criadas no projeto do Supabase em 23/12/2026, com as nove conferências em `OK`. Não execute de novo as migrations nesse projeto; o passo a passo abaixo serve para um projeto novo. A aplicação continua nos dados demonstrativos.

## Como executar no Supabase

Nenhum script apaga ou altera tabelas existentes. Cada migration é uma transação: se algo falhar, nada dela é gravado.

1. **Feche o cadastro público.** Em **Authentication → Sign In / Providers**, desative a opção que permite novos cadastros ("Allow new users to sign up"). Ainda não há tela de login, e a chave publicável é pública. Quem se cadastrasse não veria dados de nenhuma empresa, mas ocuparia o projeto.
2. **Execute as migrations, nesta ordem.** Em **SQL Editor → New query**, cole o conteúdo inteiro de um arquivo, clique em **Run**, espere "Success" e só então passe ao próximo, em uma nova consulta:

   | Ordem | Arquivo em `supabase/migrations` | O que cria |
   | --- | --- | --- |
   | 1 | `20261223190000_fundacao_multiempresa.sql` | Usuários, empresas, membros, matriz de permissões |
   | 2 | `20261223190100_auditoria.sql` | Trilha de auditoria |
   | 3 | `20261223190200_cadastros_e_obras.sql` | Clientes, fornecedores, materiais, funcionários, categorias de custo, obras |
   | 4 | `20261223190300_criacao_de_empresa.sql` | Função administrativa que cria uma empresa |

   O editor pode pedir confirmação por encontrar comandos como `revoke`. Eles só retiram permissões. Não aceite sugestões de desativar o RLS.
3. **Confira.** Execute `supabase/verificacao/conferir_estrutura.sql`, que só lê. As nove linhas devem dizer `OK`.
4. **Confira os esquemas expostos.** Nas configurações da **Data API**, deixe `public` e nunca acrescente `privado`.
5. **Confira o acesso sem login.** Execute `npm run diagnostico`, ou veja a tarefa "Conexão com o Supabase" no GitHub Actions.

Se aparecer `already exists`, pare: o arquivo já foi executado ou há um objeto com o mesmo nome. Não apague nada para contornar.

### Criar a primeira empresa (opcional até existir a tela de login)

1. Em **Authentication → Users → Add user**, crie o usuário com confirmação automática do e-mail.
2. No Editor SQL: `select privado.criar_empresa('Nome da empresa', 'email@do.proprietario');`

A função cria a empresa, o vínculo de proprietário e onze categorias de custo.

### Regras para novas migrations

- Arquivo novo com data e hora no nome. Uma migration já executada nunca é editada.
- Tabela nova traz no mesmo arquivo: RLS ativo, `revoke all`, permissões por coluna, políticas, gatilhos `antes_de_atualizar` e `registrar_auditoria` e linhas em `privado.permissoes`.
- O Supabase não libera mais tabelas novas à API automaticamente ([mudança de 2026](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)): o `grant` explícito é obrigatório.
- Ao adotar a Supabase CLI, marque as migrations executadas à mão com `supabase migration repair --status applied <versão>`.

## Modelo

```mermaid
erDiagram
  AUTH_USERS ||--|| usuarios : "perfil"
  usuarios ||--o{ membros_empresa : "participa"
  empresas ||--o{ membros_empresa : "autoriza"
  empresas ||--o{ clientes : possui
  empresas ||--o{ fornecedores : possui
  empresas ||--o{ materiais : possui
  empresas ||--o{ funcionarios : possui
  empresas ||--o{ categorias_custo : possui
  empresas ||--o{ obras : possui
  empresas ||--o{ eventos_auditoria : registra
  clientes ||--o{ obras : "mesma empresa"
  membros_empresa |o--o| funcionarios : "mesma empresa"
```

| Solicitado | Tabela | Colunas próprias |
| --- | --- | --- |
| companies | `empresas` | nome, documento, cidade, uf, ativa |
| profiles | `usuarios` | nome |
| company_members | `membros_empresa` | empresa_id, usuario_id, perfil, ativo |
| customers | `clientes` | nome, tipo, documento, email, telefone, cidade, uf, ativo |
| suppliers | `fornecedores` | nome, segmento, documento, email, telefone, ativo |
| projects | `obras` | codigo, nome, cliente_id, status, potencia_wp, cidade, uf, datas |
| products | `materiais` | codigo, descricao, unidade, classificacao, estoque_minimo, ativo |
| employees | `funcionarios` | usuario_id, nome, funcao, custo_hora, ativo |
| cost_categories | `categorias_custo` | codigo, nome, grupo, natureza (derivada), ativa |
| audit_logs | `eventos_auditoria` | usuario_id, tabela, registro_id, operacao, antes, depois |

Todas têm `id uuid` e `criado_em`. Exceto a auditoria, todas têm `atualizado_em`. As tabelas da empresa têm `empresa_id`, e quase todas, `criado_por`.

- **Relacionamento entre empresas é impossível.** As chaves estrangeiras são compostas: `obras (empresa_id, cliente_id)` aponta para `clientes (empresa_id, id)`. Vale até para quem ignora o RLS.
- **Precisão.** Dinheiro em centavos e quantidade em milésimos, sempre `bigint` (RN-10).
- **Exclusão restrita.** Registro em uso não é apagado; prefira `ativo = false`.
- **`criado_por` e o autor da auditoria não são chaves estrangeiras**, para que o histórico sobreviva à exclusão do usuário.
- **Obra sem contrato.** O vínculo ficará em `contratos.obra_id`, quando essa tabela existir.

## Segurança

Acesso negado por padrão, em camadas:

1. **Visitante (`anon`)** não tem permissão em nenhuma tabela.
2. **Permissão por coluna.** Usuário logado não envia `id`, autoria, datas de controle nem `empresa_id` em atualizações.
3. **RLS em todas as tabelas.** Cada política chama `privado.empresas_permitidas(recurso, acao)`, que consulta o vínculo ativo do usuário no banco. Metadados do usuário nunca são consultados, e revogar um vínculo vale no comando seguinte.
4. **Gatilhos** recusam mudar a empresa de um registro e deixar a empresa sem proprietário, inclusive para a Service Role.
5. **Esquema `privado`** guarda funções e a matriz de permissões, fora da API.

### Perfis (RN-19)

L = ler, C = criar, A = atualizar, E = excluir.

| Perfil | Empresa | Membros | Clientes | Fornecedores | Obras | Materiais | Funcionários | Categorias | Auditoria |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Proprietário | LA | LCAE | LCAE | LCAE | LCAE | LCAE | LCAE | LCAE | L |
| Administrador | LA | LCAE¹ | LCAE | LCAE | LCAE | LCAE | LCAE | LCAE | L |
| Financeiro | L | ² | LCA | LCA | L | L | L | LCA | — |
| Comercial | L | ² | LCA | — | L | L | — | — | — |
| Gestor de obras | L | ² | L | L | LCA | L | L | L | — |
| Almoxarife | L | ² | — | L | L | LCA | — | — | — |
| Instalador | L | ² | — | — | L | L | — | — | — |
| Contador | L | ² | L | L | L | L | L | L | — |

¹ Exceto vínculos de proprietário e administrador, que só o proprietário gerencia. ² Vê só o próprio vínculo. Ninguém altera ou remove o próprio.

Quem lê funcionários vê também o custo da hora. Para mudar a matriz, crie uma migration que altere `privado.permissoes` e atualize os testes.

### Auditoria

Gravada por gatilho em empresas, membros, cadastros e obras. Só a direção lê. `UPDATE`, `DELETE` e `TRUNCATE` são recusados para todos. O limite é o administrador do banco, que pode desativar gatilhos: a senha do banco e o acesso ao painel precisam ficar restritos.

Os registros copiam dados pessoais dos cadastros. O prazo de guarda e o atendimento a pedidos de exclusão pela LGPD estão em aberto no [roadmap](./ROADMAP.md).

## Obra como centro de custos

Os módulos futuros se ligam à obra sem mudar o que existe. Cada tabela terá `empresa_id` e as chaves compostas indicadas.

| Integração | Tabelas previstas | Ligação |
| --- | --- | --- |
| Receitas e contratos | `contratos`, `notas_fiscais` de saída | obra, cliente |
| Notas fiscais XML | `notas_fiscais`, itens, `rateios` | fornecedor por documento; rateio por obra (RN-04) |
| Compras | `pedidos_compra` | obra, fornecedor, categoria (RN-02) |
| Materiais e estoque | `movimentos_estoque` | material, obra (RN-03) |
| Mão de obra | `equipes`, `apontamentos` | funcionário ou equipe, obra |
| Despesas | `despesas` | categoria; obra opcional |
| Impostos | `apuracoes`, `titulos` | empresa e competência (RN-06). Não são categoria de custo |
| Garantia, manutenção, retrabalho | `chamados` e custos | obra original, categoria `pos_obra` (RN-05) |
| Resultado gerencial | Visão ou função | soma por `categorias_custo.natureza` (RN-09) |

`categorias_custo.grupo` usa os mesmos códigos dos cálculos atuais. A empresa cria categorias livres dentro de um grupo sem afetar as fórmulas.

## Testes

`npm test` aplica as migrations em um PostgreSQL em memória (PGlite) e verifica integridade, isolamento, visitante sem login, os 48 cruzamentos de perfil e cadastro nas quatro operações, elevação de privilégios e auditoria.

O que o PGlite não cobre são os serviços do Supabase em volta do banco: login real, Data API e configurações do projeto. `npm run diagnostico` confirma no projeto real que um visitante não lê nenhuma das dez tabelas e que o esquema `privado` não está exposto. O isolamento entre usuários reais no projeto deverá ser repetido na fase de autenticação.

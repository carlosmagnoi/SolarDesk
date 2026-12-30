# Banco de dados

PostgreSQL no Supabase, preparado para várias empresas. Os scripts estão em `supabase/`.

> **Situação:** os arquivos 1 a 7 foram executados no projeto do Supabase em 23/12/2026, os arquivos 8 e 9, em 29/12/2026, e o arquivo 10, em 30/12/2026. Não os execute de novo nesse projeto. **Falta o arquivo 11.**

## Como executar no Supabase

Nenhum script apaga tabelas ou registros. Cada migration é uma transação: se algo falhar, nada dela é gravado.

1. **Desligue a tradução automática do navegador** na página do Supabase: ela altera o código colado no editor.
2. **Execute as migrations, nesta ordem.** Em **SQL Editor → New query**, cole o conteúdo inteiro de um arquivo, clique em **Run**, espere "Success" e só então passe ao próximo, em uma nova consulta:

   | Ordem | Arquivo em `supabase/migrations` | O que cria |
   | --- | --- | --- |
   | 1 | `20261223190000_fundacao_multiempresa.sql` | Usuários, empresas, membros, matriz de permissões |
   | 2 | `20261223190100_auditoria.sql` | Trilha de auditoria |
   | 3 | `20261223190200_cadastros_e_obras.sql` | Clientes, fornecedores, materiais, funcionários, categorias de custo, obras |
   | 4 | `20261223190300_criacao_de_empresa.sql` | Função administrativa que cria uma empresa |
   | 5 | `20261223200000_autenticacao_e_empresas.sql` | Dados cadastrais da empresa, cadastro pela própria pessoa, convites |
   | 6 | `20261223200100_logotipos.sql` | Espaço privado para logotipos. Sem ele, só o envio do logotipo não funciona |
   | 7 | `20261223210000_cadastros_fundamentais.sql` | Campos novos dos cadastros, histórico de clientes, valores de mão de obra, códigos nos fornecedores, 15 categorias |
   | 8 | `20261229180000_gestao_de_obras.sql` | Código automático, etapas, situação, dados técnicos, equipe, valores e histórico das obras |
   | 9 | `20261229200000_importacao_de_notas.sql` | Notas de compra, itens, tributos, XML original e histórico de importações |
   | 10 | `20261230120000_pedidos_de_compra.sql` | Pedidos de compra, itens, histórico e vínculo com a nota |
   | 11 | `20261230180000_correcoes_da_auditoria.sql` | Conferência da nota com o XML, vínculo só com nota de produção e envio que não se repete |

   O editor pode pedir confirmação por encontrar comandos como `revoke`. Eles só retiram permissões. Não aceite sugestões de desativar o RLS. No arquivo 7, o aviso de operação destrutiva se deve a comandos `drop`: eles trocam listas de valores aceitos e refazem a coluna `natureza`, que é calculada. Nenhum dado digitado se perde. No arquivo 8, o motivo é um `drop constraint`, que amplia a lista de status aceitos.
3. **Confira.** Execute `supabase/verificacao/conferir_estrutura.sql` (nove linhas), `supabase/verificacao/conferir_autenticacao.sql` (oito linhas), `supabase/verificacao/conferir_cadastros.sql` (sete linhas), `supabase/verificacao/conferir_obras.sql` (oito linhas), `supabase/verificacao/conferir_notas.sql` (sete linhas), `supabase/verificacao/conferir_compras.sql` (seis linhas) e `supabase/verificacao/conferir_correcoes.sql` (cinco linhas). Eles só leem, e todas as linhas devem dizer `OK`.
4. **Confira os esquemas expostos.** Nas configurações da **Data API**, deixe `public` e nunca acrescente `privado`.
5. **Confira o acesso sem login.** Execute `npm run diagnostico`, ou veja a tarefa "Conexão com o Supabase" no GitHub Actions.

Se aparecer `already exists`, pare: o arquivo já foi executado ou há um objeto com o mesmo nome. Não apague nada para contornar.

### Configurar a autenticação

No painel do Supabase, em **Authentication**:

| Onde | O que fazer |
| --- | --- |
| Sign In / Providers | Ativar **Allow new users to sign up** |
| Sign In / Providers → Email | Ativar **Confirm email** e definir a senha mínima em **8** caracteres |
| URL Configuration → Site URL | `https://carlosmagnoi.github.io/SolarDesk/` |
| URL Configuration → Redirect URLs | `https://carlosmagnoi.github.io/SolarDesk/auth/confirmar` e `https://carlosmagnoi.github.io/SolarDesk/auth/nova-senha` |
| Redirect URLs, só para desenvolver | `http://localhost:5173/**` |
| Emails → SMTP Settings | Configurar um serviço de envio próprio |

- **Sem SMTP próprio, só a equipe do projeto recebe e-mails.** O serviço de teste do Supabase envia [2 mensagens por hora, e apenas a membros da organização](https://supabase.com/docs/guides/auth/auth-smtp). Basta para o primeiro teste, não para clientes. A senha do SMTP fica só no painel.
- **Confirm email é obrigatório.** O banco recusa cadastro de empresa e aceite de convite de quem não confirmou o endereço.
- **Links abertos por antivírus.** Alguns provedores abrem os links antes da pessoa, o que os consome. Se acontecer, troque os endereços nos modelos de e-mail (exige SMTP próprio). A página então espera um clique:
  - Confirm signup: `{{ .SiteURL }}auth/confirmar?token_hash={{ .TokenHash }}`
  - Reset password: `{{ .SiteURL }}auth/nova-senha?token_hash={{ .TokenHash }}`

### Criar empresa pelo painel

O caminho normal é a tela de cadastro. Para criar em nome de alguém que já tem conta, no Editor SQL: `select privado.criar_empresa('Nome da empresa', 'email@do.proprietario');`

Os dois caminhos criam a empresa, o vínculo de proprietário e onze categorias de custo, em uma só transação.

### Regras para novas migrations

- Arquivo novo com data e hora no nome. Uma migration já executada nunca é editada.
- Tabela nova traz no mesmo arquivo: RLS ativo, `revoke all`, permissões por coluna, políticas, gatilhos `antes_de_atualizar` e `registrar_auditoria` e linhas em `privado.permissoes`.
- O Supabase não libera mais tabelas novas à API automaticamente ([mudança de 2026](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)): o `grant` explícito é obrigatório.
- Ao adotar a Supabase CLI, marque as migrations executadas à mão com `supabase migration repair --status applied <versão>`.

### O que o arquivo 7 faz com o que já existe

- **Site publicado:** a versão anterior continua funcionando depois dele. Por isso, execute-o antes de publicar a nova.
- **Categorias:** cada empresa recebe as que faltam das 15 iniciais. As 11 antigas e os nomes alterados continuam; uma empresa anterior fica com 20 e pode inativar as que não usa.
- **Fornecedores:** o segmento era texto livre e vira uma lista. O texto antigo vai para as observações.
- **Custo da hora:** passa de `funcionarios.custo_hora` para `remuneracoes.valor_hora`, e a API deixa de alcançar a coluna antiga.
- **Materiais:** as quatro classificações antigas viram as novas; `eletrico` vira `diversos`.

### O que o arquivo 8 faz com o que já existe

- **Site publicado:** a versão anterior continua funcionando depois dele. A nova **não funciona sem ele**: o dashboard e as obras da empresa dariam erro.
- **Obras que já existam:** mantêm o código e recebem a etapa mais próxima do status antigo. "Em andamento" vira "Em instalação".
- **`status`** passa a ser calculado por gatilho; `codigo`, gerado na criação. A API deixa de aceitar os dois.

### O que o arquivo 9 faz com o que já existe

- **Nada muda** em tabelas, dados ou permissões anteriores: ele só acrescenta. O site publicado continua funcionando depois dele.
- **Execute-o antes de publicar a versão nova.** Sem ele, a tela de notas fiscais da empresa daria erro; o restante funcionaria.

### O que o arquivo 10 faz com o que já existe

- **Só acrescenta:** três tabelas, três funções e a coluna vazia `pedido_id` em `notas_fiscais`. O site publicado continua funcionando depois dele.
- **Execute-o antes de publicar a versão nova.** Sem ele, dariam erro as compras, as notas importadas, as obras e o dashboard da empresa, que passam a ler os pedidos.

### O que o arquivo 11 faz com o que já existe

- **Nenhum registro muda.** Ele cria a tabela interna `privado.envios` e refaz `importar_nota`, `vincular_nota_ao_pedido`, `salvar_pedido` e `salvar_obra`, com os mesmos parâmetros. O site e a API publicados continuam funcionando depois dele.
- **Execute-o antes de publicar a versão nova.** Sem ele, a versão nova funciona, mas sem três proteções: a conferência da nota com o XML, a recusa da nota de homologação e a do envio repetido.
- **Notas e vínculos anteriores** não são conferidos de novo.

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
  empresas ||--o{ convites : autoriza
  clientes ||--o{ interacoes_cliente : "mesma empresa"
  funcionarios ||--o| remuneracoes : "mesma empresa"
  materiais ||--o{ materiais_fornecedores : "mesma empresa"
  fornecedores ||--o{ materiais_fornecedores : "mesma empresa"
  obras ||--o{ obras_equipe : "mesma empresa"
  funcionarios ||--o{ obras_equipe : "mesma empresa"
  obras ||--o| obras_valores : "mesma empresa"
  obras ||--o{ obras_historico : "mesma empresa"
  fornecedores ||--o{ notas_fiscais : "emitiu"
  obras |o--o{ notas_fiscais : "vínculo opcional"
  notas_fiscais ||--|{ notas_fiscais_itens : "mesma empresa"
  notas_fiscais ||--o{ notas_fiscais_tributos : "mesma empresa"
  notas_fiscais ||--|| notas_fiscais_arquivos : "mesma empresa"
  notas_fiscais |o--o{ importacoes_fiscais : "mesma empresa"
  fornecedores ||--o{ pedidos_compra : "mesma empresa"
  obras |o--o{ pedidos_compra : "vínculo opcional"
  pedidos_compra ||--|{ pedidos_compra_itens : "mesma empresa"
  materiais |o--o{ pedidos_compra_itens : "mesma empresa"
  pedidos_compra ||--|{ pedidos_compra_historico : "mesma empresa"
  pedidos_compra |o--o{ notas_fiscais : "mesmo fornecedor"
  membros_empresa |o--o| funcionarios : "mesma empresa"
```

| Solicitado | Tabela | Colunas próprias |
| --- | --- | --- |
| companies | `empresas` | nome, razao_social, documento, telefone, email, cep, endereco, cidade, uf, regime_tributario, logotipo_em, ativa |
| profiles | `usuarios` | nome |
| company_members | `membros_empresa` | empresa_id, usuario_id, perfil, ativo |
| invitations | `convites` | empresa_id, email, perfil, expira_em, aceito_em |
| customers | `clientes` | tipo, nome, nome_fantasia, documento, email, telefone, whatsapp, cep, endereco, cidade, uf, observacoes, ativo |
| suppliers | `fornecedores` | nome, nome_fantasia, documento, inscricao_estadual, segmento, contato, email, telefone, whatsapp, cep, endereco, cidade, uf, condicoes_pagamento, observacoes, ativo |
| projects | `obras` | codigo, nome, cliente_id, etapa, situacao, motivo_situacao, status (derivado), arquivada, cep, endereco, cidade, uf, responsavel_tecnico_id, responsavel_comercial_id, potencia_wp, quantidade_modulos, modelo_inversor, quantidade_inversores, tipo_estrutura, tipo_telhado, datas, observacoes |
| equipe da obra | `obras_equipe` | obra_id, funcionario_id |
| valores da obra | `obras_valores` | obra_id, valor_contrato, custo_estimado |
| histórico da obra | `obras_historico` | obra_id, evento, de, para, motivo, autor |
| products | `materiais` | codigo, descricao, classificacao, fabricante, modelo, unidade, ncm, especificacoes, estoque_minimo, ativo |
| employees | `funcionarios` | usuario_id, nome, tipo_contratacao, funcao, especialidade, telefone, whatsapp, email, observacoes, ativo |
| cost_categories | `categorias_custo` | codigo, nome, grupo, natureza (derivada), classificacao, ativa |
| histórico do cliente | `interacoes_cliente` | cliente_id, tipo, descricao, ocorrido_em |
| valores de mão de obra | `remuneracoes` | funcionario_id, valor_diaria, valor_hora, valor_modulo, salario_mensal, encargos, beneficios_mensais |
| código no fornecedor | `materiais_fornecedores` | material_id, fornecedor_id, codigo, descricao |
| fiscal_documents | `notas_fiscais` | chave (única por empresa), numero, serie, emissao, emitida_em, natureza_operacao, tipo_operacao, finalidade, ambiente, protocolo, autorizada_em, emitente, destinatario, valores, avisos, fornecedor_id, destinacao, obra_id, pedido_id |
| fiscal_document_items | `notas_fiscais_itens` | nota_id, numero, codigo, descricao, ncm, cfop, cest, unidade, quantidade, valor_unitario, valores, compoe_total |
| fiscal_document_taxes | `notas_fiscais_tributos` | nota_id, item (nulo = total da nota), tributo, cst, base_calculo, aliquota, valor |
| XML original | `notas_fiscais_arquivos` | nota_id, nome, conteudo, sha256 (calculado) |
| fiscal_import_logs | `importacoes_fiscais` | resultado, motivo, arquivo, nota_id, autor |
| purchase_orders | `pedidos_compra` | numero, fornecedor_id, destinacao, obra_id, categoria, data_pedido, previsao_entrega, condicoes_pagamento, observacoes, valores, valor_total (calculado), status, versao |
| purchase_order_items | `pedidos_compra_itens` | pedido_id, numero, material_id, descricao, unidade, quantidade, valor_unitario, valor_total (calculado) |
| histórico do pedido | `pedidos_compra_historico` | pedido_id, evento, de, para, detalhe, valor_total, autor |
| audit_logs | `eventos_auditoria` | usuario_id, tabela, registro_id, operacao, antes, depois |

Todas têm `id uuid` e `criado_em`. Exceto a auditoria, todas têm `atualizado_em`. As tabelas da empresa têm `empresa_id`, e quase todas, `criado_por`.

- **Relacionamento entre empresas é impossível.** As chaves estrangeiras são compostas: `obras (empresa_id, cliente_id)` aponta para `clientes (empresa_id, id)`. Vale até para quem ignora o RLS.
- **Precisão.** Dinheiro em centavos e quantidade em milésimos, sempre `bigint` (RN-10). Exceção: quantidade, unitário e alíquota da nota importada são `numeric`, com as casas do leiaute (RN-31).
- **Pesquisa.** Os cinco cadastros têm a coluna `busca`, calculada pelo banco sem acentos e em minúsculas por `privado.normalizar`. Ela não entra na auditoria.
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

### Funções abertas à aplicação

As funções de `public` só repassam a chamada às de `privado`, que identificam a pessoa por `auth.uid()`. Nenhuma recebe de quem chama o usuário ou o perfil a gravar. Visitantes não as executam.

| Função | O que faz | Proteção |
| --- | --- | --- |
| `cadastrar_empresa` | Cria a empresa e torna quem chamou proprietário (RN-20) | E-mail confirmado; até cinco empresas por pessoa |
| `meus_convites` | Lista os convites válidos do e-mail da pessoa | E-mail confirmado |
| `aceitar_convite` | Cria o vínculo com o perfil do convite (RN-21) | O e-mail confirmado precisa ser o convidado |
| `membros_da_empresa` | Nome e e-mail da equipe | A direção vê todos; os demais, só a si |

Ninguém inclui membros diretamente: a API não tem permissão de `INSERT` em `empresas` nem em `membros_empresa`.

`salvar_obra` é diferente: grava obra, equipe e valores em uma só transação, **com a permissão de quem chama** (`security invoker`). O RLS e as permissões por coluna valem dentro dela.

`salvar_obra` e `salvar_pedido` aceitam na ficha o código `envio`, gerado pelo formulário (RN-36). A tabela `privado.envios` guarda a quem ele pertence e o registro criado. A aplicação não lê nem grava nela, só por essas funções.

`importar_nota` grava nota, itens, tributos, XML, histórico e, se confirmado, o fornecedor, em uma só transação. As tabelas não aceitam `INSERT` direto: só `destinacao` e `obra_id` podem ser alterados, e nada é excluído pela API. Ela confere vínculo e permissão antes de tudo, e dois envios simultâneos da mesma chave resultam em uma nota. `registrar_tentativa_de_importacao` guarda recusas e repetições. Antes de gravar, o banco relê o XML e recusa valores diferentes dos do arquivo (RN-31). Limites conhecidos: base, alíquota e situação tributária de cada tributo e os avisos não entram nessa conferência, e um XML inventado passa, porque a assinatura digital não é verificada (RN-32).

`salvar_pedido`, `mudar_pedido` e `vincular_nota_ao_pedido` são o único caminho de gravação das compras: as tabelas não aceitam `INSERT`, `UPDATE` nem `DELETE` da aplicação. Assim não existe pedido aprovado com item trocado, total digitado ou histórico inventado. Cada uma confere vínculo e permissão antes de tudo. As duas primeiras recebem a `versao` que a pessoa viu e recusam se o pedido mudou desde então (RN-33).

### Logotipos

Ficam no espaço privado `logotipos`, em `<empresa>/logotipo`: PNG, JPEG ou WebP de até 1 MB. Quem participa da empresa lê, e a direção troca. A tela usa endereços temporários de uma hora.

### Perfis (RN-19)

L = ler, C = criar, A = atualizar, E = excluir.

| Perfil | Empresa | Membros | Clientes | Fornecedores | Obras | Materiais | Funcionários | Categorias | Auditoria |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Proprietário | LA | LAE³ | LCAE | LCAE | LCAE | LCAE | LCAE | LCAE | L |
| Administrador | LA | LAE¹ ³ | LCAE | LCAE | LCAE | LCAE | LCAE | LCAE | L |
| Financeiro | L | ² | LCA | LCA | L | L | L | LCA | — |
| Comercial | L | ² | LCA | — | L | L | — | — | — |
| Gestor de obras | L | ² | L | L | LCA | L | L | L | — |
| Almoxarife | L | ² | — | L | L | LCA | — | — | — |
| Instalador | L | ² | — | — | L | L | — | — | — |
| Contador | L | ² | L | L | L | L | L | L | — |

Tabelas ligadas aos cadastros:

| Perfil | Histórico de clientes | Valores de mão de obra | Códigos nos fornecedores |
| --- | --- | --- | --- |
| Proprietário e administrador | LC | LCA | LCE |
| Financeiro | LC | L | L |
| Comercial | LC | — | — |
| Gestor de obras | L | — | L |
| Almoxarife | — | — | LCE |
| Instalador | — | — | — |
| Contador | — | — | L |

Tabelas ligadas à obra. O histórico é lido por quem lê a obra e gravado só por gatilho:

| Perfil | Equipe | Valores (RN-28) |
| --- | --- | --- |
| Proprietário, administrador e gestor de obras | LCE | LCA |
| Financeiro e contador | L | L |
| Comercial | — | L |
| Almoxarife e instalador | — | — |

Notas de compra. As tabelas ligadas à nota seguem a mesma permissão de leitura:

| Perfil | Notas fiscais |
| --- | --- |
| Proprietário, administrador e financeiro | LCA |
| Contador | L |
| Demais | — |

Compras. Itens e histórico seguem a leitura do pedido:

| Perfil | Pedidos | Aprovar, devolver, reabrir e cancelar aprovado (RN-33) | Vincular nota (RN-35) |
| --- | --- | --- | --- |
| Proprietário e administrador | LCA | Sim | Sim |
| Financeiro | LCA | — | Sim |
| Gestor de obras e almoxarife | LCA | — | — |
| Contador | L | — | — |
| Comercial e instalador | — | — | — |

¹ Exceto vínculos de proprietário e administrador, que só o proprietário gerencia. ² Vê só o próprio vínculo. Ninguém altera ou remove o próprio. ³ A entrada é só por convite; a direção cria e cancela convites, com o mesmo limite da nota ¹.

O RLS protege linhas, e não colunas. Por isso os valores ficam em tabela própria: quem lê funcionários não vê quanto ganham (RN-23), e quem lê a obra pode não ver o contrato (RN-28). Para mudar a matriz, crie uma migration que altere `privado.permissoes` e atualize os testes.

### Auditoria

Gravada por gatilho em empresas, membros, convites, cadastros, tabelas ligadas a eles e obras. Só a direção lê. `UPDATE`, `DELETE` e `TRUNCATE` são recusados para todos. O limite é o administrador do banco, que pode desativar gatilhos: a senha do banco e o acesso ao painel precisam ficar restritos.

Os registros copiam dados pessoais dos cadastros. O prazo de guarda e o atendimento a pedidos de exclusão pela LGPD estão em aberto no [roadmap](./ROADMAP.md).

## Obra como centro de custos

Os módulos futuros se ligam à obra sem mudar o que existe. Cada tabela terá `empresa_id` e as chaves compostas indicadas.

| Integração | Tabelas previstas | Ligação |
| --- | --- | --- |
| Orçamento por itens | `itens_orcamento` | obra, categoria; substitui o custo estimado (RN-29) |
| Documentos da obra | `documentos` e arquivos privados | obra |
| Receitas e contratos | `contratos`, `notas_fiscais` de saída | obra, cliente |
| Distribuição da nota entre obras | `notas_fiscais_rateios` | item da nota, obra; soma igual ao total (RN-04) |
| Materiais e estoque | `movimentos_estoque` | material, obra (RN-03) |
| Mão de obra | `equipes`, `apontamentos` | funcionário ou equipe, obra |
| Despesas | `despesas` | categoria; obra opcional |
| Impostos | `apuracoes`, `titulos` | empresa e competência (RN-06). Não são categoria de custo |
| Garantia, manutenção, retrabalho | `chamados` e custos | obra original, categoria `pos_obra` (RN-05) |
| Resultado gerencial | Visão ou função | soma por `categorias_custo.natureza` (RN-09) |

`categorias_custo.grupo` usa os mesmos códigos dos cálculos atuais. A empresa cria categorias livres dentro de um grupo sem afetar as fórmulas.

### Preparação para a leitura fiscal

A importação de XML já procura o fornecedor. As demais ligações abaixo ainda não existem:

| Dado do XML | Onde será procurado |
| --- | --- |
| CNPJ do emitente | `fornecedores (empresa_id, documento)`, único |
| Código do produto (`cProd`) | `materiais_fornecedores (empresa_id, fornecedor_id, codigo)`, único |
| Descrição do produto | `materiais_fornecedores.descricao` e `materiais.busca`, como sugestão |
| NCM e unidade | `materiais.ncm` e `materiais.unidade`, para acusar divergência |
| Preço por fornecedor e data | Itens das compras, em tabela futura: cada compra é uma linha, sem sobrescrever a anterior |
| Obra de destino | Rateio (RN-04) e movimentação de estoque (RN-03) |

Material ou fornecedor não encontrado será uma sugestão a conferir, nunca um registro criado sozinho.

### Dados pessoais (LGPD)

- Só nome, município e estado do cliente são obrigatórios. De quem trabalha na empresa não se pede CPF, endereço nem data de nascimento.
- A lista mostra o CPF parcialmente e não busca observações, e-mail e endereço.
- O termo pesquisado, que pode ser um nome ou CPF, não vai para o endereço da página.
- Os campos de observação avisam para não registrar dados sensíveis.

## Testes

`npm test` aplica as migrations em um PostgreSQL em memória (PGlite) e verifica integridade, isolamento, visitante sem login, os cruzamentos de perfil e cadastro nas quatro operações, elevação de privilégios e auditoria.

O que o PGlite não cobre são os serviços do Supabase em volta do banco: login real, Data API e configurações do projeto. `npm run diagnostico` confirma no projeto real que um visitante não lê nenhuma tabela, não executa as funções e que o esquema `privado` não está exposto. Na fase 3.1, a gestão de obras foi testada pelo navegador nos contêineres de `backend/tests/integracao`, com duas empresas e um instalador. Na fase 2.3, os cadastros também foram testados assim, pela API e pelo navegador. O arquivo 7 é testado ainda sobre um banco que já tem registros. Na fase 2.2, o fluxo completo e o isolamento entre duas empresas foram testados com os serviços do Supabase (banco, autenticação, API e arquivos) executados localmente, com dados fictícios. No projeto real, o teste com duas contas fica para depois da configuração.

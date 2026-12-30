# Arquitetura

## Visão geral

Aplicação React de página única. Fala direto com o Supabase e, para ler notas fiscais, com uma API própria em Python, descrita em [BACKEND.md](./BACKEND.md). As dependências apontam sempre para dentro: a interface conhece os serviços, os serviços conhecem os contratos de repositório e os cálculos, e o domínio não conhece ninguém.

```
pages / modules ──► services ──► repositories (contratos) ◄── repositories/demo ──► data/demo
       │                │                                 ◄── repositories/supabase (autenticação, empresas e cadastros)
       │                │                                 ◄── repositories/api ──► backend (Python)
       ▼                ▼
components/ui     domain/calculations ──► domain/types
components/charts
```

## Pastas

| Pasta | Responsabilidade | Não pode |
| --- | --- | --- |
| `src/app` | Rotas, provedores, tratamento de erro global | Conter regra de negócio |
| `src/layouts` | Estrutura da tela: menu lateral, barra inferior, cabeçalho | Buscar dados de negócio |
| `src/pages` | Uma página por rota; compõe módulos e trata carregamento, erro e vazio | Calcular valores financeiros |
| `src/modules` | Catálogo de módulos e partes visuais próprias de um módulo | Importar outro módulo |
| `src/components/ui` | Componentes visuais genéricos | Conhecer entidades de negócio |
| `src/components/charts` | Base comum dos gráficos | Conhecer entidades de negócio |
| `src/hooks` | Hooks genéricos (`useConsulta`, tema) | Conter regra de negócio |
| `src/domain/types` | Tipos e interfaces do modelo | Importar React ou dados |
| `src/domain/calculations` | Funções puras de cálculo | Ler relógio, rede ou estado global |
| `src/services` | Casos de uso: busca nos repositórios e chama os cálculos | Importar `data/demo` |
| `src/repositories` | Contratos de acesso e implementações | Calcular indicadores |
| `src/data/demo` | Conjunto demonstrativo fictício | Ser importado fora de `repositories/demo` e testes |
| `backend` | API em Python, com camadas próprias ([BACKEND.md](./BACKEND.md)) | Receber chave privilegiada do Supabase |
| `contratos` | Casos de cálculo que o TypeScript e o Python precisam responder igual | Conter dado real |
| `src/lib` | Formatação e utilidades sem domínio | Conter regra de negócio |

As fronteiras mais importantes são verificadas pelo ESLint (`no-restricted-imports`), e não só por convenção.

## Fluxo de uma leitura

1. A página chama `useConsulta` com uma função estável (`useCallback`) que consulta o serviço.
2. O serviço busca as entidades nos repositórios recebidos por injeção.
3. O serviço entrega as entidades às funções puras de `domain/calculations`.
4. A página recebe um modelo de visão pronto e o exibe. Nenhum indicador é digitado em componente.

`useConsulta` devolve um estado explícito (`carregando`, `erro`, `sucesso`) e permite tentar de novo.

## Ambientes e sessão

| Endereço | Ambiente | Dados |
| --- | --- | --- |
| `/demo/*` | Demonstração, sem login | `repositories/demo` |
| `/empresa/<id>/*` | Empresa real, exige sessão e vínculo | `repositories/supabase` |
| `/`, `/empresas`, `/empresas/nova` | Escolha, convites e cadastro, com sessão | `repositories/supabase` |
| `/entrar`, `/cadastro`, `/recuperar-senha`, `/auth/*` | Acesso | Supabase Auth |

- `AmbienteDemo` e `AmbienteEmpresa` (`src/app/ambientes.tsx`) criam os serviços com uma única fonte e os refazem ao trocar de empresa. Um dado fictício não tem como chegar a uma empresa real.
- As mesmas páginas servem aos dois. `useAmbiente` diz qual é, e `LinkInterno` mantém o prefixo do endereço.
- `ExigirSessao` e `RotaModulo` poupam a pessoa de telas que ela não pode usar. **Não são a proteção**: quem recusa é o banco, por RLS.
- A sessão é do Supabase Auth, com PKCE: guardada no navegador, renovada sozinha e encerrada em todas as abas. O código do link é usado uma vez e retirado do endereço.
- `repositories/supabase/empresa.ts` devolve listas vazias para o que ainda não tem tabela (notas, títulos, despesas). O dashboard de uma empresa nova calcula zero pelas mesmas fórmulas.

## Repositórios

`Repositorios` (`src/repositories/contratos.ts`) é a única porta de entrada de dados. Para ligar um novo módulo ao banco:

1. Trocar a lista vazia em `src/repositories/supabase/empresa.ts`. Os cadastros e as obras de `RepositoriosCadastro` já são lidos do banco.
2. Mapear linhas (`snake_case`) para os tipos do domínio em `linhas.ts`, e falhas para `ErroDeConexao`.
3. Retirar o aviso de etapa futura do módulo.

Páginas, serviços e cálculos não mudam. Quando o volume exigir, consultas por período serão acrescentadas ao contrato e agregações pesadas poderão virar funções SQL, mantendo os testes de cálculo como referência.

O isolamento entre empresas é feito por `empresa_id` com Row Level Security (ver [BANCO_DE_DADOS.md](./BANCO_DE_DADOS.md)). `AcessoEmpresas` lista as empresas da pessoa e abre os cadastros de uma delas; `AdministracaoEmpresas` cuida do cadastro, da equipe, dos convites e do logotipo. A demonstração e os dados reais nunca se misturam.

## Cadastros

`RepositoriosCadastro` lê listas inteiras, para os cálculos. `GestaoCadastros` atende às telas: página, ficha, criação, edição e situação, só em uma empresa real.

| Parte | Onde | Papel |
| --- | --- | --- |
| Conferência dos campos | `domain/calculations/cadastros.ts` | Valida e normaliza; mesma regra das restrições do banco |
| Gravação | `repositories/supabase/cadastros.ts` | Uma definição por cadastro (tabela, colunas e campos da lista) e métodos comuns |
| Casos de uso | `services/cadastros.ts` | Nome de categoria sem repetição, opções de fornecedor, primeiros passos |
| Lista e ficha | `modules/cadastros/ListaDeCadastro.tsx` e `FichaDeCadastro.tsx` | Tudo o que é igual nos cinco cadastros |
| Campos | `modules/cadastros/*.tsx` | O que é próprio de cada um |

- Pesquisa, filtro, ordem e página são resolvidos no banco. A lista pede só as colunas que mostra.
- Filtros, ordem e página ficam no endereço; o termo pesquisado, no histórico da aba, porque pode ser um CPF.
- Uma alteração que não alcança nenhuma linha é tratada como recusa: o RLS não dá erro.
- `usePermissao` esconde o que o perfil não pode fazer. Quem recusa é o banco.

## Obras

| Parte | Onde | Papel |
| --- | --- | --- |
| Etapas, prazos, filtros, orçamento e conferência da ficha | `domain/calculations/obras.ts` | Regras puras (RN-26, RN-27 e RN-29) |
| Leitura da ficha e do histórico | `FichasDeObra`, em `repositories/supabase/obras.ts` e na demonstração | Só a página da obra a usa |
| Gravação | `GestaoDeObras`, no mesmo arquivo | Ficha pela função `salvar_obra`; andamento e arquivamento, por atualização simples |
| Lista, cards e Kanban | `modules/obras/PainelDeObras.tsx` | Três visões da mesma lista filtrada |

Obras não têm rota em Python: são gravações simples, protegidas por RLS, e a única com várias tabelas é uma transação do banco. A API entra quando houver processamento ou regras que atravessem módulos, como confirmar uma nota.

## Notas de compra

| Parte | Onde | Papel |
| --- | --- | --- |
| Leitura e gravação | `LeitorDeNotas`, em `repositories/api/notas.ts` | Envia o XML à API; o navegador não interpreta o arquivo |
| Consulta, correção da destinação e XML original | `RepositorioDeNotas`, em `repositories/supabase/notas.ts` | Direto no Supabase, com RLS |
| Conversão | `repositories/notas.ts` | Uma só, para a prévia da API e a nota do banco |
| Telas | `modules/fiscal` | Lista, histórico, importação em etapas e página da nota |

`NotaFiscalLida` é um tipo à parte de `NotaFiscal`, da demonstração, e não chega aos cálculos: `repositories/supabase/empresa.ts` continua devolvendo lista vazia de notas, para nenhum indicador contar uma compra como custo (RN-30).

## Compras

| Parte | Onde | Papel |
| --- | --- | --- |
| Total, situação, conferência com as notas e ficha | `domain/calculations/compras.ts` | Regras puras (RN-33 a RN-35) |
| Leitura e gravação | `RepositorioDePedidos`, em `repositories/supabase/pedidos.ts` | Gravação só por função do banco |
| Opções do formulário e dos filtros | `services/compras.ts` | Fornecedores, obras e materiais |
| Telas | `modules/compras` | Lista, formulário, página do pedido e os trechos na obra, no fornecedor e no material |

Os indicadores leem os pedidos por `cadastros().pedidos`, no mesmo contrato da demonstração: o custo comprometido usa a fórmula que já existia. Não há rota em Python, pelo mesmo motivo das obras.

## Conexão com o Supabase

| Arquivo | Papel |
| --- | --- |
| `repositories/supabase/configuracao.ts` | Valida as variáveis e recusa chave privilegiada |
| `repositories/supabase/cliente.ts` | Único lugar que cria o cliente. O ESLint impede `@supabase/*` fora desta pasta |
| `repositories/supabase/index.ts` | Implementa `FonteRemota` |
| `repositories/supabase/acesso.ts` | Implementa `AcessoEmpresas`: vínculos e leitura completa dos cadastros |
| `repositories/supabase/conexao.ts` | Um único cliente por aplicação, compartilhado por todos |
| `repositories/supabase/autenticacao.ts` | Implementa `Autenticacao` e traduz os erros de acesso |
| `repositories/supabase/administracao.ts` | Implementa `AdministracaoEmpresas` |
| `repositories/supabase/cadastros.ts` | Implementa `GestaoCadastros` |
| `repositories/supabase/obras.ts` | Implementa `FichasDeObra` e `GestaoDeObras` |
| `repositories/supabase/notas.ts` | Implementa `RepositorioDeNotas` |
| `repositories/supabase/pedidos.ts` | Implementa `RepositorioDePedidos` |
| `repositories/supabase/chamadas.ts` | Limite de tempo e tradução das recusas, comum às gravações |
| `repositories/supabase/empresa.ts` | Implementa `Repositorios` para uma empresa real |
| `repositories/supabase/linhas.ts` | Tabela, colunas e conversão de cada cadastro |
| `repositories/supabase/falhas.ts` | Traduz respostas da API para `ErroDeConexao` |
| `repositories/erros.ts` | `ErroDeConexao`, com motivo e código técnico, e `ErroDeAcesso`, com o motivo da recusa |
| `services/conexao.ts` | Executa e mede o diagnóstico; falha vira resultado |

A biblioteca só é baixada fora da demonstração ou no teste de conexão. Sem variáveis, ou com o Supabase fora do ar, a demonstração funciona normalmente.

### O que o diagnóstico verifica

| Verificação | Chamada | Sucesso |
| --- | --- | --- |
| Projeto e chave | `GET /auth/v1/settings` | Resposta 200 com as configurações do projeto |
| API de dados e banco | Leitura de `solardesk_diagnostico`, tabela que não existe | Erro `PGRST205` ("tabela inexistente"), que a API só dá depois de aceitar a chave e consultar o esquema do banco |

O 404 da segunda chamada no console do navegador é, portanto, o resultado esperado. Ele roda em **Configurações → Testar conexão** e em `npm run diagnostico`, que também confirma que uma chave falsa é recusada. No GitHub Actions é uma tarefa separada: sua falha fica visível, mas não impede a publicação da demonstração.

## Conexão com a API em Python

| Arquivo | Papel |
| --- | --- |
| `repositories/api/configuracao.ts` | Valida `VITE_API_URL`: só https, ou o próprio computador |
| `repositories/api/cliente.ts` | Único lugar que chama a API. Leva a sessão, limita o tempo e traduz os erros |
| `repositories/api/index.ts` | Implementa `FonteApi`, usada em **Configurações → Preferências → Testar API** |
| `repositories/api/notas.ts` | Implementa `LeitorDeNotas` |
| `repositories/supabase/sessao.ts` | Entrega o token da sessão atual ao cliente |

O ESLint impede `fetch` fora de `src/repositories`. Um módulo novo ganha um repositório próprio em `repositories/api`, que recebe o `ClienteApi`. Sem `VITE_API_URL`, só a importação de notas não funciona, e o teste diz que a API não está ligada.

### Variáveis

`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_API_URL` vêm de `.env.local` no computador (modelo em `.env.example`) e de **Settings → Secrets and variables → Actions → Variables** no GitHub. O Vite as grava no JavaScript durante o build: mudar o valor exige publicar de novo.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Dinheiro em centavos inteiros | Ponto flutuante acumula erro. Ver [REGRAS_DE_NEGOCIO.md](./REGRAS_DE_NEGOCIO.md) |
| Domínio em português, termos técnicos em inglês | O vocabulário do código é o mesmo da empresa e da contabilidade |
| Sem biblioteca de estado global | Só tema, sessão e ambiente são globais; Context basta |
| Sem biblioteca de cache de dados | Poucas consultas por tela. Reavaliar com os módulos operacionais |
| Demonstração em `/demo`, e não em um modo ligado por opção | O endereço diz sempre de onde vêm os dados |
| Links de e-mail com PKCE | O código só vale no navegador que o pediu; se vazar, não abre sessão em outro |
| `@supabase/supabase-js` como dependência | Cliente oficial; cobre dados, autenticação e arquivos. Carregado sob demanda |
| `@electric-sql/pglite` só em desenvolvimento | PostgreSQL em memória: testa as migrations e o RLS em `npm test`, sem Docker nem acesso ao projeto real |
| `createBrowserRouter` com `404.html` | URLs limpas no GitHub Pages |
| Páginas carregadas sob demanda | Recharts só é baixado onde há gráfico |
| TypeScript 6.0 em vez do 7 | `typescript-eslint` ainda não aceita o TypeScript 7 |
| Filtros do dashboard na URL (`?periodo=3m&obra=obra-07`) | Podem ser compartilhados e sobrevivem ao recarregar |
| Abas no endereço (`?secao=`, `?aba=`, `?nota=`) | Os endereços antigos continuam valendo e abrem a primeira aba |
| Celular decidido por `useCelular`, e não só por CSS | Menu, tabelas e gráficos têm estrutura diferente; montar os dois duplicaria conteúdo para leitores de tela |
| Gráficos do dashboard em arquivo separado | Os indicadores aparecem sem esperar a biblioteca de gráficos |
| Data de referência fixa na demonstração | O painel mostra o mesmo resultado em qualquer dia |

## Rotas e GitHub Pages

O site é servido em `/<repositório>/`. O caminho base vem de `VITE_BASE_PATH` (o workflow o preenche com o nome do repositório) e alimenta tanto o Vite quanto o `basename` do roteador. Fora do workflow a base é `/`.

O GitHub Pages não conhece as rotas da aplicação. O build copia `index.html` para `404.html`, então um acesso direto a `/SolarDesk/obras` carrega a aplicação, que resolve a rota. A resposta HTTP continua sendo 404 nesse primeiro acesso, o que é aceitável em uma demonstração, mas não em produção.

Cada publicação troca o nome dos arquivos JavaScript, e o navegador pode guardar o `index.html` antigo por até dez minutos. Se um arquivo não for encontrado, um script no `index.html` recarrega a página uma vez; se não resolver, mostra uma mensagem em vez de deixar a tela em branco.

## Testes

| Nível | Onde | O que garante |
| --- | --- | --- |
| Cálculo | `src/domain/calculations/*.test.ts` | Fórmulas, arredondamento, rateio, duplicidade |
| Integridade | `src/data/demo/*.test.ts` | Os dados demonstrativos fecham entre si |
| Serviço | `src/services/*.test.ts` | Indicadores conciliam com os documentos |
| Banco | `supabase/tests/*.test.ts` | Migrations, integridade, isolamento e permissões |
| Conexão real | `src/app/conexao.diagnostico.ts` | O Supabase responde, valida a chave e não entrega tabelas a visitantes. Usa a rede; fora de `npm test` |
| API | `backend/tests` | Token, isolamento, permissões, erros, CORS e logs, sem rede |
| API com o Supabase local | `backend/tests/integracao` | Login e RLS de verdade, em contêineres |
| Interface | `src/app/*.test.tsx` | Navegação, acesso, perfis, estados e acessibilidade (axe) |

## Segurança

Variáveis `VITE_*` são públicas por natureza: apenas a chave publicável do Supabase usa esse prefixo, sempre com Row Level Security. Secret Key, Service Role Key e senha do banco nunca entram no frontend: o build é interrompido se uma variável `VITE_*` contiver chave privilegiada, e a aplicação também se recusa a usá-la.

Toda tabela nasce com Row Level Security ativo e sem política de acesso público irrestrito.

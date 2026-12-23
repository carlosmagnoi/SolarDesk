# Arquitetura

## Visão geral

Aplicação React de página única, sem servidor próprio. As dependências apontam sempre para dentro: a interface conhece os serviços, os serviços conhecem os contratos de repositório e os cálculos, e o domínio não conhece ninguém.

```
pages / modules ──► services ──► repositories (contratos) ◄── repositories/demo ──► data/demo
       │                │                                 ◄── repositories/supabase (diagnóstico; cadastros prontos, não ligados)
       ▼                ▼
components/ui     domain/calculations ──► domain/types
components/charts
```

## Pastas

| Pasta | Responsabilidade | Não pode |
| --- | --- | --- |
| `src/app` | Rotas, provedores, tratamento de erro global | Conter regra de negócio |
| `src/layouts` | Estrutura da tela: menu lateral, cabeçalho | Buscar dados de negócio |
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
| `src/lib` | Formatação e utilidades sem domínio | Conter regra de negócio |

As fronteiras mais importantes são verificadas pelo ESLint (`no-restricted-imports`), e não só por convenção.

## Fluxo de uma leitura

1. A página chama `useConsulta` com uma função estável (`useCallback`) que consulta o serviço.
2. O serviço busca as entidades nos repositórios recebidos por injeção.
3. O serviço entrega as entidades às funções puras de `domain/calculations`.
4. A página recebe um modelo de visão pronto e o exibe. Nenhum indicador é digitado em componente.

`useConsulta` devolve um estado explícito (`carregando`, `erro`, `sucesso`) e permite tentar de novo.

## Troca dos dados demonstrativos pelo Supabase

`Repositorios` (`src/repositories/contratos.ts`) é a única porta de entrada de dados. Todos os métodos já são assíncronos. Para integrar o banco:

1. Completar `Repositorios` em `src/repositories/supabase/`. Os seis cadastros de `RepositoriosCadastro` já estão em `acesso.ts`; os demais entram com seus módulos.
2. Mapear linhas (`snake_case`) para os tipos do domínio em `linhas.ts`, e falhas para `ErroDeConexao`.
3. Trocar a instância criada em `src/app/repositorios.ts`.

Páginas, serviços e cálculos não mudam. Quando o volume exigir, consultas por período serão acrescentadas ao contrato e agregações pesadas poderão virar funções SQL, mantendo os testes de cálculo como referência.

O isolamento entre empresas é feito por `empresa_id` com Row Level Security (ver [BANCO_DE_DADOS.md](./BANCO_DE_DADOS.md)). `AcessoEmpresas` lista as empresas da pessoa e abre os cadastros de uma delas; tem uma implementação demonstrativa e uma do Supabase. `services/empresas.ts` a usa sem saber qual é. Nada disso está ligado à interface: a demonstração e os dados reais nunca se misturam.

## Conexão com o Supabase

A comunicação está pronta e nenhum módulo a usa ainda: todos os dados da interface continuam demonstrativos.

| Arquivo | Papel |
| --- | --- |
| `repositories/supabase/configuracao.ts` | Valida as variáveis e recusa chave privilegiada |
| `repositories/supabase/cliente.ts` | Único lugar que cria o cliente. O ESLint impede `@supabase/*` fora desta pasta |
| `repositories/supabase/index.ts` | Implementa `FonteRemota` |
| `repositories/supabase/acesso.ts` | Implementa `AcessoEmpresas`: vínculos e leitura completa dos cadastros |
| `repositories/supabase/linhas.ts` | Tabela, colunas e conversão de cada cadastro |
| `repositories/supabase/falhas.ts` | Traduz respostas da API para `ErroDeConexao` |
| `repositories/erros.ts` | `ErroDeConexao`, com motivo e código técnico |
| `services/conexao.ts` | Executa e mede o diagnóstico; falha vira resultado |

A biblioteca é baixada só no primeiro teste. Sem variáveis, ou com o Supabase fora do ar, a demonstração funciona normalmente.

### O que o diagnóstico verifica

| Verificação | Chamada | Sucesso |
| --- | --- | --- |
| Projeto e chave | `GET /auth/v1/settings` | Resposta 200 com as configurações do projeto |
| API de dados e banco | Leitura de `solardesk_diagnostico`, tabela que não existe | Erro `PGRST205` ("tabela inexistente"), que a API só dá depois de aceitar a chave e consultar o esquema do banco |

O 404 da segunda chamada no console do navegador é, portanto, o resultado esperado. Ele roda em **Configurações → Testar conexão** e em `npm run diagnostico`, que também confirma que uma chave falsa é recusada. No GitHub Actions é uma tarefa separada: sua falha fica visível, mas não impede a publicação da demonstração.

### Variáveis

`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` vêm de `.env.local` no computador (modelo em `.env.example`) e de **Settings → Secrets and variables → Actions → Variables** no GitHub. O Vite as grava no JavaScript durante o build: mudar o valor exige publicar de novo.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Dinheiro em centavos inteiros | Ponto flutuante acumula erro. Ver [REGRAS_DE_NEGOCIO.md](./REGRAS_DE_NEGOCIO.md) |
| Domínio em português, termos técnicos em inglês | O vocabulário do código é o mesmo da empresa e da contabilidade |
| Sem biblioteca de estado global | Só tema e repositórios são globais; Context basta |
| Sem biblioteca de cache de dados | Dados locais. Reavaliar na integração com o Supabase |
| `@supabase/supabase-js` como dependência | Cliente oficial; cobrirá dados, autenticação e arquivos nas próximas etapas. Carregado sob demanda |
| `@electric-sql/pglite` só em desenvolvimento | PostgreSQL em memória: testa as migrations e o RLS em `npm test`, sem Docker nem acesso ao projeto real |
| `createBrowserRouter` com `404.html` | URLs limpas no GitHub Pages |
| Páginas carregadas sob demanda | Recharts só é baixado onde há gráfico |
| TypeScript 6.0 em vez do 7 | `typescript-eslint` ainda não aceita o TypeScript 7 |
| Filtros do dashboard na URL (`?periodo=3m&obra=obra-07`) | Podem ser compartilhados e sobrevivem ao recarregar |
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
| Interface | `src/app/*.test.tsx` | Navegação, estados e acessibilidade (axe) |

## Segurança

Variáveis `VITE_*` são públicas por natureza: apenas a chave publicável do Supabase usa esse prefixo, sempre com Row Level Security. Secret Key, Service Role Key e senha do banco nunca entram no frontend: o build é interrompido se uma variável `VITE_*` contiver chave privilegiada, e a aplicação também se recusa a usá-la.

Toda tabela nasce com Row Level Security ativo e sem política de acesso público irrestrito.

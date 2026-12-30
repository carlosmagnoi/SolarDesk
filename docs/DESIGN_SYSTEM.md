# Design system

Interface sóbria e densa na medida certa: quem usa quer encontrar um número e confiar nele. O verde identifica a marca e a ação principal; o restante é neutro.

## Cores

Definidas como variáveis em `src/styles/index.css` e expostas ao Tailwind. Componentes usam **tokens semânticos**, nunca hexadecimais.

### Marca

| Cor | Hex | Uso |
| --- | --- | --- |
| Verde escuro | `#142D27` | Menu lateral, nos dois temas |
| Verde principal | `#16A34A` | Séries de gráfico, ícones, preenchimentos |
| Verde de destaque | `#4ADE80` | Destaques sobre fundo escuro |
| Grafite | `#111827` | Texto no tema claro, superfície no escuro |
| Cinza claro | `#F1F5F9` | Fundo da página no tema claro |
| Branco | `#FFFFFF` | Superfície no tema claro |

`#16A34A` sobre branco tem contraste de cerca de 3,3:1, insuficiente para texto. Texto e botões verdes usam o tom derivado `#15803D` (5:1) no tema claro e `#4ADE80` no escuro.

### Tokens

| Token | Claro | Escuro |
| --- | --- | --- |
| `fundo` | `#F1F5F9` | `#0B1220` |
| `superficie` | `#FFFFFF` | `#111827` |
| `superficie-2` | `#F8FAFC` | `#1A2435` |
| `borda` | `#DCE3EC` | `#2A3648` |
| `texto` | `#111827` | `#F1F5F9` |
| `texto-suave` | `#526074` | `#A3B0C2` |
| `acao` | `#15803D` | `#4ADE80` |
| `positivo` / `alerta` / `critico` | `#166534` / `#92400E` / `#B91C1C` | `#4ADE80` / `#FBBF24` / `#FCA5A5` |

Estado nunca é comunicado só por cor: há sempre texto ou ícone.

### Gráficos

| Papel | Claro | Escuro |
| --- | --- | --- |
| Série 1 (receita, realizado) | `#16A34A` | `#16A34A` |
| Série 2 (custo, comprometido) | `#2563EB` | `#3B82F6` |
| Série 3 (retrabalho) | `#D97706` | `#D97706` |
| Série 4 (manutenção) | `#0D9488` | `#0D9488` |
| Linha de resultado | `texto` | `texto` |
| Referência (previsto) | `#94A3B8` | `#64748B` |
| Resultado negativo | `#DC2626` | `#F87171` |

As séries 3 e 4 só aparecem junto da 2, nos custos de pós-obra por tipo. O par verde e azul e o trio azul, âmbar e turquesa foram verificados para daltonismo e contraste nas duas superfícies. A cor segue o significado, nunca a posição no ranking.

## Tipografia

Fonte do sistema (sem download). Corpo 14 px, apoio 12 px (mínimo), título de página 24 px, número de destaque 40 px. Colunas numéricas usam algarismos tabulares e alinhamento à direita.

## Forma e movimento

- Espaçamento em múltiplos de 4 px; cartões com 20 px de respiro e raio de 12 px.
- Bordas de 1 px separam superfícies; sombra só em elementos flutuantes.
- Transições de até 200 ms em cor e largura; o conteúdo surge em 200 ms ao terminar de carregar. `prefers-reduced-motion` desliga todas.

## Responsividade

| Faixa | Comportamento |
| --- | --- |
| < 768 px | Barra inferior, cabeçalho de 56 px, tabelas em cartões, filtros recolhidos, um gráfico por vez |
| 768–1279 px | Menu recolhido em ícones por padrão |
| ≥ 1280 px | Menu expandido, gráficos em duas colunas |

A página nunca rola na horizontal. A largura de celular vem de `useCelular`; o que muda só de tamanho usa as classes `md:`.

O conteúdo termina acima da barra inferior, e `env(safe-area-inset-*)` respeita recortes e gestos do aparelho. Com um campo de texto em foco a barra some, porque o teclado virtual ocupa o lugar dela. Campos têm letra de 16 px no celular, para o iOS não ampliar a página.

## Ícones

Só Lucide. Traço de 1,75, definido uma vez em `index.css`; 20 a 22 px na navegação e 16 a 20 px junto de texto. Verde no item ativo, neutro nos demais. Sem emoji.

## Componentes

| Componente | Uso |
| --- | --- |
| `Cartao` | Superfície padrão com título e ações |
| `Indicador` | Rótulo, valor e nota de apoio; `GrupoIndicadores` reúne até quatro, ou seis, em uma só superfície |
| `CampoSelecao` | Lista nativa com rótulo, para filtros e formulários |
| `CampoTexto` | Campo de formulário com rótulo, dica e erro; mostra ou oculta a senha |
| `CampoArea` | Texto longo, com os mesmos rótulo, dica e erro |
| `BotaoEnvio` | Botão principal de formulário; não envia duas vezes |
| `LinkInterno` | Link que mantém o ambiente (demonstração ou empresa) |
| `Selo` | Estado curto: neutro, positivo, alerta, crítico, info |
| `Abas` | Partes de um assunto, cada uma com endereço próprio. São links, com `aria-current` |
| `Expansivel` | Informação secundária, montada só ao abrir |
| `PainelFiltros` | Filtros à vista no computador e atrás de um botão no celular, com a quantidade em uso |
| `Tabela` | No celular, cada linha vira um cartão, com 20 por vez. Tabela genérica com legenda, colunas tipadas e estado vazio. Coluna com `ordenacao` tem botão no título e `aria-sort` |
| `Progresso` | Barra fina com `role="progressbar"` e texto equivalente. Usada na etapa e na execução do orçamento |
| `Paginacao` | Intervalo exibido, total e botões Anterior e Próxima |
| `Aviso` | Mensagem contextual: informação, alerta, confirmação ou falha. `anunciar` a lê em voz alta |
| `Botao` | Primário, secundário e discreto |
| `Estado*` | Carregando, erro com nova tentativa e vazio |
| `CabecalhoPagina` | Título, descrição e ações |
| `CartaoGrafico` | Gráfico com alternância para tabela |

## Cadastros

- A lista tem pesquisa, filtros, situação e o botão de criar. O nome abre a ficha.
- A ficha serve para consultar e editar. Sem permissão, os campos ficam bloqueados e o botão não aparece.
- Ao enviar com erro, cada campo diz o que corrigir e o foco vai ao primeiro deles. O que foi digitado nunca se perde.
- Inativar pede confirmação no próprio cartão e explica o efeito.

## Obras

- **Lista, cards e Kanban** mostram as mesmas obras filtradas. A visão e os filtros ficam no endereço; o termo pesquisado, não.
- **Kanban.** Uma coluna por etapa, com rolagem horizontal só dentro do quadro. No celular, colunas vazias somem e cada uma ocupa quase toda a tela. Arrastar é atalho do mouse: os botões de voltar e avançar fazem o mesmo por toque e teclado, e o foco acompanha o cartão. Suspensa, cancelada e concluída não se movem pelo quadro.
- **Página da obra.** Onze áreas em `Abas`; as que o perfil não pode ver não aparecem. Área que depende de módulo futuro mostra "Ainda não implementado" e a etapa prevista.
- Suspender, cancelar e concluir abrem um formulário curto no próprio cartão, com o motivo ou a data.

## Gráficos

Um eixo por gráfico, grade discreta, barras de até 24 px, legenda a partir de duas séries, dica ao passar o cursor. **Todo gráfico tem uma tabela equivalente** com os mesmos dados.

Nos gráficos por obra, clicar em uma barra aplica o filtro ou abre a obra. O campo "Obra" e a lista de obras fazem o mesmo pelo teclado.

## Navegação

**Celular.** Barra inferior com exatamente cinco opções, em `AREAS`: Início, Obras, Notas, Financeiro e Mais. Cada uma abre o primeiro módulo permitido da área; sem nenhum permitido, a opção não aparece. A página Mais reúne o restante por categoria. A opção continua destacada nas páginas internas da área.

**Computador.** Sete departamentos, na ordem de `GRUPOS`: Visão geral, Comercial, Obras, Suprimentos, Notas fiscais, Financeiro e Configurações. Fica aberto um por vez, começando pelo da página atual; departamento com um só módulo é link direto. Recolhido, o menu mostra os ícones e abre os módulos em um painel, que fecha com Esc.

A página ativa tem fundo, ícone e marcador verdes, além de `aria-current`.

## Dashboard no celular

Ordem fixa: resultado líquido e margem, receitas, custos, obras em andamento, alertas e ações rápidas. "Mais indicadores" e "Gráficos" ficam recolhidos. Tocar em um número abre o detalhe dele.

## Acessibilidade (WCAG 2.2 AA)

Link para pular ao conteúdo, foco visível, navegação completa por teclado, `aria-current` na rota ativa, título do documento por página, alvos de toque de 44 px no celular, contraste mínimo de 4,5:1 para texto.

## Texto de interface

Frases curtas, em português, com inicial maiúscula apenas na primeira palavra. Botões dizem o que acontece. Funcionalidade inexistente é identificada como tal: nunca há botão que finge funcionar.

# SolarDesk — instruções permanentes

SaaS de gestão para integradoras de energia solar. A **obra é o centro de custos**. Interface, documentação e commits em português do Brasil.

## Antes de alterar

Leia o que a tarefa tocar: `docs/ARQUITETURA.md` (camadas), `docs/REGRAS_DE_NEGOCIO.md` (RN-xx), `docs/MODELO_DE_DADOS.md`, `docs/BANCO_DE_DADOS.md`, `docs/BACKEND.md` (API em Python), `docs/DESIGN_SYSTEM.md`, `docs/ROADMAP.md` (etapa atual).

## Comandos

```bash
npm ci
npm run dev        # http://localhost:5173
npm run verify     # lint + typecheck + testes + build; obrigatório antes de concluir
npx vitest run src/domain/calculations   # só uma pasta
npx vitest run supabase   # migrations e RLS, em PostgreSQL em memória
npm run diagnostico   # conexão real com o Supabase; usa a rede e .env.local

# Em backend/, obrigatório ao mexer nele, nas migrations ou em contratos/
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest
uv run pytest -m integracao   # login e RLS com o Supabase em contêineres; exige Docker
```

## Limites de escopo

- Etapa atual: **08 — compras e fornecedores**, na numeração 01 a 14 do `ROADMAP.md`. Funcionam os cadastros, as obras, a importação de notas de compra, lidas pela API em Python, e os pedidos de compra. Orçamento por itens, recebimento, estoque, horas e financeiro seguem somente leitura. Não avance de etapa, não comece PDF, OCR ou consulta à SEFAZ nem implemente módulos operacionais sem aprovação explícita.
- Não crie novos cadastros, tabelas, APIs ou pagamentos até a etapa correspondente ser aprovada.
- `@supabase/*` só em `src/repositories/supabase`. No frontend, apenas a chave publicável; nunca Secret Key, Service Role Key ou senha do banco.
- Demonstração em `/demo` e empresa real em `/empresa/:id` nunca misturam dados. Links entre módulos usam `LinkInterno`; o ambiente vem de `useAmbiente`.
- Cadastro não tem exclusão, só inativação (RN-22). Saldo e custo de material nunca são digitados (RN-25).
- Etapa e situação da obra só mudam pelas funções de `GestaoDeObras`; `codigo` e `status` são do banco (RN-01, RN-26). Contrato e custo estimado ficam em `obras_valores`, nunca em `obras` (RN-28).
- Nota importada é só documento: não gera custo, título ou estoque, nem entra em indicador (RN-30). Ausente no XML é nulo, nunca zero (RN-31). Não diga que a nota foi validada na SEFAZ (RN-32).
- Pedido só muda por `salvar_pedido`, `mudar_pedido` e `vincular_nota_ao_pedido`; só a direção aprova (RN-33). Aprovado é custo comprometido, nunca realizado, título ou estoque (RN-34); encerrado continua no assumido, como "aguardando custo" (RN-02).
- Orçamento menos custo não é lucro, e zero por falta de registro é identificado como tal (RN-29).
- Antes de vender o sistema, é obrigatória a auditoria completa de segurança registrada no `ROADMAP.md`.
- Não simule funcionalidade inexistente. Use `Aviso` ou controle desabilitado com explicação.
- Nunca inclua dados pessoais, documentos fiscais reais, CPF/CNPJ ou credenciais. Os dados demonstrativos são fictícios.

## Regras de código

- Camadas: `pages/modules → services → repositories (contrato)`; cálculos em `domain/calculations`, puros. `data/demo` só é importado por `repositories/demo` e testes. O ESLint verifica.
- Nenhum valor financeiro é digitado em componente: indicadores vêm de um serviço.
- Dinheiro em `Centavos`, quantidade em `Milesimos`, percentual em `PontosBase`, sempre inteiros. Use `src/domain/calculations/dinheiro.ts`; nunca `*`, `/` ou `toFixed` diretamente sobre dinheiro. Divisão entre destinos: `ratear`.
- Cálculos não leem o relógio: recebem período e data de referência.
- Domínio nomeado em português sem acento (`Obra`, `calcularResultado`); termos técnicos em inglês (`props`, `router`).
- TypeScript estrito, sem `any`. Sem `console.log`.
- Nova regra ou fórmula: teste com o código RN e atualização de `REGRAS_DE_NEGOCIO.md` no mesmo commit.
- Nova entidade: tipo, contrato de repositório, dados demonstrativos, teste de integridade e `MODELO_DE_DADOS.md`.
- Novo módulo ou rota: registre em `src/modules/catalogo.ts`, com `grupo` (menu do computador) e `area` (barra do celular); menus e rotas derivam dele. Módulo da área `mais` entra também em `pages/Mais.tsx`. Cadastro novo reutiliza `ListaDeCadastro` e `FichaDeCadastro`. Módulo sem operação usa `CabecalhoModulo` e `ProximasEtapas`.
- Nova dependência só com justificativa em `ARQUITETURA.md`.

## Backend em Python

- Camadas: `rotas → servicos → repositorios (contrato)`; `calculos` e `validacoes` são puros. Regras para rotas novas em `docs/BACKEND.md`.
- Consulta ao Supabase sempre com o token da pessoa e a chave publicável. Nunca chave privilegiada, nem para contornar um erro.
- Rota de empresa declara `exigir_permissao(recurso, ação)`. A matriz de `validacoes/permissoes.py` muda junto com a migration.
- Dinheiro entra e sai em centavos `int`; a conta usa `Decimal` em `calculos/dinheiro.py`. Conta que exista nos dois lados tem casos em `contratos/`.
- Arquivo enviado é hostil: leitura em `leitores`, sem DTD, entidades ou rede, e com teste de recusa. XML de teste vem de `tests/nfe_ficticia.py`; nunca de nota real.
- Log nunca recebe token, dado pessoal, parâmetro ou corpo do pedido.
- No frontend, a API só é chamada por `repositories/api`. Não migre para ela o que já funciona direto no Supabase.

## Banco de dados

- Mudança só por nova migration em `supabase/migrations`; nunca edite uma já executada. Siga as "Regras para novas migrations" de `BANCO_DE_DADOS.md`.
- RLS nunca é desativado, nem há política para `anon`. Autorização vem de `membros_empresa`, nunca de metadados do usuário.
- Relação entre tabelas da empresa usa chave estrangeira composta com `empresa_id`.
- Nova tabela ou permissão: teste em `supabase/tests`. Nada destrutivo sem aprovação explícita.

## Regras de interface

- Tokens semânticos (`bg-superficie`, `text-texto-suave`), nunca hexadecimal em componente.
- Reutilize `components/ui`. Toda página trata carregamento, erro e vazio.
- Todo gráfico usa `CartaoGrafico`, com tabela equivalente.
- Mobile First: o essencial primeiro, o secundário em `Expansivel` ou `Abas`. A barra inferior tem exatamente cinco opções; não acrescente outra.
- Largura de celular vem de `useCelular`. Use `Tabela` (vira cartões), `PainelFiltros` e alvos de toque de 44 px.
- Ícones só de `lucide-react`, sem `strokeWidth` próprio nem emoji. Ação rápida só aparece se funciona e o perfil pode usar.
- Confira nos dois temas e em 360, 390, 430, 768, 1024 e 1440 px, por teclado também.

## Tributos

Não escreva alíquotas ou regras legais no código. Destacado, recuperável, devido e pago são valores separados (RN-06). Regras futuras são parametrizadas e validadas por contador (RN-07).

## Git

Commits pequenos no padrão `tipo: descrição` (`feat`, `fix`, `docs`, `test`, `chore`, `ci`). Não envie direto à `main`. Ao terminar uma etapa, atualize `docs/ROADMAP.md`.

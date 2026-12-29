# SolarDesk

**Gestão, Controle e Lucratividade** para empresas integradoras de energia solar fotovoltaica.

O SolarDesk mostra onde a empresa ganha dinheiro, onde perde e quais obras são mais lucrativas. A obra é o centro de custos: receitas, materiais, mão de obra, fornecedores, tributos, garantias e pós-obra convergem para ela.

> **Fase atual: 3.1, cadastro e gestão de obras.** É possível criar conta, cadastrar a empresa, convidar a equipe, manter os cadastros e acompanhar cada obra, do planejamento à conclusão. Compras, estoque, horas e financeiro ainda são somente leitura: os indicadores da empresa real começam zerados, e os dados fictícios ficam na demonstração, em `/demo`. Não há leitura de notas fiscais nem cálculo tributário oficial. A auditoria completa de segurança está pendente e é obrigatória antes da comercialização.

## Como executar

Requer Node.js 22.22.2 ou mais recente.

```bash
npm ci
npm run dev
```

Abra <http://localhost:5173>.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes |
| `npm run lint` | ESLint, incluindo as fronteiras entre camadas |
| `npm run typecheck` | Verificação TypeScript |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Serve o build localmente |
| `npm run verify` | Lint, tipos, testes e build |
| `npm run diagnostico` | Testa a conexão real com o Supabase |

### API em Python

Opcional: hoje só o teste de conexão a usa. Execução, hospedagem e segurança em [BACKEND](docs/BACKEND.md).

```bash
cd backend && cp .env.example .env && uv sync
uv run uvicorn app.principal:criar_app --factory --reload
```

### Supabase

A demonstração, em <http://localhost:5173/demo>, funciona sem configuração. O login e as empresas exigem um projeto do Supabase preparado conforme [BANCO_DE_DADOS](docs/BANCO_DE_DADOS.md):

```bash
cp .env.example .env.local   # preencha com a URL e a chave publicável do projeto
npm run diagnostico
```

Na interface, use **Configurações → Testar conexão**. No GitHub, as mesmas variáveis ficam em **Settings → Secrets and variables → Actions → Variables**. Nunca use a Secret Key, a Service Role Key ou a senha do banco.

## O que já funciona

- Criação de conta, confirmação de e-mail, login, recuperação de senha e logout
- Cadastro de empresas, logotipo, convites, equipe e oito perfis de acesso
- Empresas isoladas no banco por Row Level Security, com seleção para quem participa de mais de uma
- Cadastros de clientes, fornecedores, mão de obra, materiais e categorias de custo, com pesquisa, filtros, paginação, inativação e auditoria
- Obras: cadastro com código automático, nove etapas, suspensão, cancelamento e arquivamento, em lista, cards ou Kanban, com filtros por cliente, período e situação
- Página da obra em 11 áreas, com dados técnicos, equipe, histórico, contrato e execução do orçamento
- Barra inferior com cinco opções no celular e menu por departamentos, expansível e recolhível, no computador
- Dashboard do celular com o essencial primeiro, tabelas em cartões e filtros recolhidos
- Dashboard executivo com 14 indicadores e oito gráficos interativos, cada um com tabela equivalente
- Filtros por período (3, 6 ou 12 meses, ou um único mês) e por obra, guardados no endereço da página
- Central de alertas com oito tipos de situação que pedem ação
- Indicadores mês a mês e lucratividade por obra e por cliente
- Consulta de clientes, contratos, estoque, compras, mão de obra, títulos, tributos e pós-obra
- Central fiscal: estrutura visual, histórico filtrável, produtos, tributos e vínculo com obras
- Diagnóstico da conexão com o Supabase e com a API
- API em Python que confere sessão, empresa e permissões
- Temas claro e escuro

## O que ainda não existe

Orçamento por itens, datas planejadas por etapa, documentos da obra, lançamento de custos, compras, movimentação de estoque, folha de pagamento, envio de convite por e-mail, importação e leitura de arquivos, baixas financeiras, exportação de relatórios e regras tributárias. O plano está no [roadmap](docs/ROADMAP.md).

## Tecnologias

React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 8, Recharts 3, Lucide React e cliente do Supabase. Testes com Vitest, Testing Library e axe. No backend, Python 3.13, FastAPI, Pydantic e Pytest.

## Publicação no GitHub Pages

O workflow [`publicar.yml`](.github/workflows/publicar.yml) verifica e publica o site a cada envio à `main`. Antes da primeira publicação:

1. Em **Settings → Pages → Build and deployment**, escolha **GitHub Actions** como origem.
2. Se o repositório for privado, confirme o plano: no GitHub Free, o Pages só está disponível para repositórios públicos. Nos planos pagos, o site continua público na internet mesmo com o repositório privado.

O caminho base é preenchido com o nome do repositório. Para reproduzir localmente:

```bash
VITE_BASE_PATH=/SolarDesk/ npm run build
VITE_BASE_PATH=/SolarDesk/ npm run preview
```

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [PROJETO](docs/PROJETO.md) | Objetivo, módulos, escopo e glossário |
| [ARQUITETURA](docs/ARQUITETURA.md) | Camadas, decisões e integração futura |
| [REGRAS_DE_NEGOCIO](docs/REGRAS_DE_NEGOCIO.md) | Regras RN-01 a RN-29 e fórmulas |
| [MODELO_DE_DADOS](docs/MODELO_DE_DADOS.md) | Entidades e integridade |
| [BANCO_DE_DADOS](docs/BANCO_DE_DADOS.md) | Tabelas, segurança, perfis e execução no Supabase |
| [BACKEND](docs/BACKEND.md) | API em Python: segurança, execução, hospedagem e preparação fiscal |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Cores, componentes e acessibilidade |
| [PWA](docs/PWA.md) | Avaliação para instalar no celular |
| [ROADMAP](docs/ROADMAP.md) | Fases e decisões em aberto |
| [CLAUDE.md](CLAUDE.md) | Instruções permanentes de desenvolvimento |

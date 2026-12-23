# SolarDesk

**Gestão, Controle e Lucratividade** para empresas integradoras de energia solar fotovoltaica.

O SolarDesk mostra onde a empresa ganha dinheiro, onde perde e quais obras são mais lucrativas. A obra é o centro de custos: receitas, materiais, mão de obra, fornecedores, tributos, garantias e pós-obra convergem para ela.

> **Fase atual: fundação.** Esta versão é uma demonstração somente leitura, com dados fictícios. Não há banco de dados, autenticação, leitura de notas fiscais nem cálculo tributário oficial.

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

## O que já funciona

- Navegação entre os 13 módulos, com menu recolhível e gaveta no celular
- Dashboard executivo com período de 3, 6 ou 12 meses, indicadores e seis gráficos com tabela equivalente
- Obras como centro de custos, com previsto, comprometido e realizado
- Consulta de clientes, contratos, estoque, compras, mão de obra, títulos, tributos e pós-obra
- Central fiscal: estrutura visual, histórico filtrável, produtos, tributos e vínculo com obras
- Temas claro e escuro

## O que ainda não existe

Cadastro ou edição de qualquer informação, importação e leitura de arquivos, banco de dados, login, baixas financeiras, relatórios e regras tributárias. O plano está no [roadmap](docs/ROADMAP.md).

## Tecnologias

React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 8, Recharts 3 e Lucide React. Testes com Vitest, Testing Library e axe.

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
| [REGRAS_DE_NEGOCIO](docs/REGRAS_DE_NEGOCIO.md) | Regras RN-01 a RN-15 e fórmulas |
| [MODELO_DE_DADOS](docs/MODELO_DE_DADOS.md) | Entidades e integridade |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Cores, componentes e acessibilidade |
| [ROADMAP](docs/ROADMAP.md) | Fases e decisões em aberto |
| [CLAUDE.md](CLAUDE.md) | Instruções permanentes de desenvolvimento |

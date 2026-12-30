# Backend em Python

API em FastAPI, na pasta `backend/`. O SolarDesk passa a ter três partes: **React** (telas), **Supabase** (dados, login, RLS) e **Python** (processamentos que não cabem no navegador).

> **Situação:** no ar desde 29/12/2026, em <https://solardesk-api.onrender.com/api/v1/saude>, no plano gratuito do Render, só para desenvolvimento. Só a importação de notas depende dela: cadastros, obras, login e empresas falam direto com o Supabase. O Render a atualiza depois de cada merge que mexa em `backend/`, sem esperar as verificações da `main`: só faça o merge com as do pull request verdes. [Confira a cada publicação](#colocar-a-api-no-ar-render).

## O que vai para cada lado

| Continua no Supabase, direto do navegador | Vai para a API em Python |
| --- | --- |
| Login, sessão, convites, empresas | Leitura de XML, PDF e OCR |
| Cadastros e consultas simples, protegidos por RLS | Operações com várias etapas e regras, como confirmar uma nota e gerar títulos, estoque e custos |
| Logotipos | Cálculos pesados: motor de lucratividade, consolidações |

Um módulo que já funciona só migra se houver um motivo concreto.

## Como um pedido é atendido

```
navegador ──(token da sessão)──► API ──(chave publicável + o mesmo token)──► Supabase, com o RLS da pessoa
```

1. O frontend envia o token da sessão no cabeçalho `Authorization`.
2. A API confere o token (tabela abaixo).
3. Em rotas de empresa, consulta o vínculo no banco **a cada pedido**. Vínculo revogado ou empresa suspensa valem no pedido seguinte.
4. Confere a permissão do perfil (RN-19) e recusa cedo, com mensagem clara.
5. Consulta o Supabase **em nome da pessoa**. O RLS continua sendo quem protege: um erro na API não abre dados de outra empresa.

A API não tem Secret Key, Service Role Key nem senha do banco, e **se recusa a iniciar** se encontrar uma chave privilegiada.

| Assinatura do token | Quem confere |
| --- | --- |
| ES256 ou RS256 (chaves de assinatura do Supabase) | A própria API, com as chaves públicas do projeto, guardadas por 10 minutos |
| HS256 (segredo legado) | O Supabase Auth, a cada pedido. O segredo permitiria criar tokens em nome de qualquer um e nunca vem para a API |

Os dois casos são [os recomendados pelo Supabase](https://supabase.com/docs/guides/auth/jwts), e a escolha é automática. Limite conhecido: no primeiro caso, quem sai da conta ainda tem um token válido até ele vencer (uma hora, por padrão), como já acontece na Data API.

## Pastas

| Pasta em `backend/app` | Responsabilidade | Não pode |
| --- | --- | --- |
| `principal.py` | Monta a aplicação: fontes, erros, CORS, rotas | Conter regra |
| `configuracao.py` | Lê e valida as variáveis de ambiente | Ser lida fora de `principal.py` e `repositorios` |
| `rotas` | Endereços, documentação e dependências (`Pessoa`, `VinculoDaEmpresa`, `exigir_permissao`) | Acessar repositório |
| `servicos` | Casos de uso | Conhecer HTTP ou Supabase |
| `modelos` | Formato do que entra e sai (Pydantic) | Conter regra |
| `leitores` | Transformam um arquivo em `NotaLida`. Hoje, `nfe.py` | Acessar rede, disco ou banco |
| `validacoes` | Token, matriz de permissões e dígitos verificadores | Acessar a rede |
| `calculos` | Funções puras, com `Decimal` | Ler relógio, rede ou banco |
| `repositorios` | Contratos e a implementação com o Supabase | Conter regra |
| `nucleo` | Erros, logs e identificação de pedidos | Conhecer o negócio |

## Endereços

| Endereço | Exige login | O que devolve |
| --- | --- | --- |
| `GET /api/v1/saude` | Não | Situação e versão. Não consulta o Supabase |
| `GET /api/v1/eu` | Sim | A pessoa e as empresas dela |
| `GET /api/v1/empresas/{empresa_id}/acesso` | Sim | Perfil e permissões na empresa |
| `POST /api/v1/empresas/{empresa_id}/notas/analise` | Sim, com permissão de criar notas | Prévia do XML enviado. Não grava a nota |
| `POST /api/v1/empresas/{empresa_id}/notas` | Sim, com permissão de criar notas | Grava a nota e devolve o id. Repetir devolve a mesma, com `resultado: repetida` |
| `GET /api/v1/docs` e `/openapi.json` | Não | Documentação interativa e especificação OpenAPI |

Toda falha tem o mesmo formato, e `id_requisicao` localiza a linha no log:

```json
{ "erro": { "codigo": "empresa_sem_acesso", "mensagem": "Você não tem acesso a esta empresa.", "campos": [], "id_requisicao": "…" } }
```

- Empresa inexistente, alheia ou suspensa têm a mesma resposta, para não revelar qual é o caso.
- Entrada inválida (422) diz o campo e o motivo, sem repetir o valor recebido.
- O log é JSON, uma linha por pedido, com o modelo da rota. **Nunca** guarda token, chave, parâmetros, corpo, nome ou e-mail. De um erro inesperado ficam o tipo e as linhas do código.
- O CORS aceita só os sites de `ORIGENS_PERMITIDAS`, só `GET` e `POST` e só os cabeçalhos `Authorization` e `Content-Type`, sem cookies.
- O corpo do pedido vai até 1,5 MB, contado enquanto chega: um tamanho declarado falso não passa.

## Executar no computador

Requer o [uv](https://docs.astral.sh/uv/getting-started/installation/), que instala o Python 3.13 e as versões exatas do `uv.lock`.

```bash
cd backend
cp .env.example .env        # os mesmos valores do frontend
uv sync
uv run uvicorn app.principal:criar_app --factory --reload
```

Abra <http://localhost:8000/api/v1/docs>. Para ligar o frontend, ponha `VITE_API_URL=http://localhost:8000` no `.env.local` da raiz e use **Configurações → Preferências → Testar API**.

| Comando, em `backend/` | O que faz |
| --- | --- |
| `uv run pytest` | Testes sem rede |
| `uv run pytest -m integracao` | Login, RLS e isolamento com os serviços do Supabase em contêineres. Exige Docker |
| `uv run ruff check .` e `uv run ruff format .` | Lint, com regras de segurança, e formatação |
| `uv run mypy` | Tipos, em modo estrito |

## Variáveis de ambiente da API

| Variável | Exemplo | Observação |
| --- | --- | --- |
| `SUPABASE_URL` | `https://seu-projeto.supabase.co` | A mesma do frontend |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | A mesma do frontend. Nunca a secreta |
| `ORIGENS_PERMITIDAS` | `https://carlosmagnoi.github.io` | Separadas por vírgula, sem caminho e sem barra no final |
| `AMBIENTE` | `producao` | Em produção, só endereços https |
| `NIVEL_LOG` | `INFO` | Opcional |

## Hospedagem

O frontend continua no GitHub Pages. A API é um contêiner (`backend/Dockerfile`) e roda em qualquer serviço que os aceite. Valores consultados em 29/12/2026, em dólar; confira antes de contratar.

| Opção | Gratuito | Limitações | Depois |
| --- | --- | --- | --- |
| **Render** (recomendada para desenvolver) | [750 horas por mês](https://render.com/docs/free), 512 MB de memória | Adormece após 15 minutos e leva cerca de 1 minuto para acordar. 5 GB de tráfego por mês. Sem região no Brasil. O próprio Render diz para não usar em produção | [US$ 7 por mês](https://render.com/pricing), sem adormecer, com 512 MB |
| **Google Cloud Run** (candidata para produção) | [2 milhões de pedidos, 180 mil vCPU-segundos e 360 mil GiB-segundos por mês](https://cloud.google.com/run/pricing?hl=pt-br) | Exige conta de faturamento com cartão, e passar do limite gera cobrança. Configuração mais trabalhosa | Paga pelo uso. Tem região em São Paulo |
| **Vercel** | [1 milhão de chamadas e 4 horas de CPU por mês](https://vercel.com/docs/plans/hobby) | O plano gratuito é só para uso não comercial, o que exclui o SolarDesk com clientes | US$ 20 por pessoa por mês |
| **Koyeb** | Só dentro de um plano pago, para contas novas ([análise de terceiros](https://fastero.com/blog/koyeb-free-tier)) | — | US$ 29 por mês |
| **Railway** e **Fly.io** | Créditos pequenos de uso ([levantamento de terceiros](https://klymentiev.com/blog/free-hosting-list)) | US$ 1 por mês no Railway. O Fly.io exige cartão | Pagam-se pelo uso |

**Por que o Render agora:** cria-se sem cartão e, sem cartão, estourar o limite suspende o serviço em vez de cobrar. **Quando trocar:** ao ter clientes usando a API. Leitura de PDF e OCR consomem mais memória que 512 MB e pedirão um plano maior; o custo deve ser medido naquela fase.

### Colocar a API no ar (Render)

1. Entre em [dashboard.render.com](https://dashboard.render.com) com a conta do GitHub e autorize só o repositório `SolarDesk`. Não cadastre cartão.
2. **New → Blueprint**, escolha o repositório. O Render lê o `render.yaml`, que já define o plano gratuito.
3. Preencha `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` com os mesmos valores que estão no GitHub.
4. Ao terminar, abra `https://<endereço do serviço>/api/v1/saude`. Deve aparecer `"situacao":"funcionando"`.
5. No GitHub, em [Settings → Secrets and variables → Actions → Variables](https://github.com/carlosmagnoi/SolarDesk/settings/variables/actions), crie `VITE_API_URL` com esse endereço, sem `/api/v1` e sem barra no final.
6. Em [Actions → Publicar demonstração](https://github.com/carlosmagnoi/SolarDesk/actions/workflows/publicar.yml), clique em **Run workflow**. O endereço só entra no site em uma nova publicação.
7. No site, entre na sua empresa e use **Configurações → Preferências → Testar API**. As duas verificações devem responder.

Nada muda no Supabase: nenhum SQL, nenhuma configuração de autenticação.

**Confira a API depois de cada merge que mexa em `backend/`.** Após o PR 14, com a opção **After CI Checks Pass**, as verificações do GitHub passaram e, 13 minutos depois, o Render ainda servia a versão anterior. A causa não foi identificada, e o `render.yaml` passou a usar **On Commit**. Se acontecer de novo, use **Manual Deploy → Deploy latest commit** no serviço `solardesk-api`. `/api/v1/saude` não basta para conferir, porque responde igual nas duas versões: teste uma rota nova, que sem login deve dar 401, e não 404.

## Importação de NF-e por XML

```
tela ──(XML em base64)──► /notas/analise ──► prévia ──► conferência da pessoa
tela ──(o mesmo XML + decisão)──► /notas ──► lê de novo ──► importar_nota (uma transação no banco)
```

- **A confirmação relê o arquivo.** Os valores gravados nunca são os que a tela enviou, e nada fica guardado entre os dois pedidos.
- **O arquivo é hostil.** Até 1 MB e um por pedido. DTD e entidades são recusadas antes da leitura e desligadas no `lxml`, que também não acessa a rede nem aceita árvores gigantes. Só codificações compatíveis com ASCII.
- **O que é conferido:** modelo 55, leiaute 4.00, dígito da chave, chave contra UF, mês, emitente, série e número, protocolo contra chave, formato de cada campo e nota emitida pela própria empresa.
- **O que não é:** assinatura digital e situação na SEFAZ (RN-32).
- **O total da nota é conferido com as parcelas:** produtos, desconto, frete, seguro, outras despesas e tributos que somam. Se não fechar, a prévia traz o aviso `total_divergente` e o valor fica como está no arquivo. Nota de importação fica fora, porque a soma dela segue outra regra.
- **O banco confere de novo.** `importar_nota` abre o XML e recusa valores diferentes dos do arquivo, mesmo que a chamada não tenha passado pela API. Campo novo gravado pela API precisa entrar também em `privado.nota_confere_com_xml`.
- **Tributos não extraídos** (ISS, regime monofásico, devolução de IPI e outros) geram o aviso `tributo_nao_reconhecido` e continuam no XML original.
- **Histórico.** Cada recusa fica em `importacoes_fiscais` com o motivo e o nome do arquivo, sem o conteúdo. O log da API guarda só o código e o nome da tag.

| Código | HTTP | Quando |
| --- | --- | --- |
| `arquivo_grande` | 413 | Acima de 1 MB |
| `xml_invalido`, `xml_inseguro` | 422 | Não é XML, ou traz DTD ou entidades |
| `nao_e_nfe`, `modelo_nao_aceito`, `versao_nao_aceita` | 422 | Outro documento, modelo ou leiaute |
| `nota_incompleta`, `chave_de_acesso_invalida` | 422 | Campo ausente ou fora do formato; chave incoerente |
| `nota_nao_autorizada`, `nota_propria` | 422 | O protocolo diz que não foi autorizada; a empresa é a emitente |
| `fornecedor_ausente`, `registro_indisponivel`, `dados_recusados` | 422 | Falta confirmar o fornecedor; obra de outra empresa; recusa do banco. Nada é gravado |

Os testes usam XML inventados por `tests/nfe_ficticia.py`. Nunca inclua uma nota real no repositório.

## Preparação para as próximas etapas fiscais

**Nada disto está implementado.** É onde cada parte entrará, sem mudar o que existe.

| Módulo futuro | Onde entra | Já existe para ele |
| --- | --- | --- |
| PDF e OCR | Extratores atrás de um contrato em `repositorios/contratos.py`, para trocar de biblioteca sem tocar nos serviços | — |
| Identificação de materiais | `servicos/materiais.py` | `materiais_fornecedores`: código por fornecedor |
| Tributos recuperáveis e devidos | `calculos/`, separados do que o documento informa (RN-06) | `notas_fiscais_tributos`. Regras parametrizadas e validadas por contador (RN-07) |
| Distribuição de itens entre obras | Tabela nova, ligada a `notas_fiscais_itens (empresa_id, id)` | `ratear`, sem perder centavo (RN-04) |
| Cálculos financeiros e motor de lucratividade | `calculos/` | `contratos/dinheiro.json` garante o mesmo resultado em Python e TypeScript |

Decisões que já valem para eles:

- **PDF e OCR produzirão a mesma `NotaLida` do XML.** Dali em diante o caminho é um só. O rascunho guarda de onde veio cada campo, e nada vira custo, título ou estoque sem conferência humana (RN-15).
- **Processamento demorado não segura o pedido.** Em PDF e OCR, o arquivo vai para um espaço privado do Supabase Storage, uma tabela registra a situação e a tela acompanha. A tabela e a política de RLS virão em migration própria.
- **Repetir é seguro.** Enviar a mesma nota duas vezes não duplica lançamento (RN-13).
- **Gravação em várias tabelas é uma função SQL chamada em nome da pessoa**, em uma só transação, como `cadastrar_empresa`. Um processamento que precise continuar sem a pessoa conectada exigirá decidir, com aprovação, uma credencial própria e restrita.

## Regras para novas rotas

- Rota de empresa fica em `/empresas/{empresa_id}/…` e declara `Annotated[Vinculo, Depends(exigir_permissao("recurso", "ação"))]`.
- Modelo de entrada recusa campo desconhecido (`extra="forbid"`). Dinheiro é `int`, em centavos; nunca `float`.
- Consulta ao Supabase sempre com o token da pessoa.
- Teste obrigatório: outra empresa, perfil sem permissão e pedido sem token.
- Mudança que quebre quem já usa a API vai para `/api/v2`.
- Permissão nova: migration e `validacoes/permissoes.py` juntas. Um teste compara as duas.

## Decisões

| Decisão | Motivo |
| --- | --- |
| `lxml` para ler XML | Pedido pelo responsável. Lê com DTD, entidades e rede desligadas de forma explícita. Versão 6.1 ou mais recente, por causa da CVE-2026-41066 |
| XML original em tabela do banco, e não no Storage | Nota e arquivo são gravados na mesma transação: não há nota sem arquivo nem arquivo solto. Fica privado pelo mesmo RLS. São poucos KB por nota; reavaliar com PDF e fotos |
| `httpx2` em vez do SDK do Supabase para Python | A API só faz leituras simples e chama funções com o token de cada pessoa. O SDK guarda a sessão no cliente, o que em um servidor compartilhado traz o risco de misturar pessoas. Reavaliar com o Storage, na fase fiscal |
| `httpx2` em vez de `httpx` | É a continuação mantida do projeto, e a que o FastAPI passou a pedir nos testes |
| Dinheiro em centavos inteiros na entrada e na saída, `Decimal` na conta | O banco e o frontend já usam centavos (RN-10). `Decimal` evita erro de ponto flutuante nas divisões |
| `uv` com `uv.lock` | Versões exatas e conferidas por hash, iguais no computador, nos testes e na hospedagem |
| Matriz de permissões repetida em Python | Recusa clara antes de ir ao banco. O teste impede que as duas se afastem |

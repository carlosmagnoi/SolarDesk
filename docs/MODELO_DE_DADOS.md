# Modelo de dados

Os tipos ficam em `src/domain/types`. Este documento descreve o modelo compartilhado por todos os módulos e a correspondência prevista com o PostgreSQL (Supabase).

As tabelas já escritas estão em [BANCO_DE_DADOS.md](./BANCO_DE_DADOS.md).

## Relações

```mermaid
erDiagram
  EMPRESA ||--o{ OBRA : possui
  CLIENTE ||--o{ CONTRATO : assina
  CONTRATO ||--|| OBRA : origina
  OBRA ||--o{ ITEM_ORCAMENTO : preve
  OBRA ||--o{ PEDIDO_COMPRA : compromete
  FORNECEDOR ||--o{ PEDIDO_COMPRA : atende
  PEDIDO_COMPRA ||--o{ MOVIMENTO_ESTOQUE : "e consumido por"
  MATERIAL ||--o{ MOVIMENTO_ESTOQUE : movimenta
  OBRA ||--o{ MOVIMENTO_ESTOQUE : consome
  OBRA ||--o{ APONTAMENTO_MAO_DE_OBRA : recebe
  EQUIPE ||--o{ APONTAMENTO_MAO_DE_OBRA : registra
  OBRA ||--o{ DESPESA : "despesa direta"
  OBRA ||--o{ CHAMADO_POS_OBRA : gera
  OBRA ||--o{ GARANTIA : cobre
  NOTA_FISCAL ||--|{ ITEM_NOTA_FISCAL : contem
  NOTA_FISCAL ||--o{ RATEIO_NOTA_FISCAL : distribui
  OBRA ||--o{ RATEIO_NOTA_FISCAL : recebe
  NOTA_FISCAL ||--o{ TITULO_FINANCEIRO : gera
  APURACAO_TRIBUTARIA ||--o{ TITULO_FINANCEIRO : gera
  TITULO_FINANCEIRO ||--o{ BAIXA : liquida
```

## Convenções

| Conceito | TypeScript | PostgreSQL previsto |
| --- | --- | --- |
| Identificador | `string` | `uuid` |
| Dinheiro | `Centavos` (inteiro) | `bigint` |
| Quantidade | `Milesimos` (inteiro) | `bigint` |
| Percentual | `PontosBase` (inteiro) | `integer` |
| Data | `DataISO` (`AAAA-MM-DD`) | `date` |
| Competência | `Competencia` (`AAAA-MM`) | `date` (dia 1) |
| Enumeração | união de literais | `text` + `CHECK` |

Toda entidade tem `id` e `empresaId`. O banco acrescenta `criado_em`, `criado_por` e `atualizado_em`.

## Entidades

| Entidade | Papel | Campos principais |
| --- | --- | --- |
| `Cliente` | Contratante | nome, tipo (PF/PJ), cidade, uf |
| `Contrato` | Venda formalizada | numero, clienteId, obraId, valor, dataAssinatura, status |
| `Obra` | **Centro de custos** | codigo, contratoId, clienteId, etapa, situacao, status (derivado), arquivada, potenciaWp, datas |
| `ItemOrcamento` | Custo previsto | obraId, categoria, valorPrevisto |
| `Fornecedor` | Origem de compras | nome, segmento |
| `PedidoCompra` | Custo comprometido ou aguardando custo | fornecedorId, obraId (nulo sem obra), categoria, valor, status |
| `Material` | Item de estoque | codigo, descricao, unidade, classificacao, estoqueMinimo |
| `MovimentoEstoque` | Entrada, saída para obra ou devolução | materialId, quantidade, custoUnitario, obraId, pedidoId |
| `Equipe` | Mão de obra | nome, especialidade |
| `Funcionario` | Pessoa da empresa | nome, funcao |
| `CategoriaDeCusto` | Classificação dos custos | codigo, nome, grupo, natureza, classificacao |
| `ApontamentoMaoDeObra` | Horas por obra | equipeId, obraId, data, horas, custoHora |
| `Despesa` | Direta (com obra) ou operacional (sem obra) | obraId, categoria, valor, data, pedidoId |
| `NotaFiscal` | Documento fiscal | tipo, numero, itens, rateios, tributos, status de validação |
| `TituloFinanceiro` | A pagar ou a receber | tipo, origem, parcela, valor, vencimento, baixas |
| `ApuracaoTributaria` | Tributo por competência | incidencia, debitos, creditos, devido |
| `ChamadoPosObra` | Garantia, retrabalho ou manutenção | obraId, tipo, status, custos |
| `Garantia` | Cobertura contada da conclusão da obra | obraId, cobertura, inicio, fim |

A **receita** não é uma entidade própria: faturamento é a `NotaFiscal` de saída, e recebimento é a baixa do título a receber.

## Fichas dos cadastros

As entidades acima são o que os cálculos e as listas usam. A ficha completa, que só a tela de cadastro lê e grava, tem tipo próprio em `src/domain/types/cadastros.ts`. Nela, texto não informado é `''`, e o banco guarda nulo.

| Tipo | Papel |
| --- | --- |
| `FichaCliente`, `FichaFornecedor`, `FichaFuncionario`, `FichaMaterial`, `FichaCategoria` | Campos editáveis de cada cadastro |
| `Remuneracao` | Valores de uma pessoa, com permissão própria (RN-23) |
| `Interacao` | Contato com o cliente: tipo, data e descrição (RN-22) |
| `CodigoNoFornecedor` | Código e descrição que um fornecedor usa para um material (RN-25) |
| `ConsultaCadastro` | Pesquisa, filtros, ordem e página de uma lista |

`Remuneracao`, `Interacao` e `CodigoNoFornecedor` existem só no banco: a demonstração é uma consulta sem gravação e não tem dados fictícios deles. A formação de equipes não tem tabela: a pessoa já tem função, especialidade e a chave composta que a futura `equipes` usará.

## Ficha da obra

Fica em `src/domain/types/obras.ts` e é lida só na página da obra. A lista e os cálculos usam `Obra`.

| Tipo | Papel |
| --- | --- |
| `FichaObra` | Campos editáveis: endereço, responsáveis, equipe, dados técnicos, valores (RN-28), datas e observações |
| `DetalhesObra` | Ficha, motivo da situação e pessoas ligadas à obra |
| `EventoDaObra` | Uma linha do histórico: criação, etapa, situação ou arquivamento (RN-26) |
| `AndamentoObra` | Mudança de etapa ou situação, com motivo ou data de conclusão |

A demonstração tem fichas e históricos fictícios, coerentes com contratos, orçamentos e status; `integridade.test.ts` confere.

## Nota importada

Fica em `src/domain/types/notas.ts`. É o documento de compra como está no XML, separado de `NotaFiscal`, que alimenta os cálculos da demonstração (RN-30). Nela, `null` é ausente e zero é zero informado (RN-31).

| Tipo | Papel |
| --- | --- |
| `NotaFiscalLida`, `ParticipanteDaNota` | Identificação, emitente, destinatário, totais e avisos |
| `ItemDaNotaFiscal` | Produto. Quantidade e unitário são texto decimal, para não perder casas |
| `TributoDaNotaFiscal` | Tributo de um item ou do total, com base, alíquota e valor informados |
| `PreviaDaNota` | O que foi lido, o fornecedor encontrado e se a nota já existe |
| `ConfirmacaoDaNota`, `DestinoDaNota` | Decisão da pessoa: destinação, obra e categoria do fornecedor novo |
| `NotaImportada`, `NotaNaLista` | Nota gravada, na página e na lista |
| `TentativaDeImportacao` | Uma linha do histórico, inclusive de arquivos recusados |

Existem só no banco: a demonstração não recebe arquivos. A futura distribuição de itens entre obras apontará para o item, que tem identidade própria.

## Pedido de compra

Fica em `src/domain/types/compras.ts`. `PedidoCompra` é o resumo que alimenta os cálculos, igual na demonstração e na empresa real; os tipos abaixo só existem no banco, porque a demonstração não grava.

| Tipo | Papel |
| --- | --- |
| `FichaPedido`, `ItemDoPedido` | O que a pessoa preenche. O total não entra: é calculado (RN-34) |
| `PedidoDetalhado` | Pedido gravado, com número, situação, versão, notas e histórico |
| `PedidoNaLista`, `FiltrosDePedidos` | Lista e filtros |
| `NotaDoPedido` | Nota vinculada, ou disponível para vincular, com ambiente, destinação e obra para os avisos (RN-35) |
| `EventoDoPedido` | Uma linha do histórico (RN-33) |
| `CompraDoMaterial` | Preço de um material em um pedido aprovado ou encerrado |

## Entidade derivada: `LancamentoCusto`

O razão de custos **não é digitado**: é consolidado por `consolidarCustos` a partir dos documentos de origem.

| Origem | Categoria |
| --- | --- |
| Movimento `saida_obra` / `devolucao_obra` | `materiais` |
| Apontamento de mão de obra | `mao_de_obra` |
| Despesa com `obraId` | `servicos_terceiros` ou `logistica` |
| Custo de chamado de pós-obra | `pos_obra` |

No banco poderá ser uma visão ou uma tabela alimentada por gatilho, com `UNIQUE (origem_tipo, origem_id)`.

## Integridade exigida

1. Σ rateios da nota = total da nota = Σ itens.
2. Σ títulos da nota = total da nota.
3. Σ baixas ≤ valor do título.
4. Saída de material ≤ saldo em estoque.
5. Toda referência (`obraId`, `clienteId`…) existe.
6. Chaves da RN-13 são únicas.

Os testes de `src/data/demo` conferem as seis regras no conjunto demonstrativo.

## Acesso

| Tipo | Papel |
| --- | --- |
| `Usuario` | Pessoa conectada: id, e-mail e nome de exibição |
| `VinculoEmpresa` | Empresa que a pessoa pode abrir, com `PerfilAcesso` e versão do logotipo |
| `DadosEmpresa` | Dados cadastrais da empresa (RN-20) |
| `Membro` | Pessoa da equipe, com perfil e situação |
| `Convite` / `ConviteRecebido` | Convite visto pela empresa / por quem o recebeu (RN-21) |

Existem só no banco: a demonstração não tem login, então não há dados fictícios deles.

`Obra.contratoId` é nulo nas obras reais, porque o banco ainda não tem contratos.

## Entidades previstas para etapas futuras

`Proposta`, `RateioDoItem`, `ParametroTributario`, `ContaBancaria`, `Inventario`.

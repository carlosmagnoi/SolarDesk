# Regras de negócio

Cada regra tem um código estável (RN-xx), usado em testes e comentários. Mudança de regra exige atualizar este arquivo no mesmo commit.

## Obra e custos

**RN-01 — Obra como centro de custos.** Toda obra tem `id` único e imutável e um `codigo` legível também único (`OB-2026-001`). O banco gera o código na criação, com ano e sequência próprios de cada empresa, e ele nunca muda nem é reaproveitado. Todo custo direto aponta para exatamente uma obra. O que não pertence a obra é despesa operacional.

**RN-02 — Estágios de custo.**

| Estágio | Definição | Origem |
| --- | --- | --- |
| Previsto | Soma dos itens do orçamento | `ItemOrcamento` |
| Comprometido | Para cada pedido aprovado: `max(0, valor do pedido − realizado vinculado ao pedido)` | `PedidoCompra` |
| Aguardando custo | Para cada pedido encerrado: `max(0, valor do pedido − realizado vinculado ao pedido)` | `PedidoCompra` |
| Realizado | Soma dos lançamentos de custo da obra | `LancamentoCusto` |

- Assumido = realizado + comprometido + aguardando custo. Não é uma previsão de custo final: horas e despesas futuras ainda sem pedido não aparecem nele.
- Obra acima do orçamento: assumido > previsto. O alerta vale antes de o dinheiro sair.
- Sem orçamento por itens não há comparação na lista, no dashboard nem nos alertas. A página da obra compara o assumido com o custo estimado (RN-29).
- Encerrar o pedido não reduz o assumido: a compra terminou, mas o custo dela ainda não foi lançado. Pedido em rascunho ou cancelado não conta.
- O saldo do pedido diminui conforme o custo é realizado, então o mesmo valor nunca aparece em dois estágios.

**RN-03 — Compra não é consumo.** Receber material aumenta o estoque; não gera custo de obra. O custo nasce na saída do estoque para a obra (`MovimentoEstoque` do tipo `saida_obra`), pela quantidade consumida e pelo custo unitário registrado no movimento. Devolução da obra gera custo negativo.

**RN-04 — Rateio de nota fiscal.** Uma nota pode ser dividida entre várias obras e o estoque geral. A soma dos rateios é sempre igual ao total da nota, centavo a centavo. A divisão usa o método dos maiores restos: os centavos que sobram vão para as maiores frações; em empate, para o primeiro destino. O rateio indica o destino da compra e não substitui a RN-03.

**RN-05 — Garantia e retrabalho.** Custos de pós-obra são lançados na obra original, mesmo depois de concluída, e reduzem a lucratividade dela. No painel do período, entram na data em que ocorreram.

**RN-26 — Etapa e situação da obra.** São duas informações.

| Informação | Valores |
| --- | --- |
| Etapa | Planejamento, projeto e engenharia, homologação, aquisição de materiais, aguardando instalação, em instalação, comissionamento, aguardando conexão, concluída |
| Situação | Ativa, suspensa, cancelada |

- A obra pode avançar, voltar ou pular etapas. Suspender ou cancelar exige motivo e preserva a etapa em que ela parou; retomar continua dali.
- Concluir exige a data de conclusão, entre o início e hoje. Reabrir uma obra concluída apaga essa data. Obra concluída não é suspensa nem cancelada.
- O `status` dos indicadores é derivado: planejada (na primeira etapa), em andamento, suspensa, concluída ou cancelada. Ninguém o informa.
- Cada mudança entra no histórico com data, autor e motivo. O histórico não é editado nem apagado.
- A barra de progresso mostra a posição na sequência de etapas, e não o avanço físico.
- Está atrasada a obra não encerrada cuja previsão de conclusão já passou.

**RN-27 — Arquivar obra.** Obra não é excluída. Só a concluída ou cancelada pode ser arquivada: sai das listas e do quadro, continua nos indicadores e reaparece ao filtrar por "Arquivada". Para mudar de etapa, é preciso desarquivar.

**RN-28 — Valores da obra são restritos.** Valor do contrato e custo estimado ficam fora da ficha técnica. Leem: direção, financeiro, comercial, gestor de obras e contador. Alteram: direção e gestor de obras. Campo vazio é "não informado", diferente de zero.

**RN-29 — Acompanhamento do orçamento.**

| Valor | Definição |
| --- | --- |
| Valor contratado | Contrato da obra ou, sem ele, o valor informado na ficha |
| Orçamento previsto | Soma dos itens do orçamento (RN-02) ou, sem itens, o custo inicialmente estimado |
| Custos registrados | Realizado (RN-02) |
| Diferença | Orçamento − custos registrados |
| Execução do orçamento | Custos registrados ÷ orçamento |

Sem orçamento, diferença e execução são indefinidas e aparecem como "—". Contratado menos orçamento, ou menos custos, **não é lucro**: faltam notas, tributos e despesas. A tela diz isso e não mostra resultado nem margem de uma empresa sem esses registros.

## Tributos

**RN-06 — Quatro valores distintos.**

| Conceito | Significado | Onde |
| --- | --- | --- |
| Destacado | Informado nas notas de saída | `NotaFiscal.tributosDestacados` |
| Recuperável | Crédito informado nas notas de entrada | `NotaFiscal.tributosRecuperaveis` |
| Devido | Apurado para a competência | `ApuracaoTributaria.devido` |
| Pago | Baixas dos títulos originados de apuração | `TituloFinanceiro.baixas` |

Nenhum é calculado a partir do outro no painel.

**RN-07 — Parametrização tributária.** O sistema não contém alíquotas legais. As regras futuras serão parâmetros com vigência, regime, responsável e data de validação por profissional contábil; sem validação, o cálculo não poderá ser usado como oficial. Os percentuais da demonstração são fictícios e só servem para gerar documentos coerentes.

## Indicadores

**RN-08 — Indicadores distintos.**

| Indicador | Fórmula | Data usada |
| --- | --- | --- |
| Faturamento bruto | Σ notas de saída válidas | Emissão |
| Tributos sobre a receita | Σ tributos destacados nas mesmas notas | Emissão |
| Receita líquida | Faturamento bruto − tributos sobre a receita | — |
| Custos diretos | Materiais consumidos + mão de obra + serviços de terceiros + logística | Data do custo |
| Recebimentos | Σ baixas de títulos a receber | Baixa |
| Pagamentos | Σ baixas de títulos a pagar | Baixa |
| Contas a receber / a pagar | Σ saldo em aberto dos títulos | Data de referência |
| Impostos devidos | Σ devido das apurações | Competência |
| Impostos pagos | Σ baixas de títulos de tributo | Baixa |

**RN-09 — Resultado líquido gerencial.**

```
  Faturamento bruto
− Tributos sobre a receita
= Receita líquida
− Materiais consumidos
− Mão de obra
− Outros custos diretos (serviços de terceiros e logística)
− Pós-obra
− Despesas operacionais
− Tributos sobre o resultado
= Resultado líquido gerencial

Margem líquida = resultado ÷ receita líquida
```

- O material é avaliado **líquido de tributos recuperáveis**. Por isso o crédito não é somado de novo ao resultado, e "impostos devidos" (débito menos crédito) é diferente de "tributos sobre a receita".
- Margem sem receita líquida positiva é indefinida e aparece como "—", nunca como zero.
- Na obra, o resultado acumulado é receita líquida − custos diretos − pós-obra. Despesas operacionais e tributos sobre o resultado não são rateados entre obras nesta fase.
- O faturamento segue marcos do contrato; em meses de muita execução e pouco faturamento o resultado pode ser negativo. O reconhecimento por avanço de obra será avaliado com a contabilidade (ver ROADMAP).

## Precisão, auditoria e duplicidade

**RN-10 — Precisão.**

- Dinheiro: inteiro em **centavos**.
- Quantidade: inteiro em **milésimos** da unidade.
- Percentual: inteiro em **pontos-base** (1% = 100).
- Multiplicação e divisão usam `BigInt` e arredondam uma única vez, ao final, para o centavo mais próximo; meio centavo se afasta do zero.
- Somas são feitas sobre valores já arredondados. Conversão para reais só na exibição.

**RN-11 — Determinismo.** Funções de cálculo são puras. Data de referência e período são parâmetros; nenhuma função consulta o relógio.

**RN-12 — Auditoria.** Todo lançamento de custo guarda a origem (`tipo` e `id` do documento). No banco, toda criação, alteração ou exclusão fica em `eventos_auditoria`, que não pode ser editada. No futuro, lançamentos não serão editados nem apagados: correções serão estornos.

**RN-13 — Sem duplicidade.**

- A chave de um lançamento de custo é a sua origem. Consolidar duas vezes o mesmo documento é erro, não soma.
- A chave de um título é origem + parcela.
- A chave de uma nota é tipo + emitente + série + número. Na nota importada de XML, é a chave de acesso, única por empresa no banco, inclusive em pedidos simultâneos. Empresas diferentes podem ter a mesma nota.
- No banco, essas chaves são restrições `UNIQUE`, à medida que cada tabela é criada.
- Nota de entrada gera título a pagar; o consumo gera custo. São fatos diferentes e nunca se somam no mesmo indicador.

**RN-14 — Nota cancelada** não entra em faturamento, tributos nem títulos, mas permanece no histórico.

**RN-15 — Só nota validada alimenta o sistema.** Nota de entrada pendente, em conferência ou divergente fica no histórico, mas não movimenta estoque, não gera título e não aproveita crédito.

## Cadastros

**RN-22 — Inativar, e não excluir.** Cliente, fornecedor, pessoa, material e categoria não têm exclusão na tela. Inativar retira o registro das listas e das novas escolhas, e o histórico ligado a ele continua. O banco recusa excluir o que está em uso. O histórico de relacionamento com o cliente só cresce: correção é um novo registro. O grupo de uma categoria não muda depois de criado, porque mudaria resultados passados.

**RN-23 — Valores de mão de obra são restritos.** Diária, hora, valor por módulo, salário mensal, encargos e benefícios ficam separados da ficha da pessoa. Direção e financeiro leem; só a direção altera. Campo vazio é "não informado", diferente de zero. Encargos (percentual) e benefícios (valor mensal) são informados pela empresa: o sistema não sugere percentual legal (RN-07) e não calcula folha de pagamento.

**RN-24 — Classificação da categoria de custo.** Cada categoria tem um grupo, que define a linha do resultado (RN-09), e uma classificação gerencial.

| Grupo | Linha do resultado | Classificações aceitas |
| --- | --- | --- |
| Materiais, mão de obra, serviços de terceiros, logística | Custo direto | Custo direto, custo indireto |
| Pós-obra | Pós-obra | Custo direto, custo indireto |
| Administrativa, comercial, veículos, tecnologia, financeira | Despesa operacional | Despesa fixa, despesa variável, custo indireto |
| Tributos | Tributo | Despesa fixa, despesa variável, custo indireto |

A classificação é uma leitura à parte e nunca muda a linha do resultado. A categoria "Tributos" tem natureza própria e não soma nas despesas: devido e pago vêm da apuração (RN-06).

**RN-25 — Identificação de fornecedor e material.** Na empresa, o CNPJ ou CPF do fornecedor e o código interno do material são únicos; fornecedor sem documento não repete o nome. Cada código usado por um fornecedor aponta para um único material, e um material pode ter vários códigos. A importação de notas procura o emitente pelo documento e só cria o fornecedor depois da confirmação da pessoa. Se já existir um cadastro sem documento e com nome igual ou parecido, a tela o mostra: a pessoa pode usá-lo e gravar nele o documento da nota, em vez de criar outro. Nada é unido automaticamente. Os produtos da nota ainda não são ligados ao catálogo.

O material não tem campo de saldo nem de custo. O saldo virá só das movimentações (RN-03), e o custo, das compras, uma a uma, sem sobrescrever o histórico.

## Notas de compra importadas

**RN-30 — Importar é guardar o documento, e nada mais.** A nota importada não gera custo, título a pagar nem entrada de estoque, e não entra em nenhum indicador. São fatos diferentes, em momentos diferentes:

| Fato | O que é | Nesta fase |
| --- | --- | --- |
| Compra | O documento diz o que foi comprado, de quem e por quanto | Registrado |
| Entrada em estoque | O material chegou e foi conferido (RN-03) | Não existe ainda |
| Consumo | O material saiu do estoque para uma obra | Não existe ainda |
| Custo apropriado | O consumo ou serviço virou custo da obra (RN-02) | Não existe ainda |
| Obrigação financeira | Há um valor a pagar, com vencimento | Não existe ainda |
| Pagamento | O dinheiro saiu | Não existe ainda |

A destinação (estoque, obra, uso e consumo, imobilizado ou outra) e a obra vinculada registram a **intenção** da compra. Podem ser corrigidas depois, porque não movimentam nada. A obra é obrigatória só quando a destinação é "obra". O conteúdo lido, o XML e o histórico não mudam depois de gravados.

**RN-31 — Ausente não é zero, e nada é arredondado na leitura.** Valor que o XML não traz fica nulo e aparece como "Não informado"; zero informado aparece como zero. Totais e tributos ficam em centavos, como no leiaute. Quantidade guarda quatro casas e valor unitário, dez: convertê-los para milésimos e centavos mudaria o documento. Divergência entre itens e totais, ou entre as parcelas e o total da nota, gera aviso, sem corrigir o valor. A soma das parcelas não é conferida em nota de importação (CFOP iniciado por 3). O banco relê o XML e recusa a gravação se a identificação, os participantes, os totais, os itens ou o valor de algum tributo forem diferentes dos do arquivo.

**RN-32 — Conferir a estrutura não é confirmar a nota.** A leitura confere o leiaute, a chave de acesso e a coerência entre os campos. **Não** confere a assinatura digital nem consulta a SEFAZ: não prova que a nota é autêntica, nem que continua autorizada. O protocolo exibido é o que está no arquivo. Arquivo cujo próprio protocolo diz que a nota não foi autorizada é recusado. Nota sem protocolo, de homologação ou com outro destinatário é aceita com aviso.

## Pedidos de compra

**RN-33 — Situação do pedido.** O banco dá o número na criação (`PC-2026-001`), com ano e sequência próprios de cada empresa.

| De | Para | Quem | Exige |
| --- | --- | --- | --- |
| Rascunho | Aprovado | Direção | Total maior que zero, fornecedor ativo, obra não cancelada nem arquivada |
| Rascunho | Cancelado | Quem cuida das compras | Motivo |
| Aprovado | Encerrado | Quem cuida das compras | — |
| Aprovado | Rascunho ou cancelado | Direção | Motivo e nenhuma nota vinculada |
| Encerrado | Aprovado | Direção | O mesmo que para aprovar |

Só o rascunho é editado. Cancelado é definitivo. Cada mudança fica no histórico, com autor, horário e total naquele momento. Quem grava informa a versão que viu: se o pedido mudou nesse meio tempo, a gravação é recusada, para ninguém aprovar o que não leu.

**RN-34 — Pedido é compromisso, e nada mais.** Aprovado e destinado a uma obra, o total do pedido é custo comprometido dela (RN-02). Não gera custo realizado, título a pagar nem entrada de estoque. Total = itens + frete + outras cobranças − desconto, com cada item arredondado uma vez (RN-10). O banco calcula, e um teste compara com a tela. O comprometido usa o total com impostos, porque o crédito ainda não é apurado (RN-07). Encerrar passa o valor de comprometido para "aguardando custo", e ele continua no assumido da obra até o custo ser lançado (RN-02). Perfil que não vê pedidos não recebe zero no lugar: a área não aparece. Os últimos preços de um material vêm de pedidos aprovados ou encerrados e não são o custo do estoque (RN-25).

**RN-35 — Nota vinculada ao pedido.** Uma nota atende a no máximo um pedido, e um pedido pode ter várias notas. A nota precisa ser do mesmo fornecedor, de saída do emitente, com finalidade normal ou complementar e do ambiente de produção: nota de homologação não tem valor fiscal e não se vincula; o pedido, aprovado ou encerrado. O vínculo só compara o total das notas com o do pedido e pode ser desfeito. Não confere item a item e não muda o que a RN-30 diz da nota. Se a nota foi importada para outra obra ou outra destinação, a tela avisa antes e depois do vínculo, sem impedir.

**RN-36 — Repetir o envio não duplica.** Cada formulário novo de obra ou de pedido tem um código próprio. Se a resposta se perder e a pessoa salvar de novo, o banco devolve o registro já criado. Se os dados tiverem mudado entre as duas tentativas, a gravação é recusada e a pessoa é orientada a conferir o que já foi gravado.

## Empresas e acesso

**RN-18 — Isolamento entre empresas.** Todo registro pertence a uma única empresa, que nunca muda. Nenhuma empresa lê, altera, exclui ou referencia registros de outra. Quem garante é o banco, e não a interface; a API em Python confere o vínculo antes e consulta o banco em nome da pessoa. Uma pessoa pode participar de várias empresas, com um perfil em cada uma; empresa suspensa ou vínculo inativo bloqueiam o acesso imediatamente.

**RN-19 — Perfis de acesso.** São oito, com a matriz em [BANCO_DE_DADOS.md](./BANCO_DE_DADOS.md). Ninguém altera o próprio vínculo. Só o proprietário nomeia, altera ou remove proprietários e administradores. A empresa sempre tem ao menos um proprietário ativo. A tela mostra só os módulos do perfil, por clareza; quem autoriza é o banco. Um teste compara a matriz da tela com a do banco. Dashboard, relatórios e módulos financeiros aparecem para direção, financeiro e contador.

**RN-20 — Cadastro de empresa.** Quem tem e-mail confirmado cadastra a empresa e se torna proprietário na mesma transação: ou tudo é gravado, ou nada. Razão social, CNPJ válido (numérico ou alfanumérico), município e estado são obrigatórios. Cada pessoa pode ser proprietária de até cinco empresas e não repete o mesmo CNPJ. Se o CNPJ já for de outra pessoa, o cadastro segue, sem revelar isso nem dar acesso à outra empresa. O regime tributário é informativo e não aciona cálculo (RN-07).

**RN-21 — Convites.** Só se entra em uma empresa existente por convite da direção, com perfil definido por quem convida e dentro do limite da RN-19. O convite vale por 7 dias, serve uma vez e só pode ser aceito por quem confirmou o e-mail convidado. A direção pode cancelá-lo antes do aceite.

## Alertas e filtros

**RN-16 — Central de alertas.** Mostra a posição na data de referência, sem depender do período do painel. Nenhum alerta é digitado: todos derivam dos registros.

| Alerta | Condição | Crítico quando |
| --- | --- | --- |
| Obras acima do orçamento | Assumido > previsto (RN-02) | Sempre |
| Obras com margem negativa | Resultado acumulado < 0 | Sempre |
| Contas vencidas ou a vencer | Título em aberto, exceto tributo, vencido ou que vence em até 15 dias | Vencido |
| Impostos pendentes | Título de tributo em aberto, em qualquer prazo | Vencido |
| Materiais com estoque baixo | Saldo < estoque mínimo | Saldo zerado |
| Notas aguardando conferência | Nota autorizada e ainda não validada (RN-15) | Divergente |
| Garantias perto do fim | Termina em até 90 dias | — |
| Manutenções pendentes | Chamado de pós-obra não resolvido, de qualquer tipo | — |

O título de tributo aparece só em "Impostos pendentes", para não ser contado duas vezes. Os prazos serão configuráveis por empresa.

**RN-17 — Filtro por obra.** Usa as mesmas fórmulas da empresa sobre a parte dos registros que cabe à obra:

- Nota e título de nota seguem o rateio (RN-04). As baixas são rateadas pelo valor acumulado, de modo que um título quitado na empresa também fica quitado na obra.
- Despesa direta e custo de chamado pertencem por inteiro à sua obra.
- Despesas operacionais, folha, tributos e estoque são da empresa. Não há critério de rateio aprovado, então aparecem como "—" ou ficam de fora, com aviso na tela.
- A soma de faturamento, tributos destacados, custos, recebimentos e contas a receber de todas as obras é igual ao total da empresa.

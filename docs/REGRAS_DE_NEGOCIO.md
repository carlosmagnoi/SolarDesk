# Regras de negócio

Cada regra tem um código estável (RN-xx), usado em testes e comentários. Mudança de regra exige atualizar este arquivo no mesmo commit.

## Obra e custos

**RN-01 — Obra como centro de custos.** Toda obra tem `id` único e imutável e um `codigo` legível também único (`OB-2026-001`). Todo custo direto aponta para exatamente uma obra. O que não pertence a obra é despesa operacional.

**RN-02 — Três estágios de custo.**

| Estágio | Definição | Origem |
| --- | --- | --- |
| Previsto | Soma dos itens do orçamento | `ItemOrcamento` |
| Comprometido | Para cada pedido aprovado: `max(0, valor do pedido − realizado vinculado ao pedido)` | `PedidoCompra` |
| Realizado | Soma dos lançamentos de custo da obra | `LancamentoCusto` |

- Assumido = realizado + comprometido. Não é uma previsão de custo final: horas e despesas futuras ainda sem pedido não aparecem nele.
- Obra acima do orçamento: assumido > previsto. O alerta vale antes de o dinheiro sair.
- Pedido encerrado ou cancelado não gera compromisso. O saldo do pedido diminui conforme o custo é realizado, então o mesmo valor nunca aparece nos dois estágios.

**RN-03 — Compra não é consumo.** Receber material aumenta o estoque; não gera custo de obra. O custo nasce na saída do estoque para a obra (`MovimentoEstoque` do tipo `saida_obra`), pela quantidade consumida e pelo custo unitário registrado no movimento. Devolução da obra gera custo negativo.

**RN-04 — Rateio de nota fiscal.** Uma nota pode ser dividida entre várias obras e o estoque geral. A soma dos rateios é sempre igual ao total da nota, centavo a centavo. A divisão usa o método dos maiores restos: os centavos que sobram vão para as maiores frações; em empate, para o primeiro destino. O rateio indica o destino da compra e não substitui a RN-03.

**RN-05 — Garantia e retrabalho.** Custos de pós-obra são lançados na obra original, mesmo depois de concluída, e reduzem a lucratividade dela. No painel do período, entram na data em que ocorreram.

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
- A chave de uma nota é tipo + emitente + série + número. Quando houver leitura de XML, será a chave de acesso.
- No banco, essas chaves serão restrições `UNIQUE`.
- Nota de entrada gera título a pagar; o consumo gera custo. São fatos diferentes e nunca se somam no mesmo indicador.

**RN-14 — Nota cancelada** não entra em faturamento, tributos nem títulos, mas permanece no histórico.

**RN-15 — Só nota validada alimenta o sistema.** Nota de entrada pendente, em conferência ou divergente fica no histórico, mas não movimenta estoque, não gera título e não aproveita crédito.

## Empresas e acesso

**RN-18 — Isolamento entre empresas.** Todo registro pertence a uma única empresa, que nunca muda. Nenhuma empresa lê, altera, exclui ou referencia registros de outra. Quem garante é o banco, e não a interface. Uma pessoa pode participar de várias empresas, com um perfil em cada uma; empresa suspensa ou vínculo inativo bloqueiam o acesso imediatamente.

**RN-19 — Perfis de acesso.** São oito, com a matriz em [BANCO_DE_DADOS.md](./BANCO_DE_DADOS.md). Ninguém altera o próprio vínculo. Só o proprietário nomeia, altera ou remove proprietários e administradores. A empresa sempre tem ao menos um proprietário ativo. A tela mostra só os módulos do perfil, por clareza; quem autoriza é o banco. Dashboard, relatórios e módulos financeiros aparecem para direção, financeiro e contador.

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

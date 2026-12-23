-- Somente leitura. Execute no Editor SQL depois do arquivo 7: toda linha deve dizer "OK".
with novas (nome) as (
  values ('interacoes_cliente'), ('remuneracoes'), ('materiais_fornecedores')
), situacao as (
  select n.nome, c.oid, coalesce(c.relrowsecurity, false) as rls
  from novas n left join pg_class c on c.oid = to_regclass('public.' || n.nome)
), colunas (tabela, coluna) as (
  values ('clientes', 'observacoes'), ('clientes', 'busca'), ('fornecedores', 'condicoes_pagamento'), ('fornecedores', 'busca'),
         ('funcionarios', 'tipo_contratacao'), ('funcionarios', 'busca'), ('materiais', 'ncm'), ('materiais', 'busca'),
         ('categorias_custo', 'classificacao'), ('categorias_custo', 'natureza')
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As três tabelas novas existem, com RLS ativo',
    (select string_agg(nome, ', ') from situacao where oid is null or not rls)
  union all
  select 2, 'Os cadastros receberam os campos novos',
    (select string_agg(tabela || '.' || coluna, ', ') from colunas where not exists (
      select 1 from pg_attribute where attrelid = to_regclass('public.' || tabela) and attname = coluna and not attisdropped))
  union all
  select 3, 'Visitante sem login não tem permissão nas tabelas novas',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references')))
  union all
  select 4, 'Alterações nas tabelas novas são auditadas',
    (select string_agg(nome, ', ') from situacao s where not exists (
      select 1 from pg_trigger where tgrelid = s.oid and tgname = 'registrar_auditoria' and tgenabled = 'O'))
  union all
  select 5, 'Valores de mão de obra só para direção e financeiro',
    (select string_agg(perfil, ', ') from privado.permissoes
      where recurso = 'remuneracoes' and perfil not in ('proprietario', 'administrador', 'financeiro'))
  union all
  select 6, 'O antigo custo da hora saiu da API',
    (select 'coluna ainda acessível' from pg_attribute where attrelid = to_regclass('public.funcionarios') and attname = 'custo_hora'
      and has_column_privilege('authenticated', attrelid, attnum, 'select, insert, update'))
  union all
  select 7, 'Toda empresa tem as categorias de custo iniciais',
    (select nullif(count(*), 0)::text || ' empresa(s) sem todas' from public.empresas e
      where (select count(*) from public.categorias_custo c where c.empresa_id = e.id) < 15)
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

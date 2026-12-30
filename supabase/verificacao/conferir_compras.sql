-- Somente leitura. Execute no Editor SQL depois do arquivo 10: toda linha deve dizer "OK".
with novas (nome) as (
  values ('pedidos_compra'), ('pedidos_compra_itens'), ('pedidos_compra_historico')
), situacao as (
  select n.nome, c.oid, coalesce(c.relrowsecurity, false) as rls
  from novas n left join pg_class c on c.oid = to_regclass('public.' || n.nome)
), funcoes (assinatura) as (
  values ('public.salvar_pedido(uuid, uuid, integer, jsonb, jsonb)'),
    ('public.mudar_pedido(uuid, uuid, integer, text, text)'),
    ('public.vincular_nota_ao_pedido(uuid, uuid, uuid)')
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As três tabelas novas existem, com RLS ativo',
    (select string_agg(nome, ', ') from situacao where oid is null or not rls)
  union all
  select 2, 'Visitante sem login não tem permissão nas tabelas novas',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references')))
  union all
  select 3, 'A aplicação não grava pedidos diretamente, só pelas funções',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('authenticated', oid, 'insert, update, delete, truncate') or has_any_column_privilege('authenticated', oid, 'insert, update')))
  union all
  select 4, 'As funções de compras existem, fechadas para visitantes',
    (select string_agg(assinatura, '; ') from funcoes where to_regprocedure(assinatura) is null or has_function_privilege('anon', to_regprocedure(assinatura), 'execute'))
  union all
  select 5, 'Só a direção aprova pedidos',
    (select case when count(*) filter (where perfil in ('proprietario', 'administrador')) <> 2 then 'permissão ausente'
      else string_agg(perfil, ', ') filter (where perfil not in ('proprietario', 'administrador')) end
      from privado.permissoes where recurso = 'pedidos_aprovacao')
  union all
  select 6, 'A nota só se liga a pedido do mesmo fornecedor e da mesma empresa',
    (select case when not exists (select 1 from pg_constraint where conrelid = to_regclass('public.notas_fiscais') and conname = 'notas_fiscais_pedido_fkey'
      and cardinality(conkey) = 3) then 'restrição ausente' end)
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

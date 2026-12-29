-- Somente leitura. Execute no Editor SQL depois do arquivo 8: toda linha deve dizer "OK".
with novas (nome) as (
  values ('obras_equipe'), ('obras_valores'), ('obras_historico')
), situacao as (
  select n.nome, c.oid, coalesce(c.relrowsecurity, false) as rls
  from novas n left join pg_class c on c.oid = to_regclass('public.' || n.nome)
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As três tabelas novas existem, com RLS ativo',
    (select string_agg(nome, ', ') from situacao where oid is null or not rls)
  union all
  select 2, 'A tabela de obras recebeu os campos novos',
    (select string_agg(coluna, ', ') from unnest(array['etapa', 'situacao', 'arquivada', 'endereco', 'responsavel_tecnico_id', 'quantidade_modulos', 'observacoes']) coluna
      where not exists (select 1 from pg_attribute where attrelid = to_regclass('public.obras') and attname = coluna and not attisdropped))
  union all
  select 3, 'Visitante sem login não tem permissão nas tabelas novas',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references')))
  union all
  select 4, 'Código e status da obra não são aceitos da aplicação',
    (select string_agg(attname, ', ') from pg_attribute where attrelid = to_regclass('public.obras') and attname in ('codigo', 'status')
      and has_column_privilege('authenticated', attrelid, attnum, 'insert, update'))
  union all
  select 5, 'O histórico não é gravado nem alterado pela aplicação',
    (select 'gravação liberada' from situacao where nome = 'obras_historico' and oid is not null
      and (has_table_privilege('authenticated', oid, 'insert, update, delete, truncate') or has_any_column_privilege('authenticated', oid, 'insert, update')))
  union all
  select 6, 'Valores do contrato fechados para almoxarife e instalador',
    (select string_agg(perfil, ', ') from privado.permissoes where recurso = 'obras_valores' and perfil in ('almoxarife', 'instalador'))
  union all
  select 7, 'Gravação da obra existe, com a permissão de quem chama, e fechada para visitantes',
    (select case when to_regprocedure('public.salvar_obra(uuid, uuid, jsonb, uuid[], jsonb)') is null then 'função inexistente: execute o arquivo 8'
      else (select 'configuração incorreta' from pg_proc where oid = to_regprocedure('public.salvar_obra(uuid, uuid, jsonb, uuid[], jsonb)')
        and (prosecdef or has_function_privilege('anon', oid, 'execute'))) end)
  union all
  select 8, 'Toda obra tem histórico',
    (select nullif(count(*), 0)::text || ' sem histórico' from public.obras o where not exists (select 1 from public.obras_historico h where h.obra_id = o.id))
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

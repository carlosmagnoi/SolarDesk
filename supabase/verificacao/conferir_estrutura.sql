-- Somente leitura. Execute no Editor SQL depois das quatro migrations: toda linha deve dizer "OK".
with tabelas (nome) as (
  values ('usuarios'), ('empresas'), ('membros_empresa'), ('eventos_auditoria'), ('clientes'),
         ('fornecedores'), ('materiais'), ('funcionarios'), ('categorias_custo'), ('obras')
), situacao as (
  select t.nome, c.oid, coalesce(c.relrowsecurity, false) as rls
  from tabelas t left join pg_class c on c.oid = to_regclass('public.' || t.nome)
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As 10 tabelas existem',
    (select string_agg(nome, ', ') from situacao where oid is null)
  union all
  select 2, 'RLS ativo em todas as tabelas do esquema public',
    (select string_agg(relname, ', ') from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity)
  union all
  select 3, 'Visitante sem login (anon) não tem permissão em nenhuma tabela',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references')))
  union all
  select 4, 'Nenhuma política vale para visitantes ou para todos os papéis',
    (select string_agg(tablename || '.' || policyname, ', ') from pg_policies
      where schemaname = 'public' and roles && array['anon', 'public']::name[])
  union all
  select 5, 'Usuário logado não move registros entre empresas',
    (select string_agg(nome, ', ') from situacao s join pg_attribute a
      on a.attrelid = s.oid and a.attname = 'empresa_id' and has_column_privilege('authenticated', s.oid, a.attnum, 'update'))
  union all
  select 6, 'Auditoria sem gravação direta pela API',
    (select string_agg(papel, ', ') from unnest(array['anon', 'authenticated', 'service_role']) papel
      where to_regclass('public.eventos_auditoria') is not null
        and (has_table_privilege(papel, 'public.eventos_auditoria', 'insert, update, delete, truncate')
          or has_any_column_privilege(papel, 'public.eventos_auditoria', 'insert, update')))
  union all
  select 7, 'Auditoria ligada a cadastros, obras, empresas e membros',
    (select string_agg(nome, ', ') from situacao s where nome not in ('usuarios', 'eventos_auditoria')
      and not exists (select 1 from pg_trigger where tgrelid = s.oid and tgname = 'registrar_auditoria' and tgenabled = 'O'))
  union all
  select 8, 'Criação de empresa existe e está fechada para a aplicação',
    (select case when to_regprocedure('privado.criar_empresa(text, text)') is null
        then 'função inexistente: execute o arquivo 4' else string_agg(papel, ', ') end from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) papel
      where p.pronamespace = to_regnamespace('privado') and p.proname = 'criar_empresa'
        and has_function_privilege(papel, p.oid, 'execute'))
  union all
  select 9, 'Todo usuário do Authentication tem perfil',
    (select nullif(count(*), 0)::text || ' sem perfil' from auth.users u
      where not exists (select 1 from public.usuarios p where p.id = u.id))
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

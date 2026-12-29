-- Somente leitura. Execute no Editor SQL depois do arquivo 9: toda linha deve dizer "OK".
with novas (nome) as (
  values ('notas_fiscais'), ('notas_fiscais_itens'), ('notas_fiscais_tributos'), ('notas_fiscais_arquivos'), ('importacoes_fiscais')
), situacao as (
  select n.nome, c.oid, coalesce(c.relrowsecurity, false) as rls
  from novas n left join pg_class c on c.oid = to_regclass('public.' || n.nome)
), funcoes (assinatura) as (
  values ('public.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text)'),
    ('public.registrar_tentativa_de_importacao(uuid, text, text, uuid)')
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As cinco tabelas novas existem, com RLS ativo',
    (select string_agg(nome, ', ') from situacao where oid is null or not rls)
  union all
  select 2, 'Visitante sem login não tem permissão nas tabelas novas',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references')))
  union all
  select 3, 'A mesma chave de acesso não entra duas vezes na empresa',
    (select case when not exists (select 1 from pg_constraint where conrelid = to_regclass('public.notas_fiscais') and contype = 'u'
      and pg_get_constraintdef(oid) = 'UNIQUE (empresa_id, chave)') then 'restrição ausente' end)
  union all
  select 4, 'A aplicação não inclui nem apaga notas diretamente',
    (select string_agg(nome, ', ') from situacao where oid is not null
      and (has_table_privilege('authenticated', oid, 'insert, delete, truncate') or has_any_column_privilege('authenticated', oid, 'insert')))
  union all
  select 5, 'Depois de importada, só a destinação e a obra podem mudar',
    (select string_agg(s.nome || '.' || a.attname, ', ') from situacao s join pg_attribute a on a.attrelid = s.oid and a.attnum > 0 and not a.attisdropped
      where has_column_privilege('authenticated', a.attrelid, a.attnum, 'update') and not (s.nome = 'notas_fiscais' and a.attname in ('destinacao', 'obra_id')))
  union all
  select 6, 'As funções de importação existem, fechadas para visitantes',
    (select string_agg(assinatura, '; ') from funcoes where to_regprocedure(assinatura) is null or has_function_privilege('anon', to_regprocedure(assinatura), 'execute'))
  union all
  select 7, 'Só direção e financeiro importam; o contador consulta',
    (select string_agg(perfil || ' ' || acao, ', ') from privado.permissoes where recurso = 'notas_fiscais'
      and perfil not in ('proprietario', 'administrador', 'financeiro') and not (perfil = 'contador' and acao = 'ler'))
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

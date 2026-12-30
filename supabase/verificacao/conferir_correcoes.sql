-- Somente leitura. Execute no Editor SQL depois do arquivo 11: toda linha deve dizer "OK".
with funcoes (assinatura, trecho) as (
  values ('privado.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text)', 'nota_confere_com_xml'),
    ('privado.vincular_nota_ao_pedido(uuid, uuid, uuid)', 'v_nota.ambiente'),
    ('privado.salvar_pedido(uuid, uuid, integer, jsonb, jsonb)', 'envio_repetido'),
    ('public.salvar_obra(uuid, uuid, jsonb, uuid[], jsonb)', 'envio_repetido')
), internas (assinatura) as (
  values ('privado.sem_espacos(text)'), ('privado.centavos_do_xml(text)'), ('privado.abrir_xml(bytea)'), ('privado.nota_confere_com_xml(jsonb, jsonb, jsonb, bytea)')
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'As quatro funções foram atualizadas',
    (select string_agg(assinatura, '; ') from funcoes where to_regprocedure(assinatura) is null
      or position(trecho in pg_get_functiondef(to_regprocedure(assinatura))) = 0)
  union all
  select 2, 'Visitante sem login não executa nenhuma delas',
    (select string_agg(assinatura, '; ') from funcoes where to_regprocedure(assinatura) is null
      or has_function_privilege('anon', to_regprocedure(assinatura), 'execute'))
  union all
  select 3, 'A aplicação não chama a leitura do XML diretamente',
    (select string_agg(assinatura, '; ') from internas where to_regprocedure(assinatura) is null
      or has_function_privilege('authenticated', to_regprocedure(assinatura), 'execute'))
  union all
  select 4, 'O registro dos envios existe, com RLS ativo e sem acesso pela aplicação',
    case when not coalesce((select relrowsecurity from pg_class where oid = to_regclass('privado.envios')), false) then 'tabela ausente ou RLS desligado'
      when has_table_privilege('authenticated', to_regclass('privado.envios'), 'select, insert, update, delete')
        or has_table_privilege('anon', to_regclass('privado.envios'), 'select, insert, update, delete') then 'permissão aberta' end
  union all
  select 5, 'O banco consegue ler XML',
    case when (xpath('/a/b/text()', xmlparse(document '<a><b>1</b></a>')))[1]::text is distinct from '1' then 'leitura falhou' end
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

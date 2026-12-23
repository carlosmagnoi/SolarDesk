-- Somente leitura. Execute no Editor SQL depois dos arquivos 5 e 6: toda linha deve dizer "OK".
with portas (nome) as (
  values ('cadastrar_empresa'), ('meus_convites'), ('aceitar_convite'), ('membros_da_empresa')
), funcoes as (
  select p.oid, p.proname, p.pronamespace::regnamespace::text as esquema, p.prosecdef
  from pg_proc p where p.pronamespace in (to_regnamespace('public'), to_regnamespace('privado'))
), conferencias (ordem, conferencia, problemas) as (
  select 1, 'Arquivo 5: tabela de convites com RLS ativo',
    case when not coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.convites')), false)
      then 'execute o arquivo 5' end
  union all
  select 2, 'Arquivo 5: empresas com os dados cadastrais',
    (select string_agg(c, ', ') from unnest(array['razao_social', 'telefone', 'email', 'cep', 'endereco', 'regime_tributario', 'logotipo_em']) c
      where not exists (select 1 from pg_attribute where attrelid = to_regclass('public.empresas') and attname = c and not attisdropped))
  union all
  select 3, 'As quatro funções da API existem e exigem login',
    (select string_agg(nome, ', ') from portas where not exists (
      select 1 from funcoes f where f.esquema = 'public' and f.proname = nome
        and has_function_privilege('authenticated', f.oid, 'execute') and not has_function_privilege('anon', f.oid, 'execute')))
  union all
  select 4, 'Visitante sem login não executa nenhuma função do SolarDesk',
    (select string_agg(esquema || '.' || proname, ', ') from funcoes
      where (esquema = 'privado' or proname in (select nome from portas)) and has_function_privilege('anon', oid, 'execute'))
  union all
  select 5, 'Funções internas fechadas para a aplicação',
    (select string_agg(proname, ', ') from funcoes where esquema = 'privado'
      and proname in ('nova_empresa', 'criar_empresa', 'convites_abertos') and has_function_privilege('authenticated', oid, 'execute'))
  union all
  select 6, 'Ninguém inclui empresas ou membros diretamente pela API',
    (select string_agg(t, ', ') from unnest(array['public.empresas', 'public.membros_empresa']) t
      where to_regclass(t) is not null and has_any_column_privilege('authenticated', to_regclass(t), 'insert'))
  union all
  select 7, 'Convites auditados e sem edição pela API',
    case when to_regclass('public.convites') is null then 'execute o arquivo 5'
      when has_any_column_privilege('authenticated', to_regclass('public.convites'), 'update') then 'edição liberada'
      when not exists (select 1 from pg_trigger where tgrelid = to_regclass('public.convites') and tgname = 'registrar_auditoria' and tgenabled = 'O')
        then 'sem auditoria' end
  union all
  select 8, 'Arquivo 6: logotipos em espaço privado',
    case when not exists (select 1 from storage.buckets where id = 'logotipos') then 'execute o arquivo 6'
      when exists (select 1 from storage.buckets where id = 'logotipos' and public) then 'o espaço está público'
      when (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
        and policyname like 'logotipos\_%' and roles = array['authenticated']::name[]) <> 4 then 'políticas incompletas' end
)
select conferencia, case when problemas is null then 'OK' else 'FALHA' end as resultado, problemas
from conferencias order by ordem;

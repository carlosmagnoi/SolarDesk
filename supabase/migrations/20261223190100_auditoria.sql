-- 2 de 4 — Trilha de auditoria, gravada só por gatilho e sem edição ou exclusão.
begin;

create table public.eventos_auditoria (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  -- Sem chave estrangeira: o registro sobrevive à exclusão do usuário. Nulo = feito fora da API.
  usuario_id uuid,
  tabela text not null,
  registro_id uuid not null,
  operacao text not null check (operacao in ('INSERT', 'UPDATE', 'DELETE')),
  antes jsonb,
  depois jsonb,
  -- Hora do evento, e não do início da transação, para preservar a ordem.
  criado_em timestamptz not null default clock_timestamp()
);
comment on table public.eventos_auditoria is 'Quem mudou o quê. Em UPDATE guarda só as colunas alteradas.';
create index eventos_auditoria_empresa_idx on public.eventos_auditoria (empresa_id, criado_em desc);
create index eventos_auditoria_registro_idx on public.eventos_auditoria (empresa_id, registro_id, criado_em desc);

create function privado.registrar_auditoria() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_depois jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_registro jsonb := coalesce(v_depois, v_antes);
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(d.key, v_antes -> d.key), jsonb_object_agg(d.key, d.value)
      into v_antes, v_depois
      from jsonb_each(v_depois) d
      where d.key <> 'atualizado_em' and d.value is distinct from v_antes -> d.key;
    if v_depois is null then return null; end if;
  end if;
  insert into public.eventos_auditoria (empresa_id, usuario_id, tabela, registro_id, operacao, antes, depois)
  values (
    -- Em "empresas" o próprio id identifica a empresa.
    coalesce(v_registro ->> 'empresa_id', v_registro ->> 'id')::uuid,
    auth.uid(), tg_table_name, (v_registro ->> 'id')::uuid, tg_op, v_antes, v_depois);
  return null;
end
$$;

create function privado.impedir_alteracao() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'Registros de auditoria não podem ser alterados nem excluídos.' using errcode = '42501';
end
$$;

revoke all on function privado.registrar_auditoria(), privado.impedir_alteracao() from public, anon, authenticated, service_role;

-- Vale até para quem ignora o RLS, como a Service Role e o Editor SQL.
create trigger impedir_alteracao before update or delete or truncate on public.eventos_auditoria
  for each statement execute function privado.impedir_alteracao();

create trigger registrar_auditoria after insert or update or delete on public.empresas
  for each row execute function privado.registrar_auditoria();
create trigger registrar_auditoria after insert or update or delete on public.membros_empresa
  for each row execute function privado.registrar_auditoria();

insert into privado.permissoes (perfil, recurso, acao) values
  ('proprietario', 'auditoria', 'ler'),
  ('administrador', 'auditoria', 'ler');

alter table public.eventos_auditoria enable row level security;
revoke all on public.eventos_auditoria from public, anon, authenticated, service_role;
grant select on public.eventos_auditoria to authenticated, service_role;

create policy auditoria_ler on public.eventos_auditoria for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('auditoria', 'ler')));

commit;

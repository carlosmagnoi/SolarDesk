-- 1 de 4 — Fundação multiempresa: usuários, empresas, membros e permissões.
-- Só cria objetos novos. Se algum já existir, a transação inteira é desfeita.
begin;

-- Funções e tabelas internas. Este esquema NÃO deve ser exposto na Data API.
create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- Acesso negado por padrão: o que for criado depois em "public" não recebe permissão automática.
-- Exceção do PostgreSQL: toda função nova aceita EXECUTE de PUBLIC. Revogue em cada uma.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from anon, authenticated, service_role;

-- ---------------------------------------------------------------- Tabelas

create table public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (length(nome) <= 200),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
comment on table public.usuarios is 'Perfil de cada pessoa autenticada. Não guarda permissão: ela vem de membros_empresa.';

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> '' and length(nome) <= 200),
  documento text check (documento ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  cidade text check (length(cidade) <= 120),
  uf text check (uf ~ '^[A-Z]{2}$'),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
comment on table public.empresas is 'Integradora assinante do SolarDesk. É o limite de isolamento dos dados.';
comment on column public.empresas.documento is 'CNPJ sem pontuação, inclusive alfanumérico. Sem UNIQUE: o erro revelaria a existência de outra empresa.';
comment on column public.empresas.ativa is 'Suspensão pela plataforma. Falso bloqueia todo o acesso; nenhum membro pode alterar.';

create table public.membros_empresa (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  usuario_id uuid not null references public.usuarios (id) on delete restrict,
  perfil text not null check (perfil in (
    'proprietario', 'administrador', 'financeiro', 'comercial',
    'gestor_obras', 'almoxarife', 'instalador', 'contador')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, usuario_id)
);
comment on table public.membros_empresa is 'Única fonte de autorização: quem acessa qual empresa e com qual perfil.';
create index membros_empresa_usuario_idx on public.membros_empresa (usuario_id);

-- ---------------------------------------------------------------- Permissões

create table privado.permissoes (
  perfil text not null,
  recurso text not null,
  acao text not null check (acao in ('ler', 'criar', 'atualizar', 'excluir')),
  primary key (recurso, acao, perfil)
);
comment on table privado.permissoes is 'Matriz de permissões lida pelas políticas de RLS. Muda só por migration.';
alter table privado.permissoes enable row level security;
revoke all on privado.permissoes from public, anon, authenticated, service_role;

-- "membros_direcao" = vínculos de proprietário e administrador. Só o proprietário os gerencia.
insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('empresas',        'ler',       array['proprietario','administrador','financeiro','comercial','gestor_obras','almoxarife','instalador','contador']),
  ('empresas',        'atualizar', array['proprietario','administrador']),
  ('membros',         'ler',       array['proprietario','administrador']),
  ('membros',         'criar',     array['proprietario','administrador']),
  ('membros',         'atualizar', array['proprietario','administrador']),
  ('membros',         'excluir',   array['proprietario','administrador']),
  ('membros_direcao', 'criar',     array['proprietario']),
  ('membros_direcao', 'atualizar', array['proprietario']),
  ('membros_direcao', 'excluir',   array['proprietario'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Funções

/* Empresas em que o usuário autenticado pode executar a ação. Consulta o vínculo no banco a cada
   comando: nada vem de user_metadata nem do conteúdo do token além da identidade.
   SECURITY DEFINER para não depender das políticas da própria membros_empresa (recursão). */
create function privado.empresas_permitidas(p_recurso text, p_acao text)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select m.empresa_id
  from public.membros_empresa m
  join public.empresas e on e.id = m.empresa_id
  join privado.permissoes p on p.perfil = m.perfil
  where m.usuario_id = (select auth.uid())
    and m.ativo and e.ativa
    and p.recurso = p_recurso and p.acao = p_acao
$$;

/* Identidade, empresa e autoria não mudam depois de criadas. Argumentos do gatilho: outras colunas fixas. */
create function privado.antes_de_atualizar() returns trigger
language plpgsql set search_path = ''
as $$
declare
  coluna text;
begin
  foreach coluna in array array['id', 'empresa_id', 'criado_em', 'criado_por'] || tg_argv loop
    if to_jsonb(new) -> coluna is distinct from to_jsonb(old) -> coluna then
      raise exception 'A coluna %.% não pode ser alterada.', tg_table_name, coluna using errcode = '42501';
    end if;
  end loop;
  new.atualizado_em := now();
  return new;
end
$$;

/* A empresa nunca fica sem proprietário ativo. O bloqueio da linha da empresa impede que dois
   proprietários se removam ao mesmo tempo. */
create function privado.manter_proprietario() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.perfil = 'proprietario' and old.ativo
     and (tg_op = 'DELETE' or new.perfil <> 'proprietario' or not new.ativo) then
    perform 1 from public.empresas where id = old.empresa_id for no key update;
    if not exists (
      select 1 from public.membros_empresa
      where empresa_id = old.empresa_id and perfil = 'proprietario' and ativo and id <> old.id
    ) then
      raise exception 'A empresa precisa de ao menos um proprietário ativo.' using errcode = '23514';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

/* Cria o perfil quando alguém se cadastra. O nome do metadado serve só para exibição. */
create function privado.criar_usuario() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.usuarios (id, nome)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nome', ''), 200))
  on conflict (id) do nothing;
  return new;
end
$$;

revoke all on all functions in schema privado from public, anon, authenticated, service_role;
grant execute on function privado.empresas_permitidas(text, text) to authenticated;

create trigger antes_de_atualizar before update on public.usuarios
  for each row execute function privado.antes_de_atualizar();
create trigger antes_de_atualizar before update on public.empresas
  for each row execute function privado.antes_de_atualizar();
create trigger antes_de_atualizar before update on public.membros_empresa
  for each row execute function privado.antes_de_atualizar('usuario_id');
create trigger manter_proprietario before update or delete on public.membros_empresa
  for each row execute function privado.manter_proprietario();

create trigger solardesk_criar_usuario after insert on auth.users
  for each row execute function privado.criar_usuario();
-- Quem já existia no projeto também ganha perfil, sem acesso a nenhuma empresa.
insert into public.usuarios (id, nome)
select id, left(coalesce(raw_user_meta_data ->> 'nome', ''), 200) from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------- Acesso

alter table public.usuarios enable row level security;
alter table public.empresas enable row level security;
alter table public.membros_empresa enable row level security;

revoke all on public.usuarios, public.empresas, public.membros_empresa from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.usuarios, public.empresas, public.membros_empresa to service_role;

-- As colunas ausentes (id, empresa_id, criado_por, ativa...) não podem ser enviadas pela API.
grant select, update (nome) on public.usuarios to authenticated;
grant select, update (nome, documento, cidade, uf) on public.empresas to authenticated;
grant select, insert (empresa_id, usuario_id, perfil), update (perfil, ativo), delete on public.membros_empresa to authenticated;

-- A subconsulta também passa pelo RLS: revela o próprio usuário e os membros de empresas que ele administra.
create policy usuarios_ler on public.usuarios for select to authenticated
  using (id = (select auth.uid()) or id in (select usuario_id from public.membros_empresa));
create policy usuarios_atualizar on public.usuarios for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Sem política de criação ou exclusão: empresas nascem por privado.criar_empresa (migration 4).
create policy empresas_ler on public.empresas for select to authenticated
  using (id in (select privado.empresas_permitidas('empresas', 'ler')));
create policy empresas_atualizar on public.empresas for update to authenticated
  using (id in (select privado.empresas_permitidas('empresas', 'atualizar')))
  with check (id in (select privado.empresas_permitidas('empresas', 'atualizar')));

create policy membros_ler on public.membros_empresa for select to authenticated
  using (usuario_id = (select auth.uid()) or empresa_id in (select privado.empresas_permitidas('membros', 'ler')));

-- Ninguém altera o próprio vínculo, e só o proprietário mexe em proprietários e administradores.
create policy membros_criar on public.membros_empresa for insert to authenticated
  with check (
    usuario_id <> (select auth.uid())
    and ((perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'criar')))
      or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'criar'))));
create policy membros_atualizar on public.membros_empresa for update to authenticated
  using (
    usuario_id <> (select auth.uid())
    and ((perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'atualizar')))
      or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'atualizar'))))
  with check (
    usuario_id <> (select auth.uid())
    and ((perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'atualizar')))
      or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'atualizar'))));
create policy membros_excluir on public.membros_empresa for delete to authenticated
  using (
    usuario_id <> (select auth.uid())
    and ((perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'excluir')))
      or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'excluir'))));

commit;

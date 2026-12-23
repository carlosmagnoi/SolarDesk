-- 5 — Cadastro de empresas pela própria pessoa e convites para a equipe.
-- Só acrescenta colunas, uma tabela e funções. A única permissão retirada é a de incluir membros
-- diretamente: a partir daqui, uma pessoa só entra em uma empresa aceitando um convite.
begin;

-- ---------------------------------------------------------------- Dados da empresa

alter table public.empresas
  add column razao_social text check (btrim(razao_social) <> '' and length(razao_social) <= 200),
  add column telefone text check (length(telefone) <= 30),
  add column email text check (length(email) <= 254),
  add column cep text check (cep ~ '^[0-9]{8}$'),
  add column endereco text check (length(endereco) <= 300),
  add column regime_tributario text
    check (regime_tributario in ('mei', 'simples_nacional', 'lucro_presumido', 'lucro_real')),
  add column logotipo_em timestamptz;
comment on column public.empresas.nome is 'Nome exibido: o nome fantasia ou, na falta dele, a razão social.';
comment on column public.empresas.regime_tributario is 'Informado pela empresa. Não aciona nenhum cálculo (RN-07).';
comment on column public.empresas.logotipo_em is 'Quando o logotipo foi enviado. Nulo = sem logotipo. O arquivo fica no Storage.';

grant update (razao_social, telefone, email, cep, endereco, regime_tributario, logotipo_em)
  on public.empresas to authenticated;

-- ---------------------------------------------------------------- Criação de empresa

/* Empresa, proprietário e categorias em uma só transação. Uso interno: recebe o usuário por parâmetro. */
create function privado.nova_empresa(p_nome text, p_usuario uuid) returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_empresa uuid;
begin
  insert into public.empresas (nome) values (btrim(p_nome)) returning id into v_empresa;
  insert into public.membros_empresa (empresa_id, usuario_id, perfil) values (v_empresa, p_usuario, 'proprietario');
  insert into public.categorias_custo (empresa_id, codigo, nome, grupo) values
    (v_empresa, 'materiais', 'Materiais', 'materiais'),
    (v_empresa, 'mao_de_obra', 'Mão de obra', 'mao_de_obra'),
    (v_empresa, 'servicos_terceiros', 'Serviços de terceiros', 'servicos_terceiros'),
    (v_empresa, 'logistica', 'Logística', 'logistica'),
    (v_empresa, 'garantia', 'Garantia', 'pos_obra'),
    (v_empresa, 'retrabalho', 'Retrabalho', 'pos_obra'),
    (v_empresa, 'manutencao', 'Manutenção', 'pos_obra'),
    (v_empresa, 'administrativa', 'Administrativa', 'administrativa'),
    (v_empresa, 'comercial', 'Comercial', 'comercial'),
    (v_empresa, 'veiculos', 'Veículos', 'veiculos'),
    (v_empresa, 'tecnologia', 'Tecnologia', 'tecnologia');
  return v_empresa;
end
$$;

-- A função administrativa da migration 4 passa a usar a mesma criação. Continua fechada para a aplicação.
create or replace function privado.criar_empresa(p_nome text, p_email_proprietario text) returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_usuario uuid;
begin
  select id into v_usuario from auth.users
  where lower(email) = lower(btrim(p_email_proprietario)) and email_confirmed_at is not null;
  if v_usuario is null then
    raise exception 'Não há usuário com e-mail confirmado para %. Crie-o antes em Authentication > Users.', p_email_proprietario;
  end if;
  return privado.nova_empresa(p_nome, v_usuario);
end
$$;

/* Quem cria é sempre quem está autenticado, e sempre como proprietário: nada disso vem por parâmetro.
   SECURITY DEFINER porque ninguém tem permissão de incluir em empresas ou membros_empresa.
   O código do motivo vai em HINT, para a interface não depender do texto. */
create function privado.cadastrar_empresa(
  p_razao_social text, p_nome_fantasia text, p_documento text, p_telefone text, p_email text,
  p_cep text, p_endereco text, p_cidade text, p_uf text, p_regime_tributario text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_empresa uuid;
begin
  -- O bloqueio enfileira pedidos simultâneos da mesma pessoa, para o limite e a repetição valerem.
  perform 1 from public.usuarios where id = v_usuario for update;
  if not exists (select 1 from auth.users where id = v_usuario and email_confirmed_at is not null) then
    raise exception 'Confirme o e-mail antes de cadastrar uma empresa.' using hint = 'email_nao_confirmado';
  end if;
  if nullif(btrim(p_razao_social), '') is null or nullif(p_documento, '') is null
     or nullif(btrim(p_cidade), '') is null or nullif(p_uf, '') is null then
    raise exception 'Razão social, CNPJ, município e estado são obrigatórios.' using hint = 'dados_invalidos';
  end if;
  if exists (
    select 1 from public.membros_empresa m join public.empresas e on e.id = m.empresa_id
    where m.usuario_id = v_usuario and e.documento = p_documento
  ) then
    raise exception 'Você já participa de uma empresa com este CNPJ.' using hint = 'empresa_repetida';
  end if;
  if (select count(*) from public.empresas where criado_por = v_usuario) >= 5 then
    raise exception 'Limite de cinco empresas criadas por pessoa.' using hint = 'limite_de_empresas';
  end if;

  v_empresa := privado.nova_empresa(coalesce(nullif(btrim(p_nome_fantasia), ''), p_razao_social), v_usuario);
  update public.empresas set
    razao_social = btrim(p_razao_social), documento = p_documento, telefone = nullif(btrim(p_telefone), ''),
    email = nullif(btrim(p_email), ''), cep = nullif(p_cep, ''), endereco = nullif(btrim(p_endereco), ''),
    cidade = btrim(p_cidade), uf = p_uf, regime_tributario = nullif(p_regime_tributario, '')
  where id = v_empresa;
  return v_empresa;
end
$$;

-- ---------------------------------------------------------------- Convites

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  perfil text not null check (perfil in (
    'proprietario', 'administrador', 'financeiro', 'comercial',
    'gestor_obras', 'almoxarife', 'instalador', 'contador')),
  expira_em timestamptz not null default now() + interval '7 days',
  aceito_em timestamptz,
  aceito_por uuid,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
comment on table public.convites is 'Autorização para o dono de um e-mail confirmado entrar na empresa com um perfil.';
create unique index convites_pendente_idx on public.convites (empresa_id, email) where aceito_em is null;
create index convites_email_idx on public.convites (email) where aceito_em is null;

create trigger antes_de_atualizar before update on public.convites
  for each row execute function privado.antes_de_atualizar('email', 'perfil', 'expira_em');
create trigger registrar_auditoria after insert or update or delete on public.convites
  for each row execute function privado.registrar_auditoria();

/* Convites que a pessoa autenticada pode aceitar agora: para o e-mail confirmado dela, no prazo, de empresa
   ativa e feitos por quem ainda tem o poder de convidar para aquele perfil. */
create function privado.convites_abertos() returns setof public.convites
language sql stable security definer set search_path = ''
as $$
  select c.*
  from public.convites c
  join public.empresas e on e.id = c.empresa_id
  where c.email = (select lower(u.email) from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null)
    and c.aceito_em is null and c.expira_em > now() and e.ativa
    -- Nulo = feito no Editor SQL, por quem administra o banco.
    and (c.criado_por is null or exists (
      select 1 from public.membros_empresa m
      join privado.permissoes p on p.perfil = m.perfil
      where m.empresa_id = c.empresa_id and m.usuario_id = c.criado_por and m.ativo and p.acao = 'criar'
        and p.recurso = case when c.perfil in ('proprietario', 'administrador') then 'membros_direcao' else 'membros' end))
$$;

create function privado.listar_meus_convites()
returns table (id uuid, empresa_nome text, perfil text, expira_em timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, e.nome, c.perfil, c.expira_em
  from privado.convites_abertos() c join public.empresas e on e.id = c.empresa_id
  order by c.criado_em
$$;

/* O perfil vem do convite gravado, nunca de quem aceita. */
create function privado.aceitar_convite(p_convite uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_convite public.convites;
begin
  select * into v_convite from privado.convites_abertos() where id = p_convite;
  if v_convite.id is null then
    raise exception 'Este convite não existe, venceu ou foi cancelado.' using hint = 'convite_invalido';
  end if;
  if exists (select 1 from public.membros_empresa where empresa_id = v_convite.empresa_id and usuario_id = auth.uid()) then
    raise exception 'Você já faz parte desta empresa.' using hint = 'ja_participa';
  end if;
  update public.convites set aceito_em = now(), aceito_por = auth.uid() where id = p_convite and aceito_em is null;
  if not found then
    raise exception 'Este convite não existe, venceu ou foi cancelado.' using hint = 'convite_invalido';
  end if;
  insert into public.membros_empresa (empresa_id, usuario_id, perfil, criado_por)
  values (v_convite.empresa_id, auth.uid(), v_convite.perfil, v_convite.criado_por);
  return v_convite.empresa_id;
end
$$;

/* Equipe com e-mail, que só existe em auth.users. Vazio para quem não pode ler membros. */
create function privado.listar_membros(p_empresa uuid)
returns table (id uuid, usuario_id uuid, nome text, email text, perfil text, ativo boolean)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.usuario_id, p.nome, u.email::text, m.perfil, m.ativo
  from public.membros_empresa m
  join public.usuarios p on p.id = m.usuario_id
  join auth.users u on u.id = m.usuario_id
  where m.empresa_id = p_empresa and p_empresa in (select privado.empresas_permitidas('membros', 'ler'))
  order by p.nome, u.email
$$;

-- ---------------------------------------------------------------- Portas da API

-- "privado" não é exposto. Estas funções só repassam a chamada, com as permissões de quem chama.
create function public.cadastrar_empresa(
  p_razao_social text, p_documento text, p_cidade text, p_uf text, p_nome_fantasia text default null,
  p_telefone text default null, p_email text default null, p_cep text default null,
  p_endereco text default null, p_regime_tributario text default null
) returns uuid language sql security invoker set search_path = ''
as $$
  select privado.cadastrar_empresa(p_razao_social, p_nome_fantasia, p_documento, p_telefone, p_email,
    p_cep, p_endereco, p_cidade, p_uf, p_regime_tributario)
$$;
create function public.meus_convites()
returns table (id uuid, empresa_nome text, perfil text, expira_em timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from privado.listar_meus_convites() $$;
create function public.aceitar_convite(p_convite uuid) returns uuid
language sql security invoker set search_path = ''
as $$ select privado.aceitar_convite(p_convite) $$;
create function public.membros_da_empresa(p_empresa uuid)
returns table (id uuid, usuario_id uuid, nome text, email text, perfil text, ativo boolean)
language sql stable security invoker set search_path = ''
as $$ select * from privado.listar_membros(p_empresa) $$;

revoke all on function
  privado.nova_empresa(text, uuid), privado.criar_empresa(text, text), privado.convites_abertos(),
  privado.cadastrar_empresa(text, text, text, text, text, text, text, text, text, text),
  privado.listar_meus_convites(), privado.aceitar_convite(uuid), privado.listar_membros(uuid),
  public.cadastrar_empresa(text, text, text, text, text, text, text, text, text, text),
  public.meus_convites(), public.aceitar_convite(uuid), public.membros_da_empresa(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  privado.cadastrar_empresa(text, text, text, text, text, text, text, text, text, text),
  privado.listar_meus_convites(), privado.aceitar_convite(uuid), privado.listar_membros(uuid),
  public.cadastrar_empresa(text, text, text, text, text, text, text, text, text, text),
  public.meus_convites(), public.aceitar_convite(uuid), public.membros_da_empresa(uuid)
  to authenticated;

-- ---------------------------------------------------------------- Acesso

-- Incluir alguém sem o aceite dela deixa de ser possível pela API. A política membros_criar fica como segunda barreira.
revoke insert on public.membros_empresa from authenticated;

alter table public.convites enable row level security;
revoke all on public.convites from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.convites to service_role;
grant select, insert (empresa_id, email, perfil), delete on public.convites to authenticated;

create policy convites_ler on public.convites for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('membros', 'ler')));
-- Mesma regra dos membros: só o proprietário convida para a direção.
create policy convites_criar on public.convites for insert to authenticated
  with check (
    (perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'criar')))
    or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'criar')));
create policy convites_excluir on public.convites for delete to authenticated
  using (aceito_em is null and (
    (perfil not in ('proprietario', 'administrador') and empresa_id in (select privado.empresas_permitidas('membros', 'criar')))
    or empresa_id in (select privado.empresas_permitidas('membros_direcao', 'criar'))));

commit;

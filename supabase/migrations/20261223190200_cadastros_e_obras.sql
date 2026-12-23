-- 3 de 4 — Cadastros e obra como centro de custos.
-- Toda tabela tem UNIQUE (empresa_id, id): é o alvo das chaves estrangeiras compostas, que impedem
-- ligar registros de empresas diferentes. Dinheiro em centavos e quantidade em milésimos (bigint, RN-10).
begin;

-- ---------------------------------------------------------------- Tabelas

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nome text not null check (btrim(nome) <> '' and length(nome) <= 200),
  tipo text not null check (tipo in ('pessoa_fisica', 'pessoa_juridica')),
  documento text,
  email text check (length(email) <= 254),
  telefone text check (length(telefone) <= 30),
  cidade text not null check (length(cidade) <= 120),
  uf text not null check (uf ~ '^[A-Z]{2}$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, documento),
  constraint clientes_documento_do_tipo check (
    documento ~ case tipo when 'pessoa_fisica' then '^[0-9]{11}$' else '^[0-9A-Z]{12}[0-9]{2}$' end)
);
comment on column public.clientes.documento is 'CPF ou CNPJ sem pontuação, conforme o tipo. Único dentro da empresa.';

create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nome text not null check (btrim(nome) <> '' and length(nome) <= 200),
  segmento text not null default '' check (length(segmento) <= 120),
  documento text check (documento ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  email text check (length(email) <= 254),
  telefone text check (length(telefone) <= 30),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, documento)
);
comment on column public.fornecedores.documento is 'CPF ou CNPJ sem pontuação. Ligará o emitente do XML ao fornecedor.';

create table public.materiais (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  codigo text not null check (btrim(codigo) <> '' and length(codigo) <= 60),
  descricao text not null check (btrim(descricao) <> '' and length(descricao) <= 300),
  unidade text not null check (unidade in ('un', 'm', 'kit')),
  classificacao text not null check (classificacao in ('gerador', 'inversor', 'estrutura', 'eletrico')),
  estoque_minimo bigint not null default 0 check (estoque_minimo between 0 and 9007199254740991),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, codigo)
);
comment on column public.materiais.estoque_minimo is 'Milésimos da unidade (RN-10). O limite é o maior inteiro exato no navegador.';

create table public.funcionarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  usuario_id uuid,
  nome text not null check (btrim(nome) <> '' and length(nome) <= 200),
  funcao text not null default '' check (length(funcao) <= 120),
  custo_hora bigint check (custo_hora between 0 and 9007199254740991),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, usuario_id),
  -- Só se liga a quem é membro da mesma empresa. Remover o membro preserva o funcionário.
  foreign key (empresa_id, usuario_id) references public.membros_empresa (empresa_id, usuario_id)
    on delete set null (usuario_id)
);
comment on column public.funcionarios.custo_hora is 'Centavos (RN-10). Nulo enquanto não informado. Dado sensível: ver a matriz de permissões.';

create table public.categorias_custo (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  codigo text not null check (codigo ~ '^[a-z][a-z0-9_]{1,59}$'),
  nome text not null check (btrim(nome) <> '' and length(nome) <= 120),
  grupo text not null check (grupo in (
    'materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica', 'pos_obra',
    'administrativa', 'comercial', 'veiculos', 'tecnologia')),
  -- Linha do resultado (RN-09), derivada do grupo para nunca divergir.
  natureza text not null generated always as (
    case
      when grupo = 'pos_obra' then 'pos_obra'
      when grupo in ('materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica') then 'custo_direto'
      else 'despesa_operacional'
    end) stored,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, codigo)
);
comment on table public.categorias_custo is 'Classificação dos custos por empresa. Receita e tributo não entram aqui (RN-06, RN-08).';

create table public.obras (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  codigo text not null check (btrim(codigo) <> '' and length(codigo) <= 60),
  nome text not null check (btrim(nome) <> '' and length(nome) <= 200),
  cliente_id uuid not null,
  status text not null default 'planejada' check (status in ('planejada', 'em_andamento', 'concluida', 'cancelada')),
  potencia_wp integer not null check (potencia_wp > 0),
  cidade text not null check (length(cidade) <= 120),
  uf text not null check (uf ~ '^[A-Z]{2}$'),
  data_inicio date not null,
  data_prevista_conclusao date not null,
  data_conclusao date,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, codigo),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete restrict,
  constraint obras_datas_em_ordem check (data_prevista_conclusao >= data_inicio and data_conclusao >= data_inicio),
  constraint obras_conclusao_com_data check ((status = 'concluida') = (data_conclusao is not null))
);
comment on table public.obras is 'Centro de custos (RN-01). Módulos futuros apontam para (empresa_id, id).';
create index obras_cliente_idx on public.obras (empresa_id, cliente_id);
create index obras_status_idx on public.obras (empresa_id, status);

-- ---------------------------------------------------------------- Permissões

insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('clientes', 'ler', array['proprietario','administrador','financeiro','comercial','gestor_obras','contador']),
  ('clientes', 'criar', array['proprietario','administrador','financeiro','comercial']),
  ('clientes', 'atualizar', array['proprietario','administrador','financeiro','comercial']),
  ('clientes', 'excluir', array['proprietario','administrador']),
  ('fornecedores', 'ler', array['proprietario','administrador','financeiro','gestor_obras','almoxarife','contador']),
  ('fornecedores', 'criar', array['proprietario','administrador','financeiro']),
  ('fornecedores', 'atualizar', array['proprietario','administrador','financeiro']),
  ('fornecedores', 'excluir', array['proprietario','administrador']),
  ('materiais', 'ler', array['proprietario','administrador','financeiro','comercial','gestor_obras','almoxarife','instalador','contador']),
  ('materiais', 'criar', array['proprietario','administrador','almoxarife']),
  ('materiais', 'atualizar', array['proprietario','administrador','almoxarife']),
  ('materiais', 'excluir', array['proprietario','administrador']),
  ('funcionarios', 'ler', array['proprietario','administrador','financeiro','gestor_obras','contador']),
  ('funcionarios', 'criar', array['proprietario','administrador']),
  ('funcionarios', 'atualizar', array['proprietario','administrador']),
  ('funcionarios', 'excluir', array['proprietario','administrador']),
  ('categorias_custo', 'ler', array['proprietario','administrador','financeiro','gestor_obras','contador']),
  ('categorias_custo', 'criar', array['proprietario','administrador','financeiro']),
  ('categorias_custo', 'atualizar', array['proprietario','administrador','financeiro']),
  ('categorias_custo', 'excluir', array['proprietario','administrador']),
  ('obras', 'ler', array['proprietario','administrador','financeiro','comercial','gestor_obras','almoxarife','instalador','contador']),
  ('obras', 'criar', array['proprietario','administrador','gestor_obras']),
  ('obras', 'atualizar', array['proprietario','administrador','gestor_obras']),
  ('obras', 'excluir', array['proprietario','administrador'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Gatilhos

create trigger antes_de_atualizar before update on public.clientes
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.clientes
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.fornecedores
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.fornecedores
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.materiais
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.materiais
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.funcionarios
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.funcionarios
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.categorias_custo
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.categorias_custo
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.obras
  for each row execute function privado.antes_de_atualizar();
create trigger registrar_auditoria after insert or update or delete on public.obras
  for each row execute function privado.registrar_auditoria();

-- ---------------------------------------------------------------- Acesso

alter table public.clientes enable row level security;
alter table public.fornecedores enable row level security;
alter table public.materiais enable row level security;
alter table public.funcionarios enable row level security;
alter table public.categorias_custo enable row level security;
alter table public.obras enable row level security;

revoke all on public.clientes, public.fornecedores, public.materiais, public.funcionarios, public.categorias_custo, public.obras
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.clientes, public.fornecedores, public.materiais, public.funcionarios, public.categorias_custo, public.obras
  to service_role;
grant select, delete on public.clientes, public.fornecedores, public.materiais, public.funcionarios, public.categorias_custo, public.obras
  to authenticated;

-- id, empresa_id (na atualização), autoria e datas de controle ficam de fora: a API não as aceita.
grant insert (empresa_id, nome, tipo, documento, email, telefone, cidade, uf, ativo),
  update (nome, tipo, documento, email, telefone, cidade, uf, ativo) on public.clientes to authenticated;
grant insert (empresa_id, nome, segmento, documento, email, telefone, ativo),
  update (nome, segmento, documento, email, telefone, ativo) on public.fornecedores to authenticated;
grant insert (empresa_id, codigo, descricao, unidade, classificacao, estoque_minimo, ativo),
  update (codigo, descricao, unidade, classificacao, estoque_minimo, ativo) on public.materiais to authenticated;
grant insert (empresa_id, usuario_id, nome, funcao, custo_hora, ativo),
  update (usuario_id, nome, funcao, custo_hora, ativo) on public.funcionarios to authenticated;
-- Mudar o grupo de uma categoria em uso reescreveria resultados passados.
grant insert (empresa_id, codigo, nome, grupo, ativa),
  update (nome, ativa) on public.categorias_custo to authenticated;
grant insert (empresa_id, codigo, nome, cliente_id, status, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao, data_conclusao),
  update (codigo, nome, cliente_id, status, potencia_wp, cidade, uf, data_inicio, data_prevista_conclusao, data_conclusao) on public.obras to authenticated;

create policy clientes_ler on public.clientes for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('clientes', 'ler')));
create policy clientes_criar on public.clientes for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('clientes', 'criar')));
create policy clientes_atualizar on public.clientes for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('clientes', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('clientes', 'atualizar')));
create policy clientes_excluir on public.clientes for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('clientes', 'excluir')));

create policy fornecedores_ler on public.fornecedores for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('fornecedores', 'ler')));
create policy fornecedores_criar on public.fornecedores for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('fornecedores', 'criar')));
create policy fornecedores_atualizar on public.fornecedores for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('fornecedores', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('fornecedores', 'atualizar')));
create policy fornecedores_excluir on public.fornecedores for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('fornecedores', 'excluir')));

create policy materiais_ler on public.materiais for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('materiais', 'ler')));
create policy materiais_criar on public.materiais for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('materiais', 'criar')));
create policy materiais_atualizar on public.materiais for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('materiais', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('materiais', 'atualizar')));
create policy materiais_excluir on public.materiais for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('materiais', 'excluir')));

create policy funcionarios_ler on public.funcionarios for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('funcionarios', 'ler')));
create policy funcionarios_criar on public.funcionarios for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('funcionarios', 'criar')));
create policy funcionarios_atualizar on public.funcionarios for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('funcionarios', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('funcionarios', 'atualizar')));
create policy funcionarios_excluir on public.funcionarios for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('funcionarios', 'excluir')));

create policy categorias_custo_ler on public.categorias_custo for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('categorias_custo', 'ler')));
create policy categorias_custo_criar on public.categorias_custo for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('categorias_custo', 'criar')));
create policy categorias_custo_atualizar on public.categorias_custo for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('categorias_custo', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('categorias_custo', 'atualizar')));
create policy categorias_custo_excluir on public.categorias_custo for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('categorias_custo', 'excluir')));

create policy obras_ler on public.obras for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras', 'ler')));
create policy obras_criar on public.obras for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('obras', 'criar')));
create policy obras_atualizar on public.obras for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('obras', 'atualizar')));
create policy obras_excluir on public.obras for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras', 'excluir')));

commit;

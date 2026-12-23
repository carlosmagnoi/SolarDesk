-- 7 — Cadastros fundamentais: clientes, fornecedores, mão de obra, materiais e categorias de custo.
-- Nenhuma tabela é apagada. A única coluna recriada é categorias_custo.natureza, que é calculada a partir do grupo.
-- A versão do site anterior a este arquivo continua funcionando depois dele.
begin;

-- ---------------------------------------------------------------- Pesquisa

/* Texto sem acento e em minúsculas, para a pesquisa. Precisa equivaler a normalizarBusca, na aplicação. */
create function privado.normalizar(p_texto text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select lower(translate(p_texto,
    'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ',
    'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn'))
$$;
revoke all on function privado.normalizar(text) from public, anon, authenticated, service_role;
-- Quem grava um registro calcula a coluna "busca" com a própria permissão.
grant execute on function privado.normalizar(text) to authenticated, service_role;

/* Igual à da migration 2, mas sem a coluna "busca", que só repete dados pessoais já registrados. */
create or replace function privado.registrar_auditoria() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'busca' end;
  v_depois jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'busca' end;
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
    coalesce(v_registro ->> 'empresa_id', v_registro ->> 'id')::uuid,
    auth.uid(), tg_table_name, (v_registro ->> 'id')::uuid, tg_op, v_antes, v_depois);
  return null;
end
$$;

-- ---------------------------------------------------------------- Clientes

alter table public.clientes
  add column nome_fantasia text check (length(nome_fantasia) <= 200),
  add column whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  add column cep text check (cep ~ '^[0-9]{8}$'),
  add column endereco text check (length(endereco) <= 300),
  add column observacoes text check (length(observacoes) <= 2000);
alter table public.clientes add column busca text generated always as (privado.normalizar(
  nome || ' ' || coalesce(nome_fantasia, '') || ' ' || coalesce(documento, '') || ' ' || coalesce(email, '') || ' ' ||
  coalesce(telefone, '') || ' ' || coalesce(whatsapp, '') || ' ' || cidade)) stored;
comment on column public.clientes.nome is 'Nome da pessoa ou razão social.';

create table public.interacoes_cliente (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  cliente_id uuid not null,
  tipo text not null check (tipo in ('ligacao', 'whatsapp', 'email', 'reuniao', 'visita', 'outro')),
  descricao text not null check (btrim(descricao) <> '' and length(descricao) <= 1000),
  ocorrido_em date not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete restrict
);
comment on table public.interacoes_cliente is 'Histórico de relacionamento. A aplicação só acrescenta: correção é um novo registro.';
create index interacoes_cliente_idx on public.interacoes_cliente (empresa_id, cliente_id, ocorrido_em desc);

-- ---------------------------------------------------------------- Fornecedores

alter table public.fornecedores
  add column nome_fantasia text check (length(nome_fantasia) <= 200),
  add column inscricao_estadual text check (length(inscricao_estadual) <= 20),
  add column contato text check (length(contato) <= 120),
  add column whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  add column cep text check (cep ~ '^[0-9]{8}$'),
  add column endereco text check (length(endereco) <= 300),
  add column cidade text check (length(cidade) <= 120),
  add column uf text check (uf ~ '^[A-Z]{2}$'),
  add column condicoes_pagamento text check (length(condicoes_pagamento) <= 300),
  add column observacoes text check (length(observacoes) <= 2000);
alter table public.fornecedores add column busca text generated always as (privado.normalizar(
  nome || ' ' || coalesce(nome_fantasia, '') || ' ' || coalesce(documento, '') || ' ' || coalesce(contato, '') || ' ' ||
  coalesce(email, '') || ' ' || coalesce(telefone, '') || ' ' || coalesce(whatsapp, '') || ' ' || coalesce(cidade, ''))) stored;

-- O segmento era texto livre e passa a ser uma lista. O texto antigo fica nas observações.
update public.fornecedores
  set observacoes = 'Segmento anterior: ' || segmento, segmento = 'outros'
  where segmento not in ('', 'equipamentos', 'estruturas', 'material_eletrico', 'ferragens', 'ferramentas', 'engenharia', 'transporte', 'locacao', 'servicos', 'outros');
alter table public.fornecedores add constraint fornecedores_segmento_lista check (segmento in (
  '', 'equipamentos', 'estruturas', 'material_eletrico', 'ferragens', 'ferramentas', 'engenharia', 'transporte', 'locacao', 'servicos', 'outros'));
-- O documento já é único na empresa. Sem documento, o que não pode se repetir é o nome.
create unique index fornecedores_sem_documento_idx on public.fornecedores (empresa_id, privado.normalizar(btrim(nome)))
  where documento is null;
comment on column public.fornecedores.nome is 'Razão social.';
comment on column public.fornecedores.segmento is 'Categoria de fornecimento. Vazio só em registros anteriores à lista.';

-- ---------------------------------------------------------------- Mão de obra

alter table public.funcionarios
  add column tipo_contratacao text not null default 'proprio' check (tipo_contratacao in ('proprio', 'autonomo', 'terceirizado')),
  add column especialidade text check (length(especialidade) <= 120),
  add column telefone text check (length(telefone) <= 30),
  add column whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  add column email text check (length(email) <= 254),
  add column observacoes text check (length(observacoes) <= 2000);
alter table public.funcionarios add column busca text generated always as (privado.normalizar(
  nome || ' ' || funcao || ' ' || coalesce(especialidade, ''))) stored;
comment on table public.funcionarios is 'Próprios, autônomos e terceirizados. Valores ficam em remuneracoes, com permissão própria.';

/* Separada de funcionarios porque o RLS protege linhas, e não colunas: quem monta equipes vê a pessoa, não o salário. */
create table public.remuneracoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  funcionario_id uuid not null,
  valor_diaria bigint check (valor_diaria between 0 and 9007199254740991),
  valor_hora bigint check (valor_hora between 0 and 9007199254740991),
  valor_modulo bigint check (valor_modulo between 0 and 9007199254740991),
  salario_mensal bigint check (salario_mensal between 0 and 9007199254740991),
  encargos integer check (encargos between 0 and 100000),
  beneficios_mensais bigint check (beneficios_mensais between 0 and 9007199254740991),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, funcionario_id),
  foreign key (empresa_id, funcionario_id) references public.funcionarios (empresa_id, id) on delete cascade
);
comment on table public.remuneracoes is 'Valores em centavos (RN-10). Só a direção altera; só direção e financeiro leem.';
comment on column public.remuneracoes.encargos is 'Pontos-base sobre o salário, informados pela empresa. O sistema não sugere percentual legal (RN-07).';

insert into public.remuneracoes (empresa_id, funcionario_id, valor_hora)
  select empresa_id, id, custo_hora from public.funcionarios where custo_hora is not null;
update public.funcionarios set custo_hora = null where custo_hora is not null;
comment on column public.funcionarios.custo_hora is 'Sem uso: o valor passou para remuneracoes.valor_hora. A API não lê nem grava.';

-- ---------------------------------------------------------------- Materiais

alter table public.materiais drop constraint materiais_classificacao_check;
update public.materiais set classificacao = case classificacao
  when 'gerador' then 'modulos' when 'inversor' then 'inversores' when 'estrutura' then 'estruturas' else 'diversos' end;
alter table public.materiais add constraint materiais_classificacao_check check (classificacao in (
  'modulos', 'inversores', 'microinversores', 'estruturas', 'mini_trilhos', 'grampos', 'cabos', 'conectores',
  'disjuntores', 'dps', 'string_boxes', 'aterramento', 'eletrodutos', 'ferramentas', 'diversos'));
alter table public.materiais drop constraint materiais_unidade_check;
alter table public.materiais add constraint materiais_unidade_check check (unidade in ('un', 'pc', 'par', 'kit', 'cx', 'rl', 'm', 'kg', 'l'));
alter table public.materiais
  add column fabricante text check (length(fabricante) <= 120),
  add column modelo text check (length(modelo) <= 120),
  add column ncm text check (ncm ~ '^[0-9]{8}$'),
  add column especificacoes text check (length(especificacoes) <= 4000);
alter table public.materiais add column busca text generated always as (privado.normalizar(
  codigo || ' ' || descricao || ' ' || coalesce(fabricante, '') || ' ' || coalesce(modelo, '') || ' ' || coalesce(ncm, ''))) stored;
comment on table public.materiais is 'Catálogo. Não tem saldo nem custo: os dois virão das movimentações de estoque (RN-03).';

create table public.materiais_fornecedores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  material_id uuid not null,
  fornecedor_id uuid not null,
  codigo text not null check (codigo = btrim(codigo) and codigo <> '' and length(codigo) <= 60),
  descricao text check (length(descricao) <= 300),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  -- Um código de fornecedor aponta para um único material: é a chave da futura leitura do XML.
  unique (empresa_id, fornecedor_id, codigo),
  foreign key (empresa_id, material_id) references public.materiais (empresa_id, id) on delete restrict,
  foreign key (empresa_id, fornecedor_id) references public.fornecedores (empresa_id, id) on delete restrict
);
comment on table public.materiais_fornecedores is 'Código (cProd) e descrição que cada fornecedor usa na nota para um material do catálogo.';
create index materiais_fornecedores_material_idx on public.materiais_fornecedores (empresa_id, material_id);

-- ---------------------------------------------------------------- Categorias de custo

alter table public.categorias_custo drop column natureza;
alter table public.categorias_custo drop constraint categorias_custo_grupo_check;
alter table public.categorias_custo add constraint categorias_custo_grupo_check check (grupo in (
  'materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica', 'pos_obra',
  'administrativa', 'comercial', 'veiculos', 'tecnologia', 'financeira', 'tributos'));
alter table public.categorias_custo add column natureza text not null generated always as (
  case
    when grupo = 'pos_obra' then 'pos_obra'
    when grupo in ('materiais', 'mao_de_obra', 'servicos_terceiros', 'logistica') then 'custo_direto'
    when grupo = 'tributos' then 'tributo'
    else 'despesa_operacional'
  end) stored;
alter table public.categorias_custo add column classificacao text;
update public.categorias_custo set classificacao = case
  when natureza in ('custo_direto', 'pos_obra') then 'custo_direto'
  when grupo in ('comercial', 'veiculos') then 'despesa_variavel'
  else 'despesa_fixa' end;
alter table public.categorias_custo alter column classificacao set not null;
-- A leitura gerencial não pode contradizer a linha do resultado (RN-09).
alter table public.categorias_custo add constraint categorias_custo_classificacao_check check (
  classificacao = 'custo_indireto'
  or (classificacao = 'custo_direto' and natureza in ('custo_direto', 'pos_obra'))
  or (classificacao in ('despesa_fixa', 'despesa_variavel') and natureza in ('despesa_operacional', 'tributo')));
alter table public.categorias_custo add column busca text generated always as (privado.normalizar(nome)) stored;
comment on table public.categorias_custo is
  'Classificação dos custos por empresa. "Tributos" tem natureza própria e não soma nas despesas: devido e pago vêm da apuração (RN-06).';
comment on column public.categorias_custo.classificacao is 'Leitura gerencial escolhida pela empresa. Não muda a linha do resultado, que vem do grupo.';

/* Acrescenta o que faltar, sem tocar no que a empresa já tem. */
create function privado.criar_categorias_padrao(p_empresa uuid) returns void
language sql set search_path = ''
as $$
  insert into public.categorias_custo (empresa_id, codigo, nome, grupo, classificacao) values
    (p_empresa, 'equipamentos', 'Equipamentos', 'materiais', 'custo_direto'),
    (p_empresa, 'materiais', 'Materiais', 'materiais', 'custo_direto'),
    (p_empresa, 'mao_de_obra', 'Mão de obra', 'mao_de_obra', 'custo_direto'),
    (p_empresa, 'engenharia', 'Engenharia', 'servicos_terceiros', 'custo_direto'),
    (p_empresa, 'transporte', 'Transporte', 'logistica', 'custo_direto'),
    (p_empresa, 'combustivel', 'Combustível', 'logistica', 'custo_direto'),
    (p_empresa, 'alimentacao', 'Alimentação', 'logistica', 'custo_direto'),
    (p_empresa, 'hospedagem', 'Hospedagem', 'logistica', 'custo_direto'),
    (p_empresa, 'comissoes', 'Comissões', 'comercial', 'despesa_variavel'),
    (p_empresa, 'tributos', 'Tributos', 'tributos', 'despesa_variavel'),
    (p_empresa, 'administrativa', 'Despesas administrativas', 'administrativa', 'despesa_fixa'),
    (p_empresa, 'financeira', 'Despesas financeiras', 'financeira', 'despesa_variavel'),
    (p_empresa, 'garantia', 'Garantias', 'pos_obra', 'custo_direto'),
    (p_empresa, 'retrabalho', 'Retrabalho', 'pos_obra', 'custo_direto'),
    (p_empresa, 'manutencao', 'Manutenção', 'pos_obra', 'custo_direto')
  on conflict (empresa_id, codigo) do nothing
$$;

create or replace function privado.nova_empresa(p_nome text, p_usuario uuid) returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_empresa uuid;
begin
  insert into public.empresas (nome) values (btrim(p_nome)) returning id into v_empresa;
  insert into public.membros_empresa (empresa_id, usuario_id, perfil) values (v_empresa, p_usuario, 'proprietario');
  perform privado.criar_categorias_padrao(v_empresa);
  return v_empresa;
end
$$;
revoke all on function privado.criar_categorias_padrao(uuid) from public, anon, authenticated, service_role;

select privado.criar_categorias_padrao(id) from public.empresas;

-- ---------------------------------------------------------------- Permissões

insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('interacoes_cliente', 'ler', array['proprietario','administrador','financeiro','comercial','gestor_obras']),
  ('interacoes_cliente', 'criar', array['proprietario','administrador','financeiro','comercial']),
  ('remuneracoes', 'ler', array['proprietario','administrador','financeiro']),
  ('remuneracoes', 'criar', array['proprietario','administrador']),
  ('remuneracoes', 'atualizar', array['proprietario','administrador']),
  ('materiais_fornecedores', 'ler', array['proprietario','administrador','financeiro','gestor_obras','almoxarife','contador']),
  ('materiais_fornecedores', 'criar', array['proprietario','administrador','almoxarife']),
  ('materiais_fornecedores', 'excluir', array['proprietario','administrador','almoxarife'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Gatilhos

create trigger antes_de_atualizar before update on public.interacoes_cliente
  for each row execute function privado.antes_de_atualizar('cliente_id');
create trigger registrar_auditoria after insert or update or delete on public.interacoes_cliente
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.remuneracoes
  for each row execute function privado.antes_de_atualizar('funcionario_id');
create trigger registrar_auditoria after insert or update or delete on public.remuneracoes
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.materiais_fornecedores
  for each row execute function privado.antes_de_atualizar('material_id', 'fornecedor_id');
create trigger registrar_auditoria after insert or update or delete on public.materiais_fornecedores
  for each row execute function privado.registrar_auditoria();

-- ---------------------------------------------------------------- Acesso

alter table public.interacoes_cliente enable row level security;
alter table public.remuneracoes enable row level security;
alter table public.materiais_fornecedores enable row level security;

revoke all on public.interacoes_cliente, public.remuneracoes, public.materiais_fornecedores
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.interacoes_cliente, public.remuneracoes, public.materiais_fornecedores to service_role;

grant select, insert (empresa_id, cliente_id, tipo, descricao, ocorrido_em) on public.interacoes_cliente to authenticated;
grant select, insert (empresa_id, funcionario_id, valor_diaria, valor_hora, valor_modulo, salario_mensal, encargos, beneficios_mensais),
  update (valor_diaria, valor_hora, valor_modulo, salario_mensal, encargos, beneficios_mensais) on public.remuneracoes to authenticated;
grant select, insert (empresa_id, material_id, fornecedor_id, codigo, descricao), delete on public.materiais_fornecedores to authenticated;

grant insert (nome_fantasia, whatsapp, cep, endereco, observacoes),
  update (nome_fantasia, whatsapp, cep, endereco, observacoes) on public.clientes to authenticated;
grant insert (nome_fantasia, inscricao_estadual, contato, whatsapp, cep, endereco, cidade, uf, condicoes_pagamento, observacoes),
  update (nome_fantasia, inscricao_estadual, contato, whatsapp, cep, endereco, cidade, uf, condicoes_pagamento, observacoes)
  on public.fornecedores to authenticated;
grant insert (fabricante, modelo, ncm, especificacoes), update (fabricante, modelo, ncm, especificacoes) on public.materiais to authenticated;
grant insert (classificacao), update (classificacao) on public.categorias_custo to authenticated;

-- Retira custo_hora da API: leitura, inclusão e alteração passam a ser por coluna.
revoke select, insert, update on public.funcionarios from authenticated;
grant select (id, empresa_id, usuario_id, nome, tipo_contratacao, funcao, especialidade, telefone, whatsapp, email, observacoes, ativo, criado_em, criado_por, atualizado_em, busca),
  insert (empresa_id, usuario_id, nome, tipo_contratacao, funcao, especialidade, telefone, whatsapp, email, observacoes, ativo),
  update (usuario_id, nome, tipo_contratacao, funcao, especialidade, telefone, whatsapp, email, observacoes, ativo)
  on public.funcionarios to authenticated;

create policy interacoes_cliente_ler on public.interacoes_cliente for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('interacoes_cliente', 'ler')));
create policy interacoes_cliente_criar on public.interacoes_cliente for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('interacoes_cliente', 'criar')));

create policy remuneracoes_ler on public.remuneracoes for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('remuneracoes', 'ler')));
create policy remuneracoes_criar on public.remuneracoes for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('remuneracoes', 'criar')));
create policy remuneracoes_atualizar on public.remuneracoes for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('remuneracoes', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('remuneracoes', 'atualizar')));

create policy materiais_fornecedores_ler on public.materiais_fornecedores for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('materiais_fornecedores', 'ler')));
create policy materiais_fornecedores_criar on public.materiais_fornecedores for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('materiais_fornecedores', 'criar')));
create policy materiais_fornecedores_excluir on public.materiais_fornecedores for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('materiais_fornecedores', 'excluir')));

commit;

-- A API relê a estrutura do banco sem esperar.
notify pgrst, 'reload schema';

-- 8 — Gestão de obras: código automático, etapas, situação, dados técnicos, equipe, valores e histórico.
-- Nenhuma tabela, coluna ou registro é apagado. A versão do site anterior a este arquivo continua funcionando depois dele.
begin;

-- ---------------------------------------------------------------- Obras

alter table public.obras
  add column etapa text not null default 'planejamento' check (etapa in (
    'planejamento', 'projeto', 'homologacao', 'aquisicao', 'aguardando_instalacao', 'em_instalacao',
    'comissionamento', 'aguardando_conexao', 'concluida')),
  add column situacao text not null default 'ativa' check (situacao in ('ativa', 'suspensa', 'cancelada')),
  add column motivo_situacao text check (btrim(motivo_situacao) <> '' and length(motivo_situacao) <= 500),
  add column arquivada boolean not null default false,
  add column cep text check (cep ~ '^[0-9]{8}$'),
  add column endereco text check (length(endereco) <= 300),
  add column responsavel_tecnico_id uuid,
  add column responsavel_comercial_id uuid,
  add column quantidade_modulos integer check (quantidade_modulos > 0),
  add column modelo_inversor text check (length(modelo_inversor) <= 200),
  add column quantidade_inversores integer check (quantidade_inversores > 0),
  add column tipo_estrutura text check (tipo_estrutura in ('mini_trilho', 'trilho', 'inclinada', 'solo', 'estacionamento', 'rastreador', 'outra')),
  add column tipo_telhado text check (tipo_telhado in ('ceramico', 'fibrocimento', 'metalico', 'laje', 'sem_telhado', 'outro')),
  add column observacoes text check (length(observacoes) <= 2000),
  add foreign key (empresa_id, responsavel_tecnico_id) references public.funcionarios (empresa_id, id) on delete restrict,
  add foreign key (empresa_id, responsavel_comercial_id) references public.funcionarios (empresa_id, id) on delete restrict;
create index obras_responsavel_tecnico_idx on public.obras (empresa_id, responsavel_tecnico_id);
create index obras_responsavel_comercial_idx on public.obras (empresa_id, responsavel_comercial_id);

-- Obras que já existiam: a etapa mais próxima do status antigo.
update public.obras set
  etapa = case status when 'em_andamento' then 'em_instalacao' when 'concluida' then 'concluida' else 'planejamento' end,
  situacao = case status when 'cancelada' then 'cancelada' else 'ativa' end,
  motivo_situacao = case status when 'cancelada' then 'Cancelada antes do controle de etapas.' end;

alter table public.obras drop constraint obras_status_check;
alter table public.obras
  add constraint obras_status_check check (status in ('planejada', 'em_andamento', 'suspensa', 'concluida', 'cancelada')),
  add constraint obras_concluida_ativa check (etapa <> 'concluida' or situacao = 'ativa'),
  add constraint obras_situacao_com_motivo check ((situacao = 'ativa') = (motivo_situacao is null)),
  -- Arquivar tira da lista: o que ainda está em execução não pode sumir de vista.
  add constraint obras_arquivada_encerrada check (not arquivada or etapa = 'concluida' or situacao = 'cancelada');
comment on column public.obras.status is 'Resumo de etapa e situacao, para os indicadores. Calculado por gatilho: o valor enviado é ignorado.';
comment on column public.obras.etapa is 'Onde a obra está. Continua guardada enquanto ela está suspensa ou cancelada.';
comment on column public.obras.codigo is 'Gerado na criação (RN-01). A API não envia nem altera.';

-- ---------------------------------------------------------------- Código automático e status

create table privado.contadores_obra (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  ano integer not null,
  ultimo integer not null,
  primary key (empresa_id, ano)
);
alter table privado.contadores_obra enable row level security;
revoke all on privado.contadores_obra from public, anon, authenticated, service_role;

/* OB-<ano>-<sequência>. O contador fica bloqueado até o fim da transação: duas obras criadas ao mesmo tempo
   recebem números diferentes, e uma criação que falha não gasta número. */
create function privado.definir_codigo_da_obra() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_ano integer := extract(year from now() at time zone 'America/Sao_Paulo');
  v_numero integer;
begin
  if new.codigo is not null then return new; end if;
  loop
    insert into privado.contadores_obra as c (empresa_id, ano, ultimo) values (new.empresa_id, v_ano, 1)
      on conflict (empresa_id, ano) do update set ultimo = c.ultimo + 1
      returning ultimo into v_numero;
    new.codigo := 'OB-' || v_ano || '-' || lpad(v_numero::text, greatest(3, length(v_numero::text)), '0');
    -- Um código gravado antes deste arquivo pode já ocupar o número.
    exit when not exists (select 1 from public.obras where empresa_id = new.empresa_id and codigo = new.codigo);
  end loop;
  return new;
end
$$;

create function privado.derivar_status_da_obra() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.status := case
    when new.situacao <> 'ativa' then new.situacao
    when new.etapa = 'concluida' then 'concluida'
    when new.etapa = 'planejamento' then 'planejada'
    else 'em_andamento' end;
  return new;
end
$$;

-- ---------------------------------------------------------------- Equipe, valores e histórico

create table public.obras_equipe (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  obra_id uuid not null,
  funcionario_id uuid not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, obra_id, funcionario_id),
  foreign key (empresa_id, obra_id) references public.obras (empresa_id, id) on delete cascade,
  foreign key (empresa_id, funcionario_id) references public.funcionarios (empresa_id, id) on delete restrict
);
comment on table public.obras_equipe is 'Quem trabalha na obra. Horas e custos virão do apontamento, em tabela própria.';
create index obras_equipe_funcionario_idx on public.obras_equipe (empresa_id, funcionario_id);

/* Separada de obras porque o RLS protege linhas, e não colunas: instalador e almoxarife veem a obra, não o contrato. */
create table public.obras_valores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  obra_id uuid not null,
  valor_contrato bigint check (valor_contrato between 0 and 9007199254740991),
  custo_estimado bigint check (custo_estimado between 0 and 9007199254740991),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, obra_id),
  foreign key (empresa_id, obra_id) references public.obras (empresa_id, id) on delete cascade
);
comment on table public.obras_valores is 'Valor contratado e orçamento inicial, em centavos (RN-10). Nulo é não informado. Custo realizado nunca fica aqui: virá dos lançamentos.';

/* Não tem gatilho de auditoria: já é um registro que ninguém altera, e as mudanças da obra são auditadas nela. */
create table public.obras_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  obra_id uuid not null,
  evento text not null check (evento in ('criacao', 'etapa', 'situacao', 'arquivamento')),
  de text,
  para text,
  motivo text,
  -- Nome no momento do fato: nem todo perfil pode consultar a equipe.
  autor text not null default '',
  criado_em timestamptz not null default clock_timestamp(),
  criado_por uuid,
  unique (empresa_id, id),
  foreign key (empresa_id, obra_id) references public.obras (empresa_id, id) on delete cascade
);
comment on table public.obras_historico is 'Mudanças de etapa, situação e arquivamento. Gravado só por gatilho.';
create index obras_historico_obra_idx on public.obras_historico (empresa_id, obra_id, criado_em);

insert into public.obras_historico (empresa_id, obra_id, evento, para, criado_em, criado_por)
  select empresa_id, id, 'criacao', etapa, criado_em, criado_por from public.obras;

create function privado.registrar_historico_da_obra() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_autor text := coalesce((select nome from public.usuarios where id = auth.uid()), '');
begin
  insert into public.obras_historico (empresa_id, obra_id, evento, de, para, motivo, autor, criado_por)
  select new.empresa_id, new.id, m.evento, m.de, m.para, m.motivo, v_autor, auth.uid()
  from (values
    (1, tg_op = 'INSERT', 'criacao', null, new.etapa, null),
    (2, tg_op = 'UPDATE' and old.etapa <> new.etapa, 'etapa', old.etapa, new.etapa, null),
    (3, tg_op = 'UPDATE' and old.situacao <> new.situacao, 'situacao', old.situacao, new.situacao, new.motivo_situacao),
    (4, tg_op = 'UPDATE' and old.arquivada <> new.arquivada, 'arquivamento', null, case when new.arquivada then 'arquivada' else 'reaberta' end, null)
  ) as m (ordem, ocorreu, evento, de, para, motivo)
  where m.ocorreu order by m.ordem;
  return null;
end
$$;

revoke all on function privado.definir_codigo_da_obra(), privado.derivar_status_da_obra(), privado.registrar_historico_da_obra()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- Gravação

/* Grava a obra, a equipe e os valores juntos: ou tudo, ou nada. Roda com a permissão de quem chama, e por isso
   cada tabela confere o RLS. Parte enviada como nula não é tocada. Etapa e situação mudam por outro caminho. */
create function public.salvar_obra(p_empresa uuid, p_obra uuid, p_ficha jsonb, p_equipe uuid[], p_valores jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_obra uuid;
begin
  if p_obra is null then
    insert into public.obras (
      empresa_id, nome, cliente_id, cep, endereco, cidade, uf, responsavel_tecnico_id, responsavel_comercial_id, potencia_wp,
      quantidade_modulos, modelo_inversor, quantidade_inversores, tipo_estrutura, tipo_telhado, data_inicio, data_prevista_conclusao, observacoes)
    select p_empresa, f.nome, f.cliente_id, f.cep, f.endereco, f.cidade, f.uf, f.responsavel_tecnico_id, f.responsavel_comercial_id, f.potencia_wp,
      f.quantidade_modulos, f.modelo_inversor, f.quantidade_inversores, f.tipo_estrutura, f.tipo_telhado, f.data_inicio, f.data_prevista_conclusao, f.observacoes
    from jsonb_populate_record(null::public.obras, p_ficha) f
    returning id into v_obra;
  else
    update public.obras o set
      nome = f.nome, cliente_id = f.cliente_id, cep = f.cep, endereco = f.endereco, cidade = f.cidade, uf = f.uf,
      responsavel_tecnico_id = f.responsavel_tecnico_id, responsavel_comercial_id = f.responsavel_comercial_id, potencia_wp = f.potencia_wp,
      quantidade_modulos = f.quantidade_modulos, modelo_inversor = f.modelo_inversor, quantidade_inversores = f.quantidade_inversores,
      tipo_estrutura = f.tipo_estrutura, tipo_telhado = f.tipo_telhado, data_inicio = f.data_inicio,
      data_prevista_conclusao = f.data_prevista_conclusao, observacoes = f.observacoes,
      -- Só a obra concluída tem data de conclusão, e ela não pode ficar sem.
      data_conclusao = case when o.etapa = 'concluida' then coalesce(f.data_conclusao, o.data_conclusao) end
    from jsonb_populate_record(null::public.obras, p_ficha) f
    where o.empresa_id = p_empresa and o.id = p_obra
    returning o.id into v_obra;
    -- O RLS não dá erro ao recusar uma alteração: apenas não encontra a linha.
    if v_obra is null then raise exception 'Obra inexistente ou sem permissão.' using errcode = '42501'; end if;
  end if;

  if p_equipe is not null then
    delete from public.obras_equipe where empresa_id = p_empresa and obra_id = v_obra and funcionario_id <> all (p_equipe);
    insert into public.obras_equipe (empresa_id, obra_id, funcionario_id)
      select distinct p_empresa, v_obra, pessoa from unnest(p_equipe) pessoa
      on conflict (empresa_id, obra_id, funcionario_id) do nothing;
  end if;

  if p_valores is not null then
    insert into public.obras_valores as v (empresa_id, obra_id, valor_contrato, custo_estimado)
      values (p_empresa, v_obra, (p_valores ->> 'valor_contrato')::bigint, (p_valores ->> 'custo_estimado')::bigint)
      on conflict (empresa_id, obra_id) do update set valor_contrato = excluded.valor_contrato, custo_estimado = excluded.custo_estimado;
  end if;
  return v_obra;
end
$$;
revoke all on function public.salvar_obra(uuid, uuid, jsonb, uuid[], jsonb) from public, anon, authenticated, service_role;
grant execute on function public.salvar_obra(uuid, uuid, jsonb, uuid[], jsonb) to authenticated;

-- ---------------------------------------------------------------- Permissões

insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('obras_equipe', 'ler', array['proprietario','administrador','financeiro','gestor_obras','contador']),
  ('obras_equipe', 'criar', array['proprietario','administrador','gestor_obras']),
  ('obras_equipe', 'excluir', array['proprietario','administrador','gestor_obras']),
  ('obras_valores', 'ler', array['proprietario','administrador','financeiro','comercial','gestor_obras','contador']),
  ('obras_valores', 'criar', array['proprietario','administrador','gestor_obras']),
  ('obras_valores', 'atualizar', array['proprietario','administrador','gestor_obras'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Gatilhos

create trigger definir_codigo before insert on public.obras
  for each row execute function privado.definir_codigo_da_obra();
create trigger derivar_status before insert or update on public.obras
  for each row execute function privado.derivar_status_da_obra();
create trigger registrar_historico after insert or update on public.obras
  for each row execute function privado.registrar_historico_da_obra();
create trigger antes_de_atualizar before update on public.obras_equipe
  for each row execute function privado.antes_de_atualizar('obra_id', 'funcionario_id');
create trigger registrar_auditoria after insert or update or delete on public.obras_equipe
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.obras_valores
  for each row execute function privado.antes_de_atualizar('obra_id');
create trigger registrar_auditoria after insert or update or delete on public.obras_valores
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.obras_historico
  for each row execute function privado.impedir_alteracao();

-- ---------------------------------------------------------------- Acesso

alter table public.obras_equipe enable row level security;
alter table public.obras_valores enable row level security;
alter table public.obras_historico enable row level security;

revoke all on public.obras_equipe, public.obras_valores, public.obras_historico from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.obras_equipe, public.obras_valores to service_role;
grant select on public.obras_historico to service_role;

grant select, insert (empresa_id, obra_id, funcionario_id), delete on public.obras_equipe to authenticated;
grant select, insert (empresa_id, obra_id, valor_contrato, custo_estimado), update (valor_contrato, custo_estimado) on public.obras_valores to authenticated;
grant select on public.obras_historico to authenticated;

-- O código é do banco, e o status é consequência da etapa e da situação.
revoke insert (codigo, status), update (codigo, status) on public.obras from authenticated;
grant insert (cep, endereco, responsavel_tecnico_id, responsavel_comercial_id, quantidade_modulos, modelo_inversor, quantidade_inversores,
    tipo_estrutura, tipo_telhado, observacoes),
  update (cep, endereco, responsavel_tecnico_id, responsavel_comercial_id, quantidade_modulos, modelo_inversor, quantidade_inversores,
    tipo_estrutura, tipo_telhado, observacoes, etapa, situacao, motivo_situacao, arquivada)
  on public.obras to authenticated;

create policy obras_equipe_ler on public.obras_equipe for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras_equipe', 'ler')));
create policy obras_equipe_criar on public.obras_equipe for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('obras_equipe', 'criar')));
create policy obras_equipe_excluir on public.obras_equipe for delete to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras_equipe', 'excluir')));

create policy obras_valores_ler on public.obras_valores for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras_valores', 'ler')));
create policy obras_valores_criar on public.obras_valores for insert to authenticated
  with check (empresa_id in (select privado.empresas_permitidas('obras_valores', 'criar')));
create policy obras_valores_atualizar on public.obras_valores for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras_valores', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('obras_valores', 'atualizar')));

-- Quem vê a obra vê o andamento dela.
create policy obras_historico_ler on public.obras_historico for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('obras', 'ler')));

commit;

-- A API relê a estrutura do banco sem esperar.
notify pgrst, 'reload schema';

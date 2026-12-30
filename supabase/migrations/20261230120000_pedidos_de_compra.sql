-- 10 — Compras: pedidos com itens, aprovação, histórico e vínculo com a nota importada.
-- Só acrescenta objetos e uma coluna vazia em notas_fiscais. A versão do site anterior a este arquivo continua funcionando depois dele.
-- Nada aqui movimenta estoque, gera título ou reconhece custo (RN-34).
begin;

-- ---------------------------------------------------------------- Tabelas

create table public.pedidos_compra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  numero text not null,
  fornecedor_id uuid not null,
  destinacao text not null check (destinacao in ('estoque', 'obra', 'uso_consumo', 'imobilizado', 'outra')),
  obra_id uuid,
  categoria text not null check (categoria in ('materiais', 'servicos_terceiros', 'logistica')),
  data_pedido date not null,
  previsao_entrega date,
  condicoes_pagamento text check (length(condicoes_pagamento) <= 300),
  observacoes text check (length(observacoes) <= 2000),
  valor_itens bigint not null default 0 check (valor_itens between 0 and 9007199254740991),
  valor_frete bigint not null default 0 check (valor_frete between 0 and 9007199254740991),
  valor_outras bigint not null default 0 check (valor_outras between 0 and 9007199254740991),
  valor_desconto bigint not null default 0 check (valor_desconto between 0 and 9007199254740991),
  valor_total bigint not null generated always as (valor_itens + valor_frete + valor_outras - valor_desconto) stored,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado', 'encerrado', 'cancelado')),
  -- Muda a cada gravação: quem aprova ou edita diz qual versão viu.
  versao integer not null default 1,
  busca text not null default '',
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, numero),
  -- Alvo da chave que obriga a nota vinculada a ser do mesmo fornecedor.
  unique (empresa_id, id, fornecedor_id),
  constraint pedidos_compra_obra_da_destinacao check ((destinacao = 'obra') = (obra_id is not null)),
  constraint pedidos_compra_previsao check (previsao_entrega >= data_pedido),
  constraint pedidos_compra_total check (valor_total between 0 and 9007199254740991),
  foreign key (empresa_id, fornecedor_id) references public.fornecedores (empresa_id, id) on delete restrict,
  foreign key (empresa_id, obra_id) references public.obras (empresa_id, id) on delete restrict
);
comment on table public.pedidos_compra is 'Pedido de compra. Aprovado e com obra, é custo comprometido (RN-02), e nunca realizado. Gravado só pelas funções.';
comment on column public.pedidos_compra.valor_total is 'Itens + frete + outras cobranças − desconto, em centavos (RN-10). Calculado pelo banco.';
comment on column public.pedidos_compra.categoria is 'Linha do custo da obra, com os códigos de categorias_custo.grupo.';
create index pedidos_compra_data_idx on public.pedidos_compra (empresa_id, data_pedido desc);
create index pedidos_compra_fornecedor_idx on public.pedidos_compra (empresa_id, fornecedor_id);
create index pedidos_compra_obra_idx on public.pedidos_compra (empresa_id, obra_id);

create table public.pedidos_compra_itens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  pedido_id uuid not null,
  numero integer not null check (numero between 1 and 200),
  -- Nulo: serviço ou material fora do catálogo.
  material_id uuid,
  descricao text not null check (btrim(descricao) <> '' and length(descricao) <= 300),
  unidade text not null check (btrim(unidade) <> '' and length(unidade) <= 20),
  -- Em milésimos. O limite, com o do unitário, mantém o total dentro do inteiro exato.
  quantidade bigint not null check (quantidade between 1 and 1000000000),
  valor_unitario bigint not null check (valor_unitario between 0 and 1000000000),
  valor_total bigint not null generated always as (round(quantidade::numeric * valor_unitario / 1000)::bigint) stored,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, pedido_id, numero),
  foreign key (empresa_id, pedido_id) references public.pedidos_compra (empresa_id, id) on delete cascade,
  foreign key (empresa_id, material_id) references public.materiais (empresa_id, id) on delete restrict
);
comment on table public.pedidos_compra_itens is 'O que foi pedido e por quanto. Não é entrada de estoque. Cada compra guarda o seu preço, sem sobrescrever a anterior (RN-25).';
comment on column public.pedidos_compra_itens.valor_total is 'Arredondado uma vez; meio centavo se afasta do zero, como em valorDaQuantidade (RN-10).';
create index pedidos_compra_itens_material_idx on public.pedidos_compra_itens (empresa_id, material_id);

/* Sem gatilho de auditoria: já é um registro que ninguém altera. */
create table public.pedidos_compra_historico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  pedido_id uuid not null,
  evento text not null check (evento in ('criacao', 'status', 'nota_vinculada', 'nota_desvinculada')),
  de text,
  para text,
  -- Motivo da mudança, ou número da nota.
  detalhe text check (length(detalhe) <= 500),
  -- Valor do pedido no momento: prova o que foi aprovado, mesmo se ele voltar a rascunho.
  valor_total bigint not null,
  -- Nome no momento do fato: nem todo perfil pode consultar a equipe.
  autor text not null default '',
  criado_em timestamptz not null default clock_timestamp(),
  criado_por uuid,
  unique (empresa_id, id),
  foreign key (empresa_id, pedido_id) references public.pedidos_compra (empresa_id, id) on delete cascade
);
create index pedidos_compra_historico_idx on public.pedidos_compra_historico (empresa_id, pedido_id, criado_em);

-- Uma nota atende a um pedido; um pedido pode ser atendido por várias notas, sempre do mesmo fornecedor.
alter table public.notas_fiscais
  add column pedido_id uuid,
  add constraint notas_fiscais_pedido_fkey foreign key (empresa_id, pedido_id, fornecedor_id)
    references public.pedidos_compra (empresa_id, id, fornecedor_id) on delete restrict;
comment on column public.notas_fiscais.pedido_id is 'Pedido que a nota atende. Serve à conferência; não gera custo (RN-35). Muda só por vincular_nota_ao_pedido.';
create index notas_fiscais_pedido_idx on public.notas_fiscais (empresa_id, pedido_id);

create table privado.contadores_pedido (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  ano integer not null,
  ultimo integer not null,
  primary key (empresa_id, ano)
);
alter table privado.contadores_pedido enable row level security;
revoke all on privado.contadores_pedido from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- Permissões

-- "pedidos_aprovacao" = assumir o compromisso em nome da empresa, ou desfazê-lo.
insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('pedidos_compra', 'ler', array['proprietario','administrador','financeiro','gestor_obras','almoxarife','contador']),
  ('pedidos_compra', 'criar', array['proprietario','administrador','financeiro','gestor_obras','almoxarife']),
  ('pedidos_compra', 'atualizar', array['proprietario','administrador','financeiro','gestor_obras','almoxarife']),
  ('pedidos_aprovacao', 'atualizar', array['proprietario','administrador'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Gravação

create function privado.exigir_permissao(p_empresa uuid, p_recurso text, p_acao text) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from privado.empresas_permitidas(p_recurso, p_acao) e (id) where e.id = p_empresa) then
    raise exception 'Sem permissão nesta empresa.' using errcode = '42501';
  end if;
end
$$;

create function privado.anotar_pedido(p_pedido uuid, p_evento text, p_de text, p_para text, p_detalhe text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.pedidos_compra_historico (empresa_id, pedido_id, evento, de, para, detalhe, valor_total, autor, criado_por)
  select empresa_id, id, p_evento, p_de, p_para, p_detalhe, valor_total,
    coalesce((select nome from public.usuarios where id = auth.uid()), ''), auth.uid()
  from public.pedidos_compra where id = p_pedido
$$;

/* Bloqueia o pedido até o fim da transação e confere se ele ainda é o que a pessoa viu. */
create function privado.abrir_pedido(p_empresa uuid, p_pedido uuid, p_versao integer) returns public.pedidos_compra
language plpgsql security definer set search_path = ''
as $$
declare
  v_pedido public.pedidos_compra;
begin
  select * into v_pedido from public.pedidos_compra where empresa_id = p_empresa and id = p_pedido for update;
  if v_pedido.id is null then
    raise exception 'Pedido inexistente.' using errcode = '42501';
  end if;
  if v_pedido.versao is distinct from p_versao then
    raise exception 'O pedido mudou depois de aberto.' using hint = 'pedido_alterado';
  end if;
  return v_pedido;
end
$$;

/* As funções são SECURITY DEFINER porque ninguém grava direto nas tabelas: assim não existe pedido aprovado com item
   trocado, total digitado ou histórico inventado. Por isso a primeira coisa que fazem é conferir vínculo e perfil. */
create function privado.salvar_pedido(p_empresa uuid, p_pedido uuid, p_versao integer, p_ficha jsonb, p_itens jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_atual public.pedidos_compra;
  v_pedido uuid := p_pedido;
  v_ano integer := extract(year from now() at time zone 'America/Sao_Paulo');
  v_numero integer;
begin
  perform privado.exigir_permissao(p_empresa, 'pedidos_compra', case when p_pedido is null then 'criar' else 'atualizar' end);
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 200 then
    raise exception 'O pedido precisa de 1 a 200 itens.' using hint = 'dados_invalidos';
  end if;

  if p_pedido is null then
    -- O contador fica bloqueado até o fim: pedidos simultâneos recebem números diferentes, e uma falha não gasta número.
    insert into privado.contadores_pedido as c (empresa_id, ano, ultimo) values (p_empresa, v_ano, 1)
      on conflict (empresa_id, ano) do update set ultimo = c.ultimo + 1
      returning ultimo into v_numero;
    insert into public.pedidos_compra (empresa_id, numero, fornecedor_id, destinacao, obra_id, categoria, data_pedido)
    select p_empresa, 'PC-' || v_ano || '-' || lpad(v_numero::text, greatest(3, length(v_numero::text)), '0'),
      f.fornecedor_id, f.destinacao, f.obra_id, f.categoria, f.data_pedido
    from jsonb_populate_record(null::public.pedidos_compra, p_ficha) f
    returning id into v_pedido;
  else
    v_atual := privado.abrir_pedido(p_empresa, p_pedido, p_versao);
    if v_atual.status <> 'rascunho' then
      raise exception 'Só o rascunho pode ser editado.' using hint = 'mudanca_invalida';
    end if;
    delete from public.pedidos_compra_itens where empresa_id = p_empresa and pedido_id = p_pedido;
  end if;

  -- Fornecedor inativo não entra em pedido novo (RN-22); o que já estava no rascunho continua.
  if exists (select 1 from public.fornecedores f where f.empresa_id = p_empresa and f.id = (p_ficha ->> 'fornecedor_id')::uuid
    and not f.ativo and f.id is distinct from v_atual.fornecedor_id) then
    raise exception 'O fornecedor está inativo.' using hint = 'fornecedor_inativo';
  end if;

  insert into public.pedidos_compra_itens (empresa_id, pedido_id, numero, material_id, descricao, unidade, quantidade, valor_unitario)
  select p_empresa, v_pedido, i.ordem, (i.item ->> 'material_id')::uuid, btrim(i.item ->> 'descricao'), btrim(i.item ->> 'unidade'),
    (i.item ->> 'quantidade')::bigint, (i.item ->> 'valor_unitario')::bigint
  from jsonb_array_elements(p_itens) with ordinality as i (item, ordem);

  update public.pedidos_compra p set
    fornecedor_id = f.fornecedor_id, destinacao = f.destinacao, obra_id = f.obra_id, categoria = f.categoria, data_pedido = f.data_pedido,
    previsao_entrega = f.previsao_entrega, condicoes_pagamento = f.condicoes_pagamento, observacoes = f.observacoes,
    valor_frete = coalesce(f.valor_frete, 0), valor_outras = coalesce(f.valor_outras, 0), valor_desconto = coalesce(f.valor_desconto, 0),
    valor_itens = (select sum(i.valor_total) from public.pedidos_compra_itens i where i.empresa_id = p_empresa and i.pedido_id = v_pedido),
    busca = privado.normalizar(p.numero || ' ' || coalesce((select nome || ' ' || coalesce(nome_fantasia, '') from public.fornecedores where empresa_id = p_empresa and id = f.fornecedor_id), '')
      || ' ' || (select string_agg(i.descricao, ' ') from public.pedidos_compra_itens i where i.empresa_id = p_empresa and i.pedido_id = v_pedido)),
    versao = case when p_pedido is null then 1 else p.versao + 1 end
  from jsonb_populate_record(null::public.pedidos_compra, p_ficha) f
  where p.empresa_id = p_empresa and p.id = v_pedido;

  if p_pedido is null then perform privado.anotar_pedido(v_pedido, 'criacao', null, 'rascunho', null); end if;
  return v_pedido;
end
$$;

/* RN-33. Aprovar, devolver, reabrir e cancelar o que já foi aprovado são da direção; encerrar e cancelar rascunho, de quem cuida das compras. */
create function privado.mudar_pedido(p_empresa uuid, p_pedido uuid, p_versao integer, p_status text, p_motivo text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_pedido public.pedidos_compra;
  v_mudanca text;
  v_motivo text := nullif(btrim(p_motivo), '');
begin
  perform privado.exigir_permissao(p_empresa, 'pedidos_compra', 'atualizar');
  v_pedido := privado.abrir_pedido(p_empresa, p_pedido, p_versao);
  v_mudanca := v_pedido.status || '>' || coalesce(p_status, '');
  if v_mudanca not in ('rascunho>aprovado', 'rascunho>cancelado', 'aprovado>rascunho', 'aprovado>encerrado', 'aprovado>cancelado', 'encerrado>aprovado') then
    raise exception 'O pedido não pode passar por esta mudança.' using hint = 'mudanca_invalida';
  end if;
  if v_mudanca not in ('rascunho>cancelado', 'aprovado>encerrado') then
    perform privado.exigir_permissao(p_empresa, 'pedidos_aprovacao', 'atualizar');
  end if;
  if v_mudanca in ('rascunho>cancelado', 'aprovado>cancelado', 'aprovado>rascunho') and v_motivo is null then
    raise exception 'Informe o motivo.' using hint = 'dados_invalidos';
  end if;
  if v_mudanca in ('aprovado>cancelado', 'aprovado>rascunho')
    and exists (select 1 from public.notas_fiscais where empresa_id = p_empresa and pedido_id = p_pedido) then
    raise exception 'O pedido tem notas vinculadas.' using hint = 'pedido_com_notas';
  end if;
  if p_status = 'aprovado' then
    if v_pedido.valor_total = 0 then
      raise exception 'O pedido não tem valor.' using hint = 'pedido_sem_valor';
    end if;
    if exists (select 1 from public.fornecedores where empresa_id = p_empresa and id = v_pedido.fornecedor_id and not ativo) then
      raise exception 'O fornecedor está inativo.' using hint = 'fornecedor_inativo';
    end if;
    if exists (select 1 from public.obras where empresa_id = p_empresa and id = v_pedido.obra_id and (situacao = 'cancelada' or arquivada)) then
      raise exception 'A obra está cancelada ou arquivada.' using hint = 'obra_encerrada';
    end if;
  end if;
  update public.pedidos_compra set status = p_status, versao = versao + 1 where empresa_id = p_empresa and id = p_pedido;
  perform privado.anotar_pedido(p_pedido, 'status', v_pedido.status, p_status, v_motivo);
end
$$;

/* RN-35. p_pedido nulo desfaz o vínculo. Quem cuida das notas decide, porque só ele pode vê-las. */
create function privado.vincular_nota_ao_pedido(p_empresa uuid, p_nota uuid, p_pedido uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_nota public.notas_fiscais;
  v_pedido public.pedidos_compra;
begin
  perform privado.exigir_permissao(p_empresa, 'notas_fiscais', 'atualizar');
  -- O pedido primeiro, na mesma ordem de mudar_pedido: ele não pode ser cancelado enquanto recebe a nota.
  if p_pedido is not null then
    select * into v_pedido from public.pedidos_compra where empresa_id = p_empresa and id = p_pedido for update;
  end if;
  select * into v_nota from public.notas_fiscais where empresa_id = p_empresa and id = p_nota for update;
  if v_nota.id is null or (p_pedido is not null and v_pedido.id is null) then
    raise exception 'Nota ou pedido inexistente.' using errcode = '42501';
  end if;
  if v_nota.pedido_id is not distinct from p_pedido then return; end if;
  if p_pedido is not null then
    if v_nota.pedido_id is not null then
      raise exception 'A nota já atende a outro pedido.' using hint = 'nota_ja_vinculada';
    end if;
    if v_pedido.status not in ('aprovado', 'encerrado') then
      raise exception 'O pedido não foi aprovado.' using hint = 'mudanca_invalida';
    end if;
    -- Devolução, ajuste e entrada do emitente não são entrega de uma compra e somariam ao contrário.
    if v_nota.fornecedor_id <> v_pedido.fornecedor_id or v_nota.tipo_operacao <> 'saida' or v_nota.finalidade not in (1, 2) then
      raise exception 'A nota não corresponde ao pedido.' using hint = 'nota_incompativel';
    end if;
  end if;
  update public.notas_fiscais set pedido_id = p_pedido where empresa_id = p_empresa and id = p_nota;
  if v_nota.pedido_id is not null then
    perform privado.anotar_pedido(v_nota.pedido_id, 'nota_desvinculada', null, null, v_nota.numero);
  end if;
  if p_pedido is not null then
    perform privado.anotar_pedido(p_pedido, 'nota_vinculada', null, null, v_nota.numero);
  end if;
end
$$;

create function public.salvar_pedido(p_empresa uuid, p_pedido uuid, p_versao integer, p_ficha jsonb, p_itens jsonb) returns uuid
language sql security invoker set search_path = ''
as $$ select privado.salvar_pedido(p_empresa, p_pedido, p_versao, p_ficha, p_itens) $$;
create function public.mudar_pedido(p_empresa uuid, p_pedido uuid, p_versao integer, p_status text, p_motivo text default null) returns void
language sql security invoker set search_path = ''
as $$ select privado.mudar_pedido(p_empresa, p_pedido, p_versao, p_status, p_motivo) $$;
create function public.vincular_nota_ao_pedido(p_empresa uuid, p_nota uuid, p_pedido uuid) returns void
language sql security invoker set search_path = ''
as $$ select privado.vincular_nota_ao_pedido(p_empresa, p_nota, p_pedido) $$;

revoke all on function
  privado.exigir_permissao(uuid, text, text),
  privado.anotar_pedido(uuid, text, text, text, text),
  privado.abrir_pedido(uuid, uuid, integer),
  privado.salvar_pedido(uuid, uuid, integer, jsonb, jsonb),
  privado.mudar_pedido(uuid, uuid, integer, text, text),
  privado.vincular_nota_ao_pedido(uuid, uuid, uuid),
  public.salvar_pedido(uuid, uuid, integer, jsonb, jsonb),
  public.mudar_pedido(uuid, uuid, integer, text, text),
  public.vincular_nota_ao_pedido(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  privado.salvar_pedido(uuid, uuid, integer, jsonb, jsonb),
  privado.mudar_pedido(uuid, uuid, integer, text, text),
  privado.vincular_nota_ao_pedido(uuid, uuid, uuid),
  public.salvar_pedido(uuid, uuid, integer, jsonb, jsonb),
  public.mudar_pedido(uuid, uuid, integer, text, text),
  public.vincular_nota_ao_pedido(uuid, uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------- Gatilhos

create trigger antes_de_atualizar before update on public.pedidos_compra
  for each row execute function privado.antes_de_atualizar('numero');
create trigger registrar_auditoria after insert or update or delete on public.pedidos_compra
  for each row execute function privado.registrar_auditoria();
-- Item não é alterado: ao editar o rascunho, a lista é regravada, e a auditoria guarda a anterior.
create trigger antes_de_atualizar before update on public.pedidos_compra_itens
  for each row execute function privado.impedir_alteracao();
create trigger registrar_auditoria after insert or update or delete on public.pedidos_compra_itens
  for each row execute function privado.registrar_auditoria();
create trigger antes_de_atualizar before update on public.pedidos_compra_historico
  for each row execute function privado.impedir_alteracao();

-- ---------------------------------------------------------------- Acesso

alter table public.pedidos_compra enable row level security;
alter table public.pedidos_compra_itens enable row level security;
alter table public.pedidos_compra_historico enable row level security;

revoke all on public.pedidos_compra, public.pedidos_compra_itens, public.pedidos_compra_historico from public, anon, authenticated, service_role;
grant select on public.pedidos_compra, public.pedidos_compra_itens, public.pedidos_compra_historico to authenticated, service_role;

create policy pedidos_compra_ler on public.pedidos_compra for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('pedidos_compra', 'ler')));
create policy pedidos_compra_itens_ler on public.pedidos_compra_itens for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('pedidos_compra', 'ler')));
create policy pedidos_compra_historico_ler on public.pedidos_compra_historico for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('pedidos_compra', 'ler')));

commit;

-- A API relê a estrutura do banco sem esperar.
notify pgrst, 'reload schema';

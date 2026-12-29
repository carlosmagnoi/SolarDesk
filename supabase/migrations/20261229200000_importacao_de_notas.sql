-- 9 — Importação de NF-e por XML: notas, itens, tributos, arquivo original e histórico de importações.
-- Só cria objetos novos. A versão do site anterior a este arquivo continua funcionando depois dele.
-- Nada aqui movimenta estoque, gera título ou reconhece custo (RN-30).
begin;

-- ---------------------------------------------------------------- Tabelas

create table public.notas_fiscais (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  chave text not null check (chave ~ '^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$'),
  numero text not null check (numero ~ '^[0-9]{1,9}$'),
  serie text not null check (serie ~ '^[0-9]{1,3}$'),
  emissao date not null,
  emitida_em timestamptz not null,
  natureza_operacao text not null check (length(natureza_operacao) <= 120),
  tipo_operacao text not null check (tipo_operacao in ('entrada', 'saida')),
  finalidade smallint not null check (finalidade between 1 and 9),
  ambiente text not null check (ambiente in ('producao', 'homologacao')),
  protocolo text check (protocolo ~ '^[0-9]{1,20}$'),
  autorizada_em timestamptz,
  emitente jsonb not null check (jsonb_typeof(emitente) = 'object' and emitente ? 'nome' and emitente ? 'documento'),
  destinatario jsonb check (jsonb_typeof(destinatario) = 'object'),
  valor_produtos bigint not null check (valor_produtos between 0 and 9007199254740991),
  valor_desconto bigint check (valor_desconto between 0 and 9007199254740991),
  valor_frete bigint check (valor_frete between 0 and 9007199254740991),
  valor_seguro bigint check (valor_seguro between 0 and 9007199254740991),
  valor_outras bigint check (valor_outras between 0 and 9007199254740991),
  valor_total bigint not null check (valor_total between 0 and 9007199254740991),
  valor_total_reforma bigint check (valor_total_reforma between 0 and 9007199254740991),
  avisos text[] not null default '{}',
  fornecedor_id uuid not null,
  destinacao text not null check (destinacao in ('estoque', 'obra', 'uso_consumo', 'imobilizado', 'outra')),
  obra_id uuid,
  emitente_nome text generated always as (emitente ->> 'nome') stored,
  busca text generated always as (privado.normalizar(
    numero || ' ' || chave || ' ' || natureza_operacao || ' ' || coalesce(emitente ->> 'nome', '') || ' ' ||
    coalesce(emitente ->> 'nome_fantasia', '') || ' ' || coalesce(emitente ->> 'documento', ''))) stored,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  -- RN-13: a mesma nota não entra duas vezes, nem em pedidos simultâneos.
  unique (empresa_id, chave),
  constraint notas_fiscais_obra_escolhida check (destinacao <> 'obra' or obra_id is not null),
  foreign key (empresa_id, fornecedor_id) references public.fornecedores (empresa_id, id) on delete restrict,
  foreign key (empresa_id, obra_id) references public.obras (empresa_id, id) on delete restrict
);
comment on table public.notas_fiscais is 'NF-e de aquisição importada. É o documento, e não um custo, título ou entrada de estoque (RN-30). Gravada só por importar_nota.';
comment on column public.notas_fiscais.protocolo is 'Como está no arquivo. Não prova a situação atual da nota na SEFAZ (RN-32).';
comment on column public.notas_fiscais.tipo_operacao is 'Do ponto de vista do emitente: a compra da empresa é a saída dele.';
comment on column public.notas_fiscais.destinacao is 'Para que a compra foi feita. Intenção informada na conferência, sem efeito em custo ou estoque.';
comment on column public.notas_fiscais.valor_total is 'vNF, em centavos (RN-10). Nulo, nos demais valores, é ausente no XML; zero é zero informado (RN-31).';
comment on column public.notas_fiscais.valor_total_reforma is 'vNFTot: total com IBS, CBS e IS, quando o arquivo o traz.';
create index notas_fiscais_emissao_idx on public.notas_fiscais (empresa_id, emissao desc);
create index notas_fiscais_fornecedor_idx on public.notas_fiscais (empresa_id, fornecedor_id);
create index notas_fiscais_obra_idx on public.notas_fiscais (empresa_id, obra_id);

/* O rateio futuro por obra (RN-04) apontará para (empresa_id, nota_id, numero) ou para (empresa_id, id). */
create table public.notas_fiscais_itens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nota_id uuid not null,
  numero integer not null check (numero between 1 and 990),
  codigo text not null check (length(codigo) <= 120),
  descricao text not null check (length(descricao) <= 300),
  ncm text check (ncm ~ '^([0-9]{2}|[0-9]{8})$'),
  cfop text not null check (cfop ~ '^[0-9]{4}$'),
  cest text check (cest ~ '^[0-9]{7}$'),
  unidade text not null check (length(unidade) <= 20),
  quantidade numeric(15, 4) not null check (quantidade >= 0),
  valor_unitario numeric(21, 10) not null check (valor_unitario >= 0),
  valor_total bigint not null check (valor_total between 0 and 9007199254740991),
  valor_desconto bigint check (valor_desconto between 0 and 9007199254740991),
  valor_frete bigint check (valor_frete between 0 and 9007199254740991),
  valor_seguro bigint check (valor_seguro between 0 and 9007199254740991),
  valor_outras bigint check (valor_outras between 0 and 9007199254740991),
  compoe_total boolean not null,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, nota_id, numero),
  foreign key (empresa_id, nota_id) references public.notas_fiscais (empresa_id, id) on delete cascade
);
comment on table public.notas_fiscais_itens is 'Itens como estão no XML. Não são materiais do catálogo nem entradas de estoque.';
comment on column public.notas_fiscais_itens.quantidade is 'Quatro casas, como no leiaute. O unitário tem dez. Converter para milésimos ou centavos perderia precisão (RN-31).';

create table public.notas_fiscais_tributos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nota_id uuid not null,
  -- Nulo = total da nota.
  item integer,
  tributo text not null check (tributo in (
    'icms', 'icms_st', 'icms_st_retido', 'icms_desonerado', 'icms_credito_simples', 'icms_uf_destino',
    'fcp', 'fcp_st', 'fcp_st_retido', 'fcp_uf_destino', 'ipi', 'ii', 'pis', 'pis_st', 'cofins', 'cofins_st',
    'is', 'ibs_uf', 'ibs_municipio', 'ibs', 'cbs')),
  cst text check (length(cst) <= 4),
  base_calculo bigint check (base_calculo between 0 and 9007199254740991),
  aliquota numeric(9, 4) check (aliquota >= 0),
  valor bigint check (valor between 0 and 9007199254740991),
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique nulls not distinct (empresa_id, nota_id, item, tributo),
  foreign key (empresa_id, nota_id) references public.notas_fiscais (empresa_id, id) on delete cascade,
  foreign key (empresa_id, nota_id, item) references public.notas_fiscais_itens (empresa_id, nota_id, numero) on delete cascade
);
comment on table public.notas_fiscais_tributos is
  'Tributos informados no documento. Não dizem o que a empresa deve, pagou ou pode recuperar (RN-06). Nulo é ausente no XML; zero é zero informado.';

/* O XML fica no banco, e não no Storage, para nota e arquivo serem gravados na mesma transação. */
create table public.notas_fiscais_arquivos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  nota_id uuid not null,
  nome text not null check (length(nome) <= 200),
  conteudo bytea not null check (octet_length(conteudo) between 1 and 1048576),
  sha256 text not null generated always as (encode(sha256(conteudo), 'hex')) stored,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (empresa_id, id),
  unique (empresa_id, nota_id),
  foreign key (empresa_id, nota_id) references public.notas_fiscais (empresa_id, id) on delete cascade
);
comment on table public.notas_fiscais_arquivos is 'XML original, byte a byte, com o resumo SHA-256 calculado pelo banco.';

create table public.importacoes_fiscais (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  resultado text not null check (resultado in ('importada', 'repetida', 'recusada')),
  motivo text check (motivo ~ '^[a-z_]{1,60}$'),
  arquivo text not null check (length(arquivo) <= 200),
  nota_id uuid,
  -- Nome no momento do fato: nem todo perfil pode consultar a equipe.
  autor text not null default '',
  criado_em timestamptz not null default clock_timestamp(),
  criado_por uuid,
  unique (empresa_id, id),
  check ((resultado = 'recusada') = (motivo is not null)),
  check ((resultado = 'recusada') = (nota_id is null)),
  foreign key (empresa_id, nota_id) references public.notas_fiscais (empresa_id, id) on delete cascade
);
comment on table public.importacoes_fiscais is 'Cada tentativa de importação e o resultado. Não guarda o conteúdo do arquivo recusado.';
create index importacoes_fiscais_idx on public.importacoes_fiscais (empresa_id, criado_em desc);
create index importacoes_fiscais_nota_idx on public.importacoes_fiscais (empresa_id, nota_id);

-- ---------------------------------------------------------------- Permissões

insert into privado.permissoes (perfil, recurso, acao)
select perfil, recurso, acao
from (values
  ('notas_fiscais', 'ler', array['proprietario','administrador','financeiro','contador']),
  ('notas_fiscais', 'criar', array['proprietario','administrador','financeiro']),
  ('notas_fiscais', 'atualizar', array['proprietario','administrador','financeiro'])
) as matriz (recurso, acao, perfis), unnest(perfis) as perfil;

-- ---------------------------------------------------------------- Gravação

create function privado.anotar_importacao(p_empresa uuid, p_resultado text, p_motivo text, p_arquivo text, p_nota uuid) returns void
language sql security definer set search_path = ''
as $$
  insert into public.importacoes_fiscais (empresa_id, resultado, motivo, arquivo, nota_id, autor, criado_por)
  values (p_empresa, p_resultado, p_motivo, left(p_arquivo, 200), p_nota,
    coalesce((select nome from public.usuarios where id = auth.uid()), ''), auth.uid())
$$;

/* SECURITY DEFINER porque ninguém tem permissão de incluir nessas tabelas: assim não existe nota sem arquivo, item
   sem nota ou histórico inventado. Por isso a primeira coisa que faz é conferir o vínculo e o perfil de quem chama.
   O código do motivo vai em HINT, para a interface não depender do texto. */
create function privado.importar_nota(
  p_empresa uuid, p_nota jsonb, p_itens jsonb, p_tributos jsonb, p_xml text, p_arquivo text,
  p_destinacao text, p_obra uuid, p_segmento text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_chave text := p_nota ->> 'chave';
  v_emitente jsonb := p_nota -> 'emitente';
  v_xml bytea := decode(p_xml, 'base64');
  v_nota uuid;
  v_fornecedor uuid;
begin
  if not exists (select 1 from privado.empresas_permitidas('notas_fiscais', 'criar') e (id) where e.id = p_empresa) then
    raise exception 'Sem permissão para importar notas nesta empresa.' using errcode = '42501';
  end if;
  -- Enfileira pedidos simultâneos da mesma nota: o segundo encontra a nota pronta e não cria fornecedor. A garantia final é a chave única.
  perform pg_advisory_xact_lock(hashtextextended(p_empresa || ':' || coalesce(v_chave, ''), 0));
  select id into v_nota from public.notas_fiscais where empresa_id = p_empresa and chave = v_chave;
  if v_nota is not null then
    perform privado.anotar_importacao(p_empresa, 'repetida', null, p_arquivo, v_nota);
    return jsonb_build_object('nota_id', v_nota, 'resultado', 'repetida');
  end if;

  if v_chave is null or position(convert_to('NFe' || v_chave, 'UTF8') in v_xml) = 0 or jsonb_array_length(p_itens) = 0 then
    raise exception 'O arquivo não corresponde à nota.' using hint = 'dados_invalidos';
  end if;

  -- O fornecedor é sempre o emitente, reconhecido pelo documento (RN-25).
  select id into v_fornecedor from public.fornecedores where empresa_id = p_empresa and documento = v_emitente ->> 'documento';
  if v_fornecedor is null then
    if p_segmento is null then
      raise exception 'O fornecedor não está cadastrado.' using hint = 'fornecedor_ausente';
    end if;
    if not exists (select 1 from privado.empresas_permitidas('fornecedores', 'criar') e (id) where e.id = p_empresa) then
      raise exception 'Sem permissão para cadastrar fornecedores.' using errcode = '42501';
    end if;
    insert into public.fornecedores (empresa_id, nome, nome_fantasia, documento, inscricao_estadual, segmento, cep, endereco, cidade, uf)
    values (p_empresa, v_emitente ->> 'nome', v_emitente ->> 'nome_fantasia', v_emitente ->> 'documento', v_emitente ->> 'inscricao_estadual',
      p_segmento, v_emitente ->> 'cep', v_emitente ->> 'endereco', v_emitente ->> 'municipio', v_emitente ->> 'uf')
    -- Duas notas diferentes do mesmo fornecedor novo, ao mesmo tempo.
    on conflict (empresa_id, documento) do nothing
    returning id into v_fornecedor;
    if v_fornecedor is null then
      select id into v_fornecedor from public.fornecedores where empresa_id = p_empresa and documento = v_emitente ->> 'documento';
    end if;
  end if;

  insert into public.notas_fiscais (
    empresa_id, chave, numero, serie, emissao, emitida_em, natureza_operacao, tipo_operacao, finalidade, ambiente, protocolo, autorizada_em,
    emitente, destinatario, valor_produtos, valor_desconto, valor_frete, valor_seguro, valor_outras, valor_total, valor_total_reforma,
    avisos, fornecedor_id, destinacao, obra_id)
  select p_empresa, n.chave, n.numero, n.serie, n.emissao, n.emitida_em, n.natureza_operacao, n.tipo_operacao, n.finalidade, n.ambiente, n.protocolo, n.autorizada_em,
    n.emitente, nullif(n.destinatario, 'null'::jsonb), n.valor_produtos, n.valor_desconto, n.valor_frete, n.valor_seguro, n.valor_outras, n.valor_total, n.valor_total_reforma,
    coalesce(n.avisos, '{}'), v_fornecedor, p_destinacao, p_obra
  from jsonb_populate_record(null::public.notas_fiscais, p_nota) n
  returning id into v_nota;

  insert into public.notas_fiscais_itens (
    empresa_id, nota_id, numero, codigo, descricao, ncm, cfop, cest, unidade, quantidade, valor_unitario, valor_total,
    valor_desconto, valor_frete, valor_seguro, valor_outras, compoe_total)
  select p_empresa, v_nota, i.numero, i.codigo, i.descricao, i.ncm, i.cfop, i.cest, i.unidade, i.quantidade, i.valor_unitario, i.valor_total,
    i.valor_desconto, i.valor_frete, i.valor_seguro, i.valor_outras, i.compoe_total
  from jsonb_populate_recordset(null::public.notas_fiscais_itens, p_itens) i;

  insert into public.notas_fiscais_tributos (empresa_id, nota_id, item, tributo, cst, base_calculo, aliquota, valor)
  select p_empresa, v_nota, t.item, t.tributo, t.cst, t.base_calculo, t.aliquota, t.valor
  from jsonb_populate_recordset(null::public.notas_fiscais_tributos, p_tributos) t;

  insert into public.notas_fiscais_arquivos (empresa_id, nota_id, nome, conteudo) values (p_empresa, v_nota, left(p_arquivo, 200), v_xml);
  perform privado.anotar_importacao(p_empresa, 'importada', null, p_arquivo, v_nota);
  return jsonb_build_object('nota_id', v_nota, 'resultado', 'importada');
end
$$;

/* Tentativa que terminou antes da gravação: arquivo recusado, ou nota que já existia. */
create function privado.registrar_tentativa_de_importacao(p_empresa uuid, p_arquivo text, p_motivo text, p_nota uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from privado.empresas_permitidas('notas_fiscais', 'criar') e (id) where e.id = p_empresa) then
    raise exception 'Sem permissão para importar notas nesta empresa.' using errcode = '42501';
  end if;
  perform privado.anotar_importacao(p_empresa, case when p_nota is null then 'recusada' else 'repetida' end,
    case when p_nota is null then p_motivo end, p_arquivo, p_nota);
end
$$;

create function public.importar_nota(
  p_empresa uuid, p_nota jsonb, p_itens jsonb, p_tributos jsonb, p_xml text, p_arquivo text,
  p_destinacao text, p_obra uuid default null, p_segmento text default null
) returns jsonb
language sql security invoker set search_path = ''
as $$ select privado.importar_nota(p_empresa, p_nota, p_itens, p_tributos, p_xml, p_arquivo, p_destinacao, p_obra, p_segmento) $$;

create function public.registrar_tentativa_de_importacao(p_empresa uuid, p_arquivo text, p_motivo text default null, p_nota uuid default null) returns void
language sql security invoker set search_path = ''
as $$ select privado.registrar_tentativa_de_importacao(p_empresa, p_arquivo, p_motivo, p_nota) $$;

revoke all on function
  privado.anotar_importacao(uuid, text, text, text, uuid),
  privado.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text),
  privado.registrar_tentativa_de_importacao(uuid, text, text, uuid),
  public.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text),
  public.registrar_tentativa_de_importacao(uuid, text, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  privado.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text),
  privado.registrar_tentativa_de_importacao(uuid, text, text, uuid),
  public.importar_nota(uuid, jsonb, jsonb, jsonb, text, text, text, uuid, text),
  public.registrar_tentativa_de_importacao(uuid, text, text, uuid)
  to authenticated;

-- ---------------------------------------------------------------- Gatilhos

create trigger antes_de_atualizar before update on public.notas_fiscais
  for each row execute function privado.antes_de_atualizar('chave', 'fornecedor_id', 'emitente', 'valor_total');
create trigger registrar_auditoria after insert or update or delete on public.notas_fiscais
  for each row execute function privado.registrar_auditoria();
-- O que veio do documento não muda, nem pela Service Role. Sem gatilho de auditoria: repetiria o XML inteiro.
create trigger antes_de_atualizar before update on public.notas_fiscais_itens
  for each row execute function privado.impedir_alteracao();
create trigger antes_de_atualizar before update on public.notas_fiscais_tributos
  for each row execute function privado.impedir_alteracao();
create trigger antes_de_atualizar before update on public.notas_fiscais_arquivos
  for each row execute function privado.impedir_alteracao();
create trigger antes_de_atualizar before update on public.importacoes_fiscais
  for each row execute function privado.impedir_alteracao();

-- ---------------------------------------------------------------- Acesso

alter table public.notas_fiscais enable row level security;
alter table public.notas_fiscais_itens enable row level security;
alter table public.notas_fiscais_tributos enable row level security;
alter table public.notas_fiscais_arquivos enable row level security;
alter table public.importacoes_fiscais enable row level security;

revoke all on public.notas_fiscais, public.notas_fiscais_itens, public.notas_fiscais_tributos, public.notas_fiscais_arquivos, public.importacoes_fiscais
  from public, anon, authenticated, service_role;
grant select on public.notas_fiscais, public.notas_fiscais_itens, public.notas_fiscais_tributos, public.notas_fiscais_arquivos, public.importacoes_fiscais
  to authenticated, service_role;
-- Só a escolha da empresa pode ser corrigida depois; o documento, não.
grant update (destinacao, obra_id) on public.notas_fiscais to authenticated;

create policy notas_fiscais_ler on public.notas_fiscais for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'ler')));
create policy notas_fiscais_atualizar on public.notas_fiscais for update to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'atualizar')))
  with check (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'atualizar')));
create policy notas_fiscais_itens_ler on public.notas_fiscais_itens for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'ler')));
create policy notas_fiscais_tributos_ler on public.notas_fiscais_tributos for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'ler')));
create policy notas_fiscais_arquivos_ler on public.notas_fiscais_arquivos for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'ler')));
create policy importacoes_fiscais_ler on public.importacoes_fiscais for select to authenticated
  using (empresa_id in (select privado.empresas_permitidas('notas_fiscais', 'ler')));

commit;

-- A API relê a estrutura do banco sem esperar.
notify pgrst, 'reload schema';

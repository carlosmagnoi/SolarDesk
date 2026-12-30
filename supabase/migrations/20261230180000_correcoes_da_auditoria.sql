-- 11 — Correções da auditoria das fases 01 a 08: nota conferida com o XML, vínculo só com nota de valor fiscal e envio que não se repete.
-- Acrescenta uma tabela interna e refaz quatro funções com os mesmos parâmetros. Não altera nem apaga registro.
-- A versão do site e da API anterior a este arquivo continua funcionando depois dele.
begin;

-- ---------------------------------------------------------------- Nota igual ao arquivo (RN-31)

/* Texto sem nenhum espaço, para comparar o que a API leu com o que está no XML: ela junta espaços repetidos. */
create function privado.sem_espacos(p_texto text) returns text
language sql immutable set search_path = ''
as $$ select nullif(regexp_replace(p_texto, '[\s\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+', '', 'g'), '') $$;

/* Valor do leiaute ("1102.00") em centavos. Ausente continua nulo. */
create function privado.centavos_do_xml(p_texto text) returns bigint
language sql immutable set search_path = ''
as $$ select (privado.sem_espacos(p_texto)::numeric * 100)::bigint $$;

/* Bytes do arquivo como XML. DTD e entidade são recusadas antes da leitura, como na API. */
create function privado.abrir_xml(p_arquivo bytea) returns xml
language plpgsql immutable set search_path = ''
as $$
declare
  -- A declaração é ASCII em todas as codificações aceitas.
  v_codificacao text := upper(coalesce(substring(encode(substring(p_arquivo from 1 for 200), 'escape') from 'encoding\s*=\s*["'']([A-Za-z0-9._-]+)["'']'), 'UTF-8'));
  v_texto text;
begin
  if octet_length(p_arquivo) > 1048576 then raise exception 'Arquivo grande demais.'; end if;
  v_texto := convert_from(p_arquivo, case v_codificacao
    when 'UTF-8' then 'UTF8' when 'US-ASCII' then 'UTF8' when 'ASCII' then 'UTF8' when 'ISO-8859-1' then 'LATIN1' when 'WINDOWS-1252' then 'WIN1252' end);
  if v_texto is null or v_texto ~* '<!(DOCTYPE|ENTITY)' then raise exception 'Arquivo não aceito.'; end if;
  -- O texto já está convertido: a declaração antiga não vale mais.
  return xmlparse(document regexp_replace(ltrim(v_texto, U&'\FEFF'), '^\s*<\?xml[^>]*\?>', ''));
end
$$;

/* Lê de novo o XML e compara com o que foi enviado: identificação, participantes, totais, itens e o valor de cada tributo.
   Não confere base, alíquota e CST dos tributos, nem os avisos. Arquivo que não pode ser lido não confere. Não prova
   que a nota é autêntica (RN-32): só que o registro é igual ao arquivo guardado. */
create function privado.nota_confere_com_xml(p_nota jsonb, p_itens jsonb, p_tributos jsonb, p_arquivo bytea) returns boolean
language plpgsql stable set search_path = ''
as $$
declare
  v_xml xml;
  v_lida record;
  v_nota public.notas_fiscais;
begin
  v_xml := privado.abrir_xml(p_arquivo);
  v_nota := jsonb_populate_record(null::public.notas_fiscais, p_nota);

  select * into strict v_lida from xmltable(xmlnamespaces ('http://www.portalfiscal.inf.br/nfe' as n),
    '/n:nfeProc/n:NFe/n:infNFe | /n:NFe/n:infNFe' passing v_xml columns
      id text path '@Id', numero text path 'n:ide/n:nNF', serie text path 'n:ide/n:serie', emitida_em text path 'n:ide/n:dhEmi',
      natureza text path 'n:ide/n:natOp', tipo text path 'n:ide/n:tpNF', finalidade text path 'n:ide/n:finNFe', ambiente text path 'n:ide/n:tpAmb',
      protocolo text path '../../n:protNFe/n:infProt/n:nProt',
      documento text path 'n:emit/n:CNPJ | n:emit/n:CPF', nome text path 'n:emit/n:xNome', fantasia text path 'n:emit/n:xFant',
      inscricao text path 'n:emit/n:IE', cep text path 'n:emit/n:enderEmit/n:CEP', municipio text path 'n:emit/n:enderEmit/n:xMun', uf text path 'n:emit/n:enderEmit/n:UF',
      destinatario text path 'n:dest/n:CNPJ | n:dest/n:CPF', destinatario_nome text path 'n:dest/n:xNome',
      produtos text path 'n:total/n:ICMSTot/n:vProd', desconto text path 'n:total/n:ICMSTot/n:vDesc', frete text path 'n:total/n:ICMSTot/n:vFrete',
      seguro text path 'n:total/n:ICMSTot/n:vSeg', outras text path 'n:total/n:ICMSTot/n:vOutro', total text path 'n:total/n:ICMSTot/n:vNF',
      total_reforma text path 'n:total/n:vNFTot');

  if ('NFe' || v_nota.chave, v_nota.numero::integer, v_nota.serie::integer, v_nota.emitida_em, v_nota.emissao,
      v_nota.tipo_operacao, v_nota.finalidade, v_nota.ambiente, v_nota.protocolo)
    is distinct from (v_lida.id, v_lida.numero::integer, v_lida.serie::integer, v_lida.emitida_em::timestamptz, left(btrim(v_lida.emitida_em, E' \t\r\n'), 10)::date,
      case btrim(v_lida.tipo) when '0' then 'entrada' when '1' then 'saida' end, v_lida.finalidade::smallint,
      case btrim(v_lida.ambiente) when '1' then 'producao' when '2' then 'homologacao' end, privado.sem_espacos(v_lida.protocolo))
  then return false; end if;

  if (select array_agg(privado.sem_espacos(t) order by o) from unnest(array[v_nota.natureza_operacao, v_nota.emitente ->> 'documento', v_nota.emitente ->> 'nome',
        v_nota.emitente ->> 'nome_fantasia', v_nota.emitente ->> 'inscricao_estadual', v_nota.emitente ->> 'cep', v_nota.emitente ->> 'municipio',
        v_nota.emitente ->> 'uf', v_nota.destinatario ->> 'documento', v_nota.destinatario ->> 'nome']) with ordinality as e (t, o))
    is distinct from (select array_agg(privado.sem_espacos(t) order by o) from unnest(array[v_lida.natureza, v_lida.documento, v_lida.nome,
        v_lida.fantasia, v_lida.inscricao, v_lida.cep, v_lida.municipio, v_lida.uf, v_lida.destinatario, v_lida.destinatario_nome]) with ordinality as x (t, o))
  then return false; end if;

  if (v_nota.valor_produtos, v_nota.valor_desconto, v_nota.valor_frete, v_nota.valor_seguro, v_nota.valor_outras, v_nota.valor_total, v_nota.valor_total_reforma)
    is distinct from (privado.centavos_do_xml(v_lida.produtos), privado.centavos_do_xml(v_lida.desconto), privado.centavos_do_xml(v_lida.frete),
      privado.centavos_do_xml(v_lida.seguro), privado.centavos_do_xml(v_lida.outras), privado.centavos_do_xml(v_lida.total), privado.centavos_do_xml(v_lida.total_reforma))
  then return false; end if;

  if exists (
    select 1 from xmltable(xmlnamespaces ('http://www.portalfiscal.inf.br/nfe' as n),
      '/n:nfeProc/n:NFe/n:infNFe/n:det | /n:NFe/n:infNFe/n:det' passing v_xml columns
        numero integer path '@nItem', codigo text path 'n:prod/n:cProd', descricao text path 'n:prod/n:xProd', ncm text path 'n:prod/n:NCM', cfop text path 'n:prod/n:CFOP',
        cest text path 'n:prod/n:CEST', unidade text path 'n:prod/n:uCom', quantidade text path 'n:prod/n:qCom', unitario text path 'n:prod/n:vUnCom', total text path 'n:prod/n:vProd',
        desconto text path 'n:prod/n:vDesc', frete text path 'n:prod/n:vFrete', seguro text path 'n:prod/n:vSeg', outras text path 'n:prod/n:vOutro', compoe text path 'n:prod/n:indTot') x
    full join jsonb_populate_recordset(null::public.notas_fiscais_itens, p_itens) i on i.numero = x.numero
    where i.numero is null or x.numero is null
      or (privado.sem_espacos(i.codigo), privado.sem_espacos(i.descricao), i.ncm, i.cfop, i.cest, privado.sem_espacos(i.unidade), i.quantidade, i.valor_unitario,
          i.valor_total, i.valor_desconto, i.valor_frete, i.valor_seguro, i.valor_outras, i.compoe_total)
        is distinct from (privado.sem_espacos(x.codigo), privado.sem_espacos(x.descricao), privado.sem_espacos(x.ncm), privado.sem_espacos(x.cfop), privado.sem_espacos(x.cest),
          privado.sem_espacos(x.unidade), privado.sem_espacos(x.quantidade)::numeric, privado.sem_espacos(x.unitario)::numeric,
          privado.centavos_do_xml(x.total), privado.centavos_do_xml(x.desconto), privado.centavos_do_xml(x.frete), privado.centavos_do_xml(x.seguro),
          privado.centavos_do_xml(x.outras), privado.sem_espacos(x.compoe) = '1')
  ) then return false; end if;

  return not exists (
    select 1 from (
      select x.numero as item, t.tributo, privado.centavos_do_xml(t.valor) as valor from xmltable(xmlnamespaces ('http://www.portalfiscal.inf.br/nfe' as n),
        '/n:nfeProc/n:NFe/n:infNFe/n:det | /n:NFe/n:infNFe/n:det' passing v_xml columns numero integer path '@nItem',
        t_icms text path 'n:imposto/n:ICMS/*/n:vICMS', t_fcp text path 'n:imposto/n:ICMS/*/n:vFCP',
        t_icms_st text path 'n:imposto/n:ICMS/*/n:vICMSST', t_fcp_st text path 'n:imposto/n:ICMS/*/n:vFCPST',
        t_icms_st_retido text path 'n:imposto/n:ICMS/*/n:vICMSSTRet', t_fcp_st_retido text path 'n:imposto/n:ICMS/*/n:vFCPSTRet',
        t_icms_desonerado text path 'n:imposto/n:ICMS/*/n:vICMSDeson', t_icms_credito_simples text path 'n:imposto/n:ICMS/*/n:vCredICMSSN',
        t_icms_uf_destino text path 'n:imposto/n:ICMSUFDest/n:vICMSUFDest', t_fcp_uf_destino text path 'n:imposto/n:ICMSUFDest/n:vFCPUFDest',
        t_ipi text path 'n:imposto/n:IPI/n:IPITrib/n:vIPI', t_ii text path 'n:imposto/n:II/n:vII',
        t_pis text path 'n:imposto/n:PIS/*/n:vPIS', t_pis_st text path 'n:imposto/n:PISST/n:vPIS',
        t_cofins text path 'n:imposto/n:COFINS/*/n:vCOFINS', t_cofins_st text path 'n:imposto/n:COFINSST/n:vCOFINS',
        t_is text path 'n:imposto/n:IS/n:vIS', t_ibs_uf text path 'n:imposto/n:IBSCBS/n:gIBSCBS/n:gIBSUF/n:vIBSUF',
        t_ibs_municipio text path 'n:imposto/n:IBSCBS/n:gIBSCBS/n:gIBSMun/n:vIBSMun', t_ibs text path 'n:imposto/n:IBSCBS/n:gIBSCBS/n:vIBS',
        t_cbs text path 'n:imposto/n:IBSCBS/n:gIBSCBS/n:gCBS/n:vCBS') x
      cross join lateral (values
      ('icms', x.t_icms), ('fcp', x.t_fcp), ('icms_st', x.t_icms_st), ('fcp_st', x.t_fcp_st),
      ('icms_st_retido', x.t_icms_st_retido), ('fcp_st_retido', x.t_fcp_st_retido), ('icms_desonerado', x.t_icms_desonerado), ('icms_credito_simples', x.t_icms_credito_simples),
      ('icms_uf_destino', x.t_icms_uf_destino), ('fcp_uf_destino', x.t_fcp_uf_destino), ('ipi', x.t_ipi), ('ii', x.t_ii),
      ('pis', x.t_pis), ('pis_st', x.t_pis_st), ('cofins', x.t_cofins), ('cofins_st', x.t_cofins_st),
      ('is', x.t_is), ('ibs_uf', x.t_ibs_uf), ('ibs_municipio', x.t_ibs_municipio), ('ibs', x.t_ibs),
      ('cbs', x.t_cbs)) as t (tributo, valor)
      union all
      select null, t.tributo, privado.centavos_do_xml(t.valor) from xmltable(xmlnamespaces ('http://www.portalfiscal.inf.br/nfe' as n),
        '/n:nfeProc/n:NFe/n:infNFe/n:total | /n:NFe/n:infNFe/n:total' passing v_xml columns
        t_icms text path 'n:ICMSTot/n:vICMS', t_icms_desonerado text path 'n:ICMSTot/n:vICMSDeson',
        t_icms_uf_destino text path 'n:ICMSTot/n:vICMSUFDest', t_icms_st text path 'n:ICMSTot/n:vST',
        t_fcp text path 'n:ICMSTot/n:vFCP', t_fcp_uf_destino text path 'n:ICMSTot/n:vFCPUFDest',
        t_fcp_st text path 'n:ICMSTot/n:vFCPST', t_fcp_st_retido text path 'n:ICMSTot/n:vFCPSTRet',
        t_ipi text path 'n:ICMSTot/n:vIPI', t_ii text path 'n:ICMSTot/n:vII',
        t_pis text path 'n:ICMSTot/n:vPIS', t_cofins text path 'n:ICMSTot/n:vCOFINS',
        t_is text path 'n:ISTot/n:vIS', t_ibs_uf text path 'n:IBSCBSTot/n:gIBS/n:gIBSUF/n:vIBSUF',
        t_ibs_municipio text path 'n:IBSCBSTot/n:gIBS/n:gIBSMun/n:vIBSMun', t_ibs text path 'n:IBSCBSTot/n:gIBS/n:vIBS',
        t_cbs text path 'n:IBSCBSTot/n:gCBS/n:vCBS') x
      cross join lateral (values
      ('icms', x.t_icms), ('icms_desonerado', x.t_icms_desonerado), ('icms_uf_destino', x.t_icms_uf_destino), ('icms_st', x.t_icms_st),
      ('fcp', x.t_fcp), ('fcp_uf_destino', x.t_fcp_uf_destino), ('fcp_st', x.t_fcp_st), ('fcp_st_retido', x.t_fcp_st_retido),
      ('ipi', x.t_ipi), ('ii', x.t_ii), ('pis', x.t_pis), ('cofins', x.t_cofins),
      ('is', x.t_is), ('ibs_uf', x.t_ibs_uf), ('ibs_municipio', x.t_ibs_municipio), ('ibs', x.t_ibs),
      ('cbs', x.t_cbs)) as t (tributo, valor)
    ) lido
    full join jsonb_populate_recordset(null::public.notas_fiscais_tributos, p_tributos) e
      on coalesce(e.item, 0) = coalesce(lido.item, 0) and e.tributo = lido.tributo
    where e.valor is distinct from lido.valor
  );
exception when others then
  -- Conteúdo que não é o de uma NF-e, ou campo fora do formato: não há como dizer que confere.
  return false;
end
$$;

create or replace function privado.importar_nota(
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
  -- Quem chama a função direto, sem a API, também só grava o que está no arquivo.
  if not privado.nota_confere_com_xml(p_nota, p_itens, p_tributos, v_xml) then
    raise exception 'Os valores enviados não são os do arquivo.' using hint = 'dados_invalidos';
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

-- ---------------------------------------------------------------- Vínculo com o pedido (RN-35)

create or replace function privado.vincular_nota_ao_pedido(p_empresa uuid, p_nota uuid, p_pedido uuid) returns void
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
    -- Nota de homologação não tem valor fiscal. Devolução, ajuste e entrada do emitente não são entrega de uma compra e somariam ao contrário.
    if v_nota.fornecedor_id <> v_pedido.fornecedor_id or v_nota.tipo_operacao <> 'saida' or v_nota.finalidade not in (1, 2)
      or v_nota.ambiente <> 'producao' then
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

-- ---------------------------------------------------------------- Envio repetido (RN-36)

/* Cada formulário aberto tem um código. Se a resposta se perde e a pessoa tenta de novo, o código diz que é o mesmo envio. */
create table privado.envios (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  codigo uuid not null,
  recurso text not null check (recurso in ('obras', 'pedidos_compra')),
  resumo text not null,
  registro_id uuid not null,
  criado_em timestamptz not null default now(),
  criado_por uuid,
  primary key (empresa_id, codigo)
);
comment on table privado.envios is 'Código do formulário que criou cada obra ou pedido. Impede que repetir o envio crie outro. A API não alcança.';
alter table privado.envios enable row level security;
revoke all on privado.envios from public, anon, authenticated, service_role;

/* Devolve o registro já criado por este envio, ou nulo se é o primeiro. O bloqueio faz o segundo pedido esperar o primeiro terminar. */
create function privado.envio_repetido(p_empresa uuid, p_recurso text, p_codigo uuid, p_resumo text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_envio privado.envios;
begin
  if p_codigo is null then return null; end if;
  perform privado.exigir_permissao(p_empresa, p_recurso, 'criar');
  perform pg_advisory_xact_lock(hashtextextended(p_empresa || ':' || p_codigo, 0));
  select * into v_envio from privado.envios where empresa_id = p_empresa and codigo = p_codigo;
  if v_envio.codigo is null then return null; end if;
  if (v_envio.recurso, v_envio.criado_por, v_envio.resumo) is distinct from (p_recurso, auth.uid(), p_resumo) then
    raise exception 'O primeiro envio já foi gravado, com outros dados.' using hint = 'envio_alterado';
  end if;
  return v_envio.registro_id;
end
$$;

create function privado.anotar_envio(p_empresa uuid, p_recurso text, p_codigo uuid, p_resumo text, p_registro uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_codigo is null then return; end if;
  perform privado.exigir_permissao(p_empresa, p_recurso, 'criar');
  insert into privado.envios (empresa_id, codigo, recurso, resumo, registro_id, criado_por)
  values (p_empresa, p_codigo, p_recurso, p_resumo, p_registro, auth.uid());
end
$$;

create or replace function privado.salvar_pedido(p_empresa uuid, p_pedido uuid, p_versao integer, p_ficha jsonb, p_itens jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_atual public.pedidos_compra;
  v_pedido uuid := p_pedido;
  v_ano integer := extract(year from now() at time zone 'America/Sao_Paulo');
  v_numero integer;
  v_envio uuid := (p_ficha ->> 'envio')::uuid;
  v_resumo text := md5((p_ficha - 'envio')::text || p_itens::text);
begin
  perform privado.exigir_permissao(p_empresa, 'pedidos_compra', case when p_pedido is null then 'criar' else 'atualizar' end);
  if p_pedido is null then
    v_pedido := privado.envio_repetido(p_empresa, 'pedidos_compra', v_envio, v_resumo);
    if v_pedido is not null then return v_pedido; end if;
  end if;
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

  if p_pedido is null then
    perform privado.anotar_pedido(v_pedido, 'criacao', null, 'rascunho', null);
    perform privado.anotar_envio(p_empresa, 'pedidos_compra', v_envio, v_resumo, v_pedido);
  end if;
  return v_pedido;
end
$$;

create or replace function public.salvar_obra(p_empresa uuid, p_obra uuid, p_ficha jsonb, p_equipe uuid[], p_valores jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_obra uuid;
  v_envio uuid := (p_ficha ->> 'envio')::uuid;
  v_resumo text := md5((p_ficha - 'envio')::text || coalesce(p_equipe::text, '') || coalesce(p_valores::text, ''));
begin
  if p_obra is null then
    v_obra := privado.envio_repetido(p_empresa, 'obras', v_envio, v_resumo);
    if v_obra is not null then return v_obra; end if;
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
  if p_obra is null then perform privado.anotar_envio(p_empresa, 'obras', v_envio, v_resumo, v_obra); end if;
  return v_obra;
end
$$;

-- ---------------------------------------------------------------- Acesso

revoke all on function
  privado.sem_espacos(text), privado.centavos_do_xml(text), privado.abrir_xml(bytea), privado.nota_confere_com_xml(jsonb, jsonb, jsonb, bytea),
  privado.envio_repetido(uuid, text, uuid, text), privado.anotar_envio(uuid, text, uuid, text, uuid)
  from public, anon, authenticated, service_role;
-- salvar_obra roda com a permissão de quem chama. O esquema privado não é exposto pela API.
grant execute on function privado.envio_repetido(uuid, text, uuid, text), privado.anotar_envio(uuid, text, uuid, text, uuid) to authenticated;

commit;

-- A API relê a estrutura do banco sem esperar.
notify pgrst, 'reload schema';

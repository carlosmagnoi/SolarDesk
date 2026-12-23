-- 4 de 4 — Criação de empresa, restrita a quem administra o banco (Editor SQL).
-- A tela de cadastro virá em outra fase; até lá, nenhum usuário da aplicação executa esta função.
begin;

create function privado.criar_empresa(p_nome text, p_email_proprietario text) returns uuid
language plpgsql set search_path = ''
as $$
declare
  v_usuario uuid;
  v_empresa uuid;
begin
  select id into v_usuario from auth.users
  where lower(email) = lower(btrim(p_email_proprietario)) and email_confirmed_at is not null;
  if v_usuario is null then
    raise exception 'Não há usuário com e-mail confirmado para %. Crie-o antes em Authentication > Users.', p_email_proprietario;
  end if;

  insert into public.empresas (nome) values (btrim(p_nome)) returning id into v_empresa;
  insert into public.membros_empresa (empresa_id, usuario_id, perfil) values (v_empresa, v_usuario, 'proprietario');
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
comment on function privado.criar_empresa(text, text) is
  'Uso no Editor SQL: select privado.criar_empresa(''Nome da empresa'', ''email@do.proprietario'');';

revoke all on function privado.criar_empresa(text, text) from public, anon, authenticated, service_role;

commit;

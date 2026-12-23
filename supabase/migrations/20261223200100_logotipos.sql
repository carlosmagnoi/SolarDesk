-- 6 — Logotipo da empresa, em um espaço privado do Supabase Storage.
-- Separado do arquivo 5: o SolarDesk funciona sem ele, só não aceita logotipo.
begin;

-- Sem SVG, que pode conter código. O limite e os tipos são conferidos pelo Storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logotipos', 'logotipos', false, 1048576, array['image/png', 'image/jpeg', 'image/webp']);

-- Um arquivo por empresa, em um caminho fixo: <id da empresa>/logotipo.
create policy logotipos_ler on storage.objects for select to authenticated
  using (bucket_id = 'logotipos' and name in (
    select e.id::text || '/logotipo' from privado.empresas_permitidas('empresas', 'ler') as e (id)));
create policy logotipos_criar on storage.objects for insert to authenticated
  with check (bucket_id = 'logotipos' and name in (
    select e.id::text || '/logotipo' from privado.empresas_permitidas('empresas', 'atualizar') as e (id)));
create policy logotipos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'logotipos' and name in (
    select e.id::text || '/logotipo' from privado.empresas_permitidas('empresas', 'atualizar') as e (id)))
  with check (bucket_id = 'logotipos' and name in (
    select e.id::text || '/logotipo' from privado.empresas_permitidas('empresas', 'atualizar') as e (id)));
create policy logotipos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'logotipos' and name in (
    select e.id::text || '/logotipo' from privado.empresas_permitidas('empresas', 'atualizar') as e (id)));

commit;

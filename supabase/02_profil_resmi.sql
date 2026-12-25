-- Movra 2: profil resmi
alter table public.profiller add column resim text
  check (resim like id::text || '/%');
grant update (resim) on public.profiller to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profil', 'profil', false, 1048576, array['image/jpeg']);

-- Resimleri sadece üyeler görür, herkes yalnız kendi klasörüne yükler ve siler
create policy "profil resmi gor" on storage.objects
  for select to authenticated
  using (bucket_id = 'profil' and (select private.uye_mi()));
create policy "profil resmi yukle" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profil' and (select private.uye_mi())
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profil resmi sil" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profil'
    and (storage.foldername(name))[1] = (select auth.uid())::text);

select 'Profil resmi hazır' as sonuc;

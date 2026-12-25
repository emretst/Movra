-- Movra 3: video ve fotoğraf paylaşma
create table public.paylasimlar (
  id uuid primary key default gen_random_uuid(),
  sahip uuid not null default auth.uid() references public.profiller on delete cascade,
  tur text not null check (tur in ('video', 'foto')),
  yol text not null unique check (yol like sahip::text || '/%'),
  kapak text check (kapak like sahip::text || '/%'),
  aciklama text not null default '' check (char_length(aciklama) <= 150),
  etiketler text[] not null default '{}' check (
    cardinality(etiketler) <= 5 and array_position(etiketler, null) is null
    and char_length(array_to_string(etiketler, '')) <= 125
    and array_to_string(etiketler, '') !~ '[[:space:]#,]'),
  olusturma timestamptz not null default now()
);
create index on public.paylasimlar (sahip, olusturma desc);
create index on public.paylasimlar (olusturma desc);

-- Üyeler görür, herkes yalnız kendi adına paylaşır ve kendininkini siler
alter table public.paylasimlar enable row level security;
revoke all on public.paylasimlar from anon, authenticated;
grant select, delete on public.paylasimlar to authenticated;
grant insert (tur, yol, kapak, aciklama, etiketler) on public.paylasimlar to authenticated;
create policy "uyeler gorur" on public.paylasimlar
  for select to authenticated using ((select private.uye_mi()));
create policy "kendi paylasir" on public.paylasimlar
  for insert to authenticated
  with check (sahip = (select auth.uid()) and (select private.uye_mi()));
create policy "kendininkini siler" on public.paylasimlar
  for delete to authenticated using (sahip = (select auth.uid()));

-- Dosyalar: en fazla 50 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('paylasim', 'paylasim', false, 52428800,
  array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg']);
create policy "paylasim dosyasi gor" on storage.objects
  for select to authenticated
  using (bucket_id = 'paylasim' and (select private.uye_mi()));
create policy "paylasim dosyasi yukle" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'paylasim' and (select private.uye_mi())
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "paylasim dosyasi sil" on storage.objects
  for delete to authenticated
  using (bucket_id = 'paylasim'
    and (storage.foldername(name))[1] = (select auth.uid())::text);

select 'Paylaşma hazır' as sonuc;

-- Movra 24: sesli mesaj (en fazla 2 dakika)
alter table public.mesajlar
  add column ses text unique check (ses ~ ('^' || gonderen::text || '/[^/]{1,80}$')),
  add column ses_sure smallint check (ses_sure between 1 and 120),
  add constraint mesaj_eki check ((ses is null) = (ses_sure is null) and (ses is null or foto is null));
grant insert (ses, ses_sure) on public.mesajlar to authenticated;
update storage.buckets set allowed_mime_types = array['image/jpeg', 'audio/mp4', 'audio/webm', 'audio/ogg'] where id = 'mesaj';
alter policy "mesaj dosyasi gor" on storage.objects
  using (bucket_id = 'mesaj' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.mesajlar m where m.foto = name or m.ses = name)));

create or replace function private.sikayet_metni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tur = 'mesaj' then
    select m.metin || coalesce(' (dosya: ' || coalesce(m.foto, m.ses) || ')', ''), m.gonderen into new.metin, new.edilen
      from public.mesajlar m where m.id = new.hedef and m.alan = new.eden;
    if not found then raise exception 'mesaj_yok'; end if;
  end if;
  return new;
end $$;

select 'Sesli mesaj hazır' as sonuc;

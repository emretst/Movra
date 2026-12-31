-- Movra 21: ileri tarihe planlama ve profil bağlantısı
alter table public.profiller add column baglanti text
  check (char_length(baglanti) <= 200 and baglanti ~ '^https://[^\s/@]+\.[^\s/@]+(/\S*)?$');
grant update (baglanti) on public.profiller to authenticated;

-- planli doluysa paylaşımı yalnız sahibi görür; zamanı gelince boşaltılır ve yayına girer
alter table public.paylasimlar add column planli timestamptz;
create index on public.paylasimlar (planli) where planli is not null;
grant insert (planli) on public.paylasimlar to authenticated;
alter policy "uyeler gorur" on public.paylasimlar
  using ((select private.uye_mi()) and (planli is null or sahip = (select auth.uid()))
    and sahip <> all ((select private.gizliler())::uuid[]) and sahip <> all ((select private.kapali())::uuid[]));

-- Yayına girmemiş paylaşımın dosyası da açılmaz
create function private.planli_dosya(p_ad text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.paylasimlar where planli is not null and sahip <> auth.uid()
    and (yol = p_ad or kapak = p_ad or p_ad = any (ekler)))
$$;
alter policy "paylasim dosyasi gor" on storage.objects
  using (bucket_id = 'paylasim' and (select private.uye_mi())
    and (storage.foldername(name))[1] <> all ((select private.gizliler() || private.kapali())::text[])
    and not private.planli_dosya(name));

create function private.plan_kontrol() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.planli < now() + interval '1 minute' or new.planli > now() + interval '31 days' then raise exception 'plan_zamani'; end if;
  if (select count(*) from public.paylasimlar where sahip = new.sahip and planli is not null and id <> new.id) >= 20
    then raise exception 'plan_dolu'; end if;
  return new;
end $$;
create trigger plan_kontrol before insert or update of planli on public.paylasimlar for each row
  when (new.planli is not null) execute function private.plan_kontrol();

-- Takipçilere ve @isimlere bildirim yayına girince gider
create or replace trigger haber after insert on public.paylasimlar for each row
  when (new.planli is null) execute function private.haber();
create or replace trigger haber_bahset after insert on public.paylasimlar for each row
  when (new.planli is null) execute function private.bahset();
create trigger haber_plan after update of planli on public.paylasimlar for each row
  when (old.planli is not null and new.planli is null) execute function private.haber();
create trigger haber_plan_bahset after update of planli on public.paylasimlar for each row
  when (old.planli is not null and new.planli is null) execute function private.bahset();

create function private.planli_yayinla() returns void
language sql security definer set search_path = '' as $$
  update public.paylasimlar set planli = null, olusturma = now() where planli <= now()
$$;
-- Sahibi zamanı değiştirir ya da boş gönderip hemen yayınlar
create function public.plan_degis(p_paylasim uuid, p_zaman timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.paylasimlar set planli = p_zaman, olusturma = case when p_zaman is null then now() else olusturma end
    where id = p_paylasim and sahip = auth.uid() and planli is not null and private.uye_mi();
  if not found then raise exception 'izin_yok'; end if;
end $$;
revoke all on function private.plan_kontrol, private.planli_yayinla, public.plan_degis from public, anon, authenticated;
grant execute on function public.plan_degis to authenticated;

select 'Planlama hazır' as sonuc;

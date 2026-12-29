-- Movra 12: gizli hesap, takip isteği, yorum kapatma ve "ilgilenmiyorum"
alter table public.profiller add column gizli boolean not null default false;
grant update (gizli) on public.profiller to authenticated;

-- Benim takip etmediğim gizli hesaplar
create function private.kapali() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(p.id), '{}') from public.profiller p
  where p.gizli and p.id <> auth.uid() and not exists
    (select 1 from public.takipler t where t.takip_eden = auth.uid() and t.takip_edilen = p.id)
$$;

-- Gizli hesabın paylaşımlarını, dosyalarını ve beğendiklerini yalnız takipçileri görür
alter policy "uyeler gorur" on public.paylasimlar
  using ((select private.uye_mi()) and sahip <> all ((select private.gizliler())::uuid[])
    and sahip <> all ((select private.kapali())::uuid[]));
alter policy "paylasim dosyasi gor" on storage.objects
  using (bucket_id = 'paylasim' and (select private.uye_mi())
    and (storage.foldername(name))[1] <> all ((select private.gizliler() || private.kapali())::text[]));
alter policy "kendi begenileri" on public.begeniler
  using (kisi = (select auth.uid()) or exists (select 1 from public.profiller p
    where p.id = kisi and p.begeni_acik and p.id <> all ((select private.kapali())::uuid[])));
alter policy "kendi bildirimleri" on public.bildirimler
  using (kime = (select auth.uid()) and kimden <> all ((select private.gizliler())::uuid[])
    and (paylasim is null or exists (select 1 from public.paylasimlar p where p.id = paylasim)));

create or replace function public.izledim(p_paylasim uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() or not exists (select 1 from public.paylasimlar
    where id = p_paylasim and sahip <> auth.uid() and sahip <> all (private.gizliler() || private.kapali())) then return; end if;
  insert into private.izlemeler values (p_paylasim, auth.uid()) on conflict do nothing;
  if found then update public.paylasimlar set izlenme = izlenme + 1 where id = p_paylasim; end if;
end $$;
create or replace function public.takip_listesi(p_kisi uuid, p_takipci boolean) returns table (kisi uuid)
language sql stable security definer set search_path = '' as $$
  select x.k from (select case when p_takipci then takip_eden else takip_edilen end as k, olusturma
    from public.takipler where case when p_takipci then takip_edilen else takip_eden end = p_kisi) x
  where private.uye_mi() and p_kisi <> all (private.gizliler() || private.kapali()) and x.k <> all (private.gizliler())
  order by x.olusturma desc limit 200
$$;

-- Takip istekleri: gizli hesap doğrudan takip edilemez, önce istek gider
create table public.istekler (
  isteyen uuid not null default auth.uid() references public.profiller on delete cascade,
  istenen uuid not null references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (isteyen, istenen)
);
create index on public.istekler (istenen, olusturma desc);
alter table public.istekler enable row level security;
revoke all on public.istekler from anon, authenticated;
grant select, delete on public.istekler to authenticated;
grant insert (istenen) on public.istekler to authenticated;
create policy "kendi istekleri" on public.istekler for select to authenticated
  using ((select auth.uid()) in (isteyen, istenen) and isteyen <> all ((select private.gizliler())::uuid[]));
create policy "istek gonderir" on public.istekler for insert to authenticated
  with check (isteyen = (select auth.uid()) and (select private.uye_mi())
    and istenen <> all ((select private.gizliler())::uuid[]) and istenen = any ((select private.kapali())::uuid[]));
create policy "istegi siler" on public.istekler for delete to authenticated
  using ((select auth.uid()) in (isteyen, istenen));
alter policy "takip eder" on public.takipler
  with check (takip_eden = (select auth.uid()) and (select private.uye_mi())
    and takip_edilen <> all ((select private.gizliler())::uuid[])
    and takip_edilen <> all ((select private.kapali())::uuid[]));

alter table public.bildirimler drop constraint bildirimler_tur_check;
alter table public.bildirimler add constraint bildirimler_tur_check
  check (tur in ('takip', 'paylasim', 'begeni', 'yorum', 'yanit', 'yorum_begeni', 'bahset', 'istek', 'kabul'));
create or replace trigger telefona after insert on public.bildirimler for each row
  when (new.tur not in ('bahset', 'istek', 'kabul')) execute function private.telefona();

create function private.istek_isle(p_isteyen uuid, p_istenen uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.istekler where isteyen = p_isteyen and istenen = p_istenen;
  if not found then raise exception 'istek_yok'; end if;
  insert into public.takipler (takip_eden, takip_edilen) values (p_isteyen, p_istenen) on conflict do nothing;
  delete from public.bildirimler where kime = p_istenen and kimden = p_isteyen and tur = 'takip';
  insert into public.bildirimler (kime, kimden, tur) values (p_isteyen, p_istenen, 'kabul');
end $$;
create function private.istek_haber() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  if tg_table_name = 'istekler' and tg_op = 'INSERT' then
    insert into public.bildirimler (kime, kimden, tur) values (new.istenen, new.isteyen, 'istek');
  elsif tg_table_name = 'istekler' then
    delete from public.bildirimler where kime = old.istenen and kimden = old.isteyen and tur = 'istek';
  elsif tg_table_name = 'engeller' then
    delete from public.istekler where (isteyen, istenen) in
      ((new.engelleyen, new.engellenen), (new.engellenen, new.engelleyen));
  else -- hesap herkese açılınca bekleyen istekler kabul edilir
    for k in select isteyen from public.istekler where istenen = new.id loop
      perform private.istek_isle(k, new.id);
    end loop;
  end if;
  return null;
end $$;
revoke all on function private.istek_isle, private.istek_haber from public, anon, authenticated;
create trigger istek_haber after insert or delete on public.istekler for each row execute function private.istek_haber();
create trigger istek_haber after insert on public.engeller for each row execute function private.istek_haber();
create trigger istek_haber after update of gizli on public.profiller for each row
  when (old.gizli and not new.gizli) execute function private.istek_haber();

create function public.istek_kabul(p_kisi uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() then raise exception 'giris_gerekli'; end if;
  perform private.istek_isle(p_kisi, auth.uid());
end $$;
create function public.takipci_cikar(p_kisi uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.takipler where takip_eden = p_kisi and takip_edilen = auth.uid()
$$;
revoke all on function public.istek_kabul, public.takipci_cikar from public, anon, authenticated;
grant execute on function public.istek_kabul, public.takipci_cikar to authenticated;

-- Paylaşımın sahibi yeni yorumları kapatabilir
alter table public.paylasimlar add column yorum_kapali boolean not null default false;
grant update (yorum_kapali) on public.paylasimlar to authenticated;
alter policy "yorum yazar" on public.yorumlar
  with check (kisi = (select auth.uid()) and (select private.uye_mi())
    and exists (select 1 from public.paylasimlar p where p.id = paylasim and not p.yorum_kapali)
    and private.ust_uygun(ust, paylasim));

-- İlgilenmiyorum: bir daha Keşfet'te çıkmaz
create table public.ilgisizler (
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (paylasim, kisi)
);
create index on public.ilgisizler (kisi, olusturma desc);
alter table public.ilgisizler enable row level security;
revoke all on public.ilgisizler from anon, authenticated;
grant select, delete on public.ilgisizler to authenticated;
grant insert (paylasim) on public.ilgisizler to authenticated;
create policy "kendi ilgisizleri" on public.ilgisizler for select to authenticated using (kisi = (select auth.uid()));
create policy "ilgilenmez" on public.ilgisizler for insert to authenticated
  with check (kisi = (select auth.uid()) and exists (select 1 from public.paylasimlar p where p.id = paylasim));
create policy "geri alir" on public.ilgisizler for delete to authenticated using (kisi = (select auth.uid()));

select 'Gizli hesap hazır' as sonuc;

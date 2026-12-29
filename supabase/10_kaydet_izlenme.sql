-- Movra 10: kaydetme, izlenme, düzenleme, takipçi listeleri ve bahsetme
create table public.kaydedilenler (
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (paylasim, kisi)
);
create index on public.kaydedilenler (kisi, olusturma desc);
alter table public.kaydedilenler enable row level security;
revoke all on public.kaydedilenler from anon, authenticated;
grant select, delete on public.kaydedilenler to authenticated;
grant insert (paylasim) on public.kaydedilenler to authenticated;
create policy "kendi kaydettikleri" on public.kaydedilenler for select to authenticated using (kisi = (select auth.uid()));
create policy "kaydeder" on public.kaydedilenler for insert to authenticated
  with check (kisi = (select auth.uid()) and (select private.uye_mi())
    and exists (select 1 from public.paylasimlar p where p.id = paylasim));
create policy "kaydi kaldirir" on public.kaydedilenler for delete to authenticated using (kisi = (select auth.uid()));

-- İzlenme: her kişi bir paylaşımda bir kez sayılır, kendi paylaşımın sayılmaz
alter table public.paylasimlar add column izlenme int not null default 0;
create table private.izlemeler (
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null references public.profiller on delete cascade,
  primary key (paylasim, kisi)
);
create index on private.izlemeler (kisi);
alter table private.izlemeler enable row level security;
create function public.izledim(p_paylasim uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() or not exists (select 1 from public.paylasimlar
    where id = p_paylasim and sahip <> auth.uid() and sahip <> all (private.gizliler())) then return; end if;
  insert into private.izlemeler values (p_paylasim, auth.uid()) on conflict do nothing;
  if found then update public.paylasimlar set izlenme = izlenme + 1 where id = p_paylasim; end if;
end $$;

-- Açıklama ve etiketler sonradan değiştirilebilir
grant update (aciklama, etiketler) on public.paylasimlar to authenticated;
create policy "kendininkini duzenler" on public.paylasimlar for update to authenticated
  using (sahip = (select auth.uid())) with check (sahip = (select auth.uid()));

-- Takipçi ve takip listeleri
create function public.takip_listesi(p_kisi uuid, p_takipci boolean) returns table (kisi uuid)
language sql stable security definer set search_path = '' as $$
  select x.k from (select case when p_takipci then takip_eden else takip_edilen end as k, olusturma
    from public.takipler where case when p_takipci then takip_edilen else takip_eden end = p_kisi) x
  where private.uye_mi() and p_kisi <> all (private.gizliler()) and x.k <> all (private.gizliler())
  order by x.olusturma desc limit 200
$$;
revoke all on function public.izledim, public.takip_listesi from public, anon, authenticated;
grant execute on function public.izledim, public.takip_listesi to authenticated;

-- @isim yazılan kişiye bildirim gider (en fazla 5 kişi)
alter table public.bildirimler drop constraint bildirimler_tur_check;
alter table public.bildirimler add constraint bildirimler_tur_check
  check (tur in ('takip', 'paylasim', 'begeni', 'yorum', 'yanit', 'yorum_begeni', 'bahset'));
create function private.bahset() returns trigger
language plpgsql security definer set search_path = '' as $$
declare yazan uuid; yazi text; p uuid; y uuid; p_sahip uuid;
begin
  if tg_table_name = 'yorumlar' then yazan := new.kisi; yazi := new.metin; p := new.paylasim; y := new.id;
  else yazan := new.sahip; yazi := new.aciklama; p := new.id; end if;
  select sahip into p_sahip from public.paylasimlar where id = p;
  insert into public.bildirimler (kime, kimden, tur, paylasim, yorum)
  select k.id, yazan, 'bahset', p, y from public.profiller k
  where k.kullanici_adi in (select distinct rtrim(m[1], '.')
      from regexp_matches(yazi, '@([a-zçğıöşü0-9._]{3,20})', 'g') m limit 5)
    and k.id <> yazan
    and not exists (select 1 from public.engeller e where (e.engelleyen, e.engellenen) in
      ((k.id, yazan), (yazan, k.id), (k.id, p_sahip), (p_sahip, k.id)))
    and not exists (select 1 from public.bildirimler b where b.kime = k.id and b.kimden = yazan
      and b.paylasim = p and b.yorum is not distinct from y);
  return null;
end $$;
-- Adı "haber"den sonra geldiği için yanıt ve yorum bildirimi alan kişiye ikinci kez yazılmaz
create trigger haber_bahset after insert on public.yorumlar for each row execute function private.bahset();
create trigger haber_bahset after insert on public.paylasimlar for each row execute function private.bahset();

-- Telefona giden bildirim bahsetmeyi henüz tanımıyor, o yalnızca uygulamada görünür
drop trigger telefona on public.bildirimler;
create trigger telefona after insert on public.bildirimler for each row
  when (new.tur <> 'bahset') execute function private.telefona();

select 'Kaydetme ve izlenme hazır' as sonuc;

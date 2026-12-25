-- Movra 4: beğeni, yorum, engelleme ve şikayet
create table public.engeller (
  engelleyen uuid not null default auth.uid() references public.profiller on delete cascade,
  engellenen uuid not null references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (engelleyen, engellenen), check (engelleyen <> engellenen)
);
create index on public.engeller (engellenen);

create function private.beni_engelleyenler() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(engelleyen), '{}') from public.engeller where engellenen = auth.uid()
$$;
create function private.gizliler() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select private.beni_engelleyenler() || coalesce(array_agg(engellenen), '{}')
  from public.engeller where engelleyen = auth.uid()
$$;

-- Engelleyen ve engellenen birbirinin paylaşımlarını görmez
alter policy "uyeler gorur" on public.profiller
  using ((select private.uye_mi()) and id <> all ((select private.beni_engelleyenler())::uuid[]));
alter policy "uyeler gorur" on public.paylasimlar
  using ((select private.uye_mi()) and sahip <> all ((select private.gizliler())::uuid[]));

alter table public.paylasimlar add column begeni int not null default 0,
  add column yorum int not null default 0;

create table public.begeniler (
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (paylasim, kisi)
);
create index on public.begeniler (kisi, olusturma desc);

create table public.yorumlar (
  id uuid primary key default gen_random_uuid(),
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  ust uuid references public.yorumlar on delete cascade,
  metin text not null check (char_length(btrim(metin)) between 1 and 150),
  begeni int not null default 0,
  olusturma timestamptz not null default now()
);
create index on public.yorumlar (paylasim, olusturma);
create index on public.yorumlar (ust);
create index on public.yorumlar (kisi);

create table public.yorum_begenileri (
  yorum uuid not null references public.yorumlar on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  primary key (yorum, kisi)
);
create index on public.yorum_begenileri (kisi);

create table public.sikayetler (
  id uuid primary key default gen_random_uuid(),
  eden uuid not null default auth.uid() references public.profiller on delete cascade,
  tur text not null check (tur in ('paylasim', 'yorum', 'kisi')),
  hedef uuid not null,
  sebep text not null check (char_length(sebep) between 1 and 60),
  olusturma timestamptz not null default now(),
  unique (eden, tur, hedef)
);

-- Sayaçlar kendiliğinden güncellenir
create function private.sayac() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f int := case tg_op when 'INSERT' then 1 else -1 end;
begin
  if tg_table_name = 'begeniler' then
    update public.paylasimlar set begeni = begeni + f where id = coalesce(new.paylasim, old.paylasim);
  elsif tg_table_name = 'yorumlar' then
    update public.paylasimlar set yorum = yorum + f where id = coalesce(new.paylasim, old.paylasim);
  else
    update public.yorumlar set begeni = begeni + f where id = coalesce(new.yorum, old.yorum);
  end if;
  return null;
end $$;
create trigger sayac after insert or delete on public.begeniler for each row execute function private.sayac();
create trigger sayac after insert or delete on public.yorumlar for each row execute function private.sayac();
create trigger sayac after insert or delete on public.yorum_begenileri for each row execute function private.sayac();

-- İzinler
alter table public.engeller enable row level security;
alter table public.begeniler enable row level security;
alter table public.yorumlar enable row level security;
alter table public.yorum_begenileri enable row level security;
alter table public.sikayetler enable row level security;
revoke all on public.engeller, public.begeniler, public.yorumlar, public.yorum_begenileri, public.sikayetler
  from anon, authenticated;
grant select, delete on public.engeller, public.begeniler, public.yorumlar, public.yorum_begenileri to authenticated;
grant insert (engellenen) on public.engeller to authenticated;
grant insert (paylasim) on public.begeniler to authenticated;
grant insert (paylasim, ust, metin) on public.yorumlar to authenticated;
grant insert (yorum) on public.yorum_begenileri to authenticated;
grant insert (tur, hedef, sebep) on public.sikayetler to authenticated;

create policy "kendi engelleri" on public.engeller for select to authenticated using (engelleyen = (select auth.uid()));
create policy "engeller" on public.engeller for insert to authenticated
  with check (engelleyen = (select auth.uid()) and (select private.uye_mi()));
create policy "engeli kaldirir" on public.engeller for delete to authenticated using (engelleyen = (select auth.uid()));

-- Kimin neyi beğendiğini yalnızca kendisi görür
create policy "kendi begenileri" on public.begeniler for select to authenticated using (kisi = (select auth.uid()));
create policy "begenir" on public.begeniler for insert to authenticated
  with check (kisi = (select auth.uid()) and (select private.uye_mi())
    and exists (select 1 from public.paylasimlar p where p.id = paylasim));
create policy "begeniyi kaldirir" on public.begeniler for delete to authenticated using (kisi = (select auth.uid()));

create policy "yorumlari gorur" on public.yorumlar for select to authenticated
  using ((select private.uye_mi()) and kisi <> all ((select private.gizliler())::uuid[])
    and exists (select 1 from public.paylasimlar p where p.id = paylasim));
create function private.ust_uygun(p_ust uuid, p_paylasim uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_ust is null or exists (select 1 from public.yorumlar
    where id = p_ust and paylasim = p_paylasim and ust is null and kisi <> all (private.gizliler()))
$$;
create policy "yorum yazar" on public.yorumlar for insert to authenticated
  with check (kisi = (select auth.uid()) and (select private.uye_mi())
    and exists (select 1 from public.paylasimlar p where p.id = paylasim)
    and private.ust_uygun(ust, paylasim));
create policy "yorum siler" on public.yorumlar for delete to authenticated
  using (kisi = (select auth.uid())
    or exists (select 1 from public.paylasimlar p where p.id = paylasim and p.sahip = (select auth.uid())));

create policy "kendi yorum begenileri" on public.yorum_begenileri for select to authenticated using (kisi = (select auth.uid()));
create policy "yorum begenir" on public.yorum_begenileri for insert to authenticated
  with check (kisi = (select auth.uid()) and exists (select 1 from public.yorumlar y where y.id = yorum));
create policy "yorum begenisini kaldirir" on public.yorum_begenileri for delete to authenticated using (kisi = (select auth.uid()));

create policy "sikayet eder" on public.sikayetler for insert to authenticated
  with check (eden = (select auth.uid()) and (select private.uye_mi()));

-- Şikayetleri sadece sen, Supabase panelinden görürsün
create view private.sikayet_listesi as
select s.olusturma, s.tur, s.sebep, e.kullanici_adi as sikayet_eden,
  coalesce(k.kullanici_adi, ps.kullanici_adi, ys.kullanici_adi) as sikayet_edilen,
  coalesce(p.aciklama, y.metin, k.tanitim) as icerik, s.hedef
from public.sikayetler s join public.profiller e on e.id = s.eden
left join public.profiller k on s.tur = 'kisi' and k.id = s.hedef
left join public.paylasimlar p on s.tur = 'paylasim' and p.id = s.hedef
left join public.profiller ps on ps.id = p.sahip
left join public.yorumlar y on s.tur = 'yorum' and y.id = s.hedef
left join public.profiller ys on ys.id = y.kisi
order by s.olusturma desc;

select 'Beğeni, yorum ve şikayet hazır' as sonuc;

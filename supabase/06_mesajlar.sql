-- Movra 6: mesajlaşma
create table public.mesajlar (
  id uuid primary key default gen_random_uuid(),
  gonderen uuid not null default auth.uid() references public.profiller on delete cascade,
  alan uuid not null references public.profiller on delete cascade,
  metin text not null check (char_length(btrim(metin)) between 1 and 1000),
  paylasim uuid references public.paylasimlar on delete set null,
  okundu boolean not null default false,
  olusturma timestamptz not null default now(),
  check (gonderen <> alan)
);
create index on public.mesajlar (gonderen, alan, olusturma desc);
create index on public.mesajlar (alan, gonderen, olusturma desc);
create index on public.mesajlar (paylasim);

-- Sadece birbirini takip edenler yazışır (engelleme takibi zaten kaldırır)
create function private.karsilikli(p_kisi uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.takipler where takip_eden = auth.uid() and takip_edilen = p_kisi)
    and exists (select 1 from public.takipler where takip_eden = p_kisi and takip_edilen = auth.uid())
$$;

alter table public.mesajlar enable row level security;
revoke all on public.mesajlar from anon, authenticated;
grant select, delete on public.mesajlar to authenticated;
grant insert (alan, metin, paylasim) on public.mesajlar to authenticated;
grant update (okundu) on public.mesajlar to authenticated;
create policy "kendi mesajlari" on public.mesajlar for select to authenticated
  using ((gonderen = (select auth.uid()) or alan = (select auth.uid()))
    and gonderen <> all ((select private.gizliler())::uuid[]) and alan <> all ((select private.gizliler())::uuid[]));
create policy "mesaj yazar" on public.mesajlar for insert to authenticated
  with check (gonderen = (select auth.uid()) and private.karsilikli(alan)
    and (paylasim is null or exists (select 1 from public.paylasimlar p where p.id = paylasim)));
create policy "okundu yapar" on public.mesajlar for update to authenticated
  using (alan = (select auth.uid())) with check (alan = (select auth.uid()));
create policy "kendi mesajini siler" on public.mesajlar for delete to authenticated
  using (gonderen = (select auth.uid()));

-- Mesaj kutusu: her kişiyle son mesaj ve okunmamış sayısı
create function public.sohbetler()
returns table (kisi uuid, metin text, benden boolean, olusturma timestamptz, okunmamis bigint)
language sql stable set search_path = '' as $$
  select distinct on (k) k, m.metin, m.gonderen = auth.uid(), m.olusturma,
    count(*) filter (where m.alan = auth.uid() and not m.okundu) over (partition by k)
  from (select *, case when gonderen = auth.uid() then alan else gonderen end as k from public.mesajlar
    where auth.uid() in (gonderen, alan)) m
  order by k, m.olusturma desc
$$;
-- Yazışabileceğin kişiler
create function public.arkadaslar() returns table (kisi uuid)
language sql stable security definer set search_path = '' as $$
  select a.takip_edilen from public.takipler a
  join public.takipler b on b.takip_eden = a.takip_edilen and b.takip_edilen = a.takip_eden
  where a.takip_eden = auth.uid()
$$;
revoke all on function public.sohbetler, public.arkadaslar from public, anon, authenticated;
grant execute on function public.sohbetler, public.arkadaslar to authenticated;

-- Mesaj şikayeti: şikayet edilen mesajın metni saklanır, sonradan silinse de görünür
alter table public.sikayetler add column metin text, add column edilen uuid;
alter table public.sikayetler drop constraint sikayetler_tur_check;
alter table public.sikayetler add constraint sikayetler_tur_check
  check (tur in ('paylasim', 'yorum', 'kisi', 'mesaj'));
create function private.sikayet_metni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tur = 'mesaj' then
    select m.metin, m.gonderen into new.metin, new.edilen
      from public.mesajlar m where m.id = new.hedef and m.alan = new.eden;
    if not found then raise exception 'mesaj_yok'; end if;
  end if;
  return new;
end $$;
create trigger metin before insert on public.sikayetler for each row execute function private.sikayet_metni();
create or replace view private.sikayet_listesi as
select s.olusturma, s.tur, s.sebep, e.kullanici_adi as sikayet_eden,
  coalesce(k.kullanici_adi, ps.kullanici_adi, ys.kullanici_adi, ms.kullanici_adi) as sikayet_edilen,
  coalesce(s.metin, p.aciklama, y.metin, k.tanitim) as icerik, s.hedef
from public.sikayetler s join public.profiller e on e.id = s.eden
left join public.profiller k on s.tur = 'kisi' and k.id = s.hedef
left join public.paylasimlar p on s.tur = 'paylasim' and p.id = s.hedef
left join public.profiller ps on ps.id = p.sahip
left join public.yorumlar y on s.tur = 'yorum' and y.id = s.hedef
left join public.profiller ys on ys.id = y.kisi
left join public.profiller ms on ms.id = s.edilen
order by s.olusturma desc;

select 'Mesajlaşma hazır' as sonuc;

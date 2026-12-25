-- Movra 5: takip, arama ve bildirim
alter table public.profiller add column takipci int not null default 0,
  add column takip int not null default 0;

create table public.takipler (
  takip_eden uuid not null default auth.uid() references public.profiller on delete cascade,
  takip_edilen uuid not null references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (takip_eden, takip_edilen), check (takip_eden <> takip_edilen)
);
create index on public.takipler (takip_edilen);

create table public.bildirimler (
  id uuid primary key default gen_random_uuid(),
  kime uuid not null references public.profiller on delete cascade,
  kimden uuid not null references public.profiller on delete cascade,
  tur text not null check (tur in ('takip', 'paylasim', 'begeni', 'yorum', 'yanit', 'yorum_begeni')),
  paylasim uuid references public.paylasimlar on delete cascade,
  yorum uuid references public.yorumlar on delete cascade,
  okundu boolean not null default false,
  olusturma timestamptz not null default now()
);
create index on public.bildirimler (kime, olusturma desc);
create index on public.bildirimler (kimden);
create index on public.bildirimler (paylasim);
create index on public.bildirimler (yorum);

-- Bildirimleri ve takip sayılarını veritabanı kendisi yazar
create function private.haber() returns trigger
language plpgsql security definer set search_path = '' as $$
declare alan uuid; ust_kisi uuid; p uuid;
begin
  if tg_table_name = 'takipler' then
    if tg_op = 'INSERT' then
      update public.profiller set takip = takip + 1 where id = new.takip_eden;
      update public.profiller set takipci = takipci + 1 where id = new.takip_edilen;
      insert into public.bildirimler (kime, kimden, tur) values (new.takip_edilen, new.takip_eden, 'takip');
    else
      update public.profiller set takip = takip - 1 where id = old.takip_eden;
      update public.profiller set takipci = takipci - 1 where id = old.takip_edilen;
      delete from public.bildirimler where kime = old.takip_edilen and kimden = old.takip_eden and tur = 'takip';
    end if;
  elsif tg_table_name = 'paylasimlar' then
    insert into public.bildirimler (kime, kimden, tur, paylasim)
      select takip_eden, new.sahip, 'paylasim', new.id from public.takipler where takip_edilen = new.sahip;
  elsif tg_table_name = 'begeniler' then
    if tg_op = 'INSERT' then
      select sahip into alan from public.paylasimlar where id = new.paylasim;
      if alan <> new.kisi then
        insert into public.bildirimler (kime, kimden, tur, paylasim) values (alan, new.kisi, 'begeni', new.paylasim);
      end if;
    else
      delete from public.bildirimler where kimden = old.kisi and paylasim = old.paylasim and tur = 'begeni';
    end if;
  elsif tg_table_name = 'yorumlar' then
    select sahip into alan from public.paylasimlar where id = new.paylasim;
    select kisi into ust_kisi from public.yorumlar where id = new.ust;
    if ust_kisi <> new.kisi then
      insert into public.bildirimler (kime, kimden, tur, paylasim, yorum) values (ust_kisi, new.kisi, 'yanit', new.paylasim, new.id);
    end if;
    if alan <> new.kisi and alan is distinct from ust_kisi then
      insert into public.bildirimler (kime, kimden, tur, paylasim, yorum) values (alan, new.kisi, 'yorum', new.paylasim, new.id);
    end if;
  elsif tg_table_name = 'yorum_begenileri' then
    if tg_op = 'INSERT' then
      select kisi, paylasim into alan, p from public.yorumlar where id = new.yorum;
      if alan <> new.kisi then
        insert into public.bildirimler (kime, kimden, tur, paylasim, yorum) values (alan, new.kisi, 'yorum_begeni', p, new.yorum);
      end if;
    else
      delete from public.bildirimler where kimden = old.kisi and yorum = old.yorum and tur = 'yorum_begeni';
    end if;
  elsif tg_table_name = 'engeller' then
    delete from public.takipler where (takip_eden, takip_edilen) in
      ((new.engelleyen, new.engellenen), (new.engellenen, new.engelleyen));
  end if;
  return null;
end $$;
create trigger haber after insert or delete on public.takipler for each row execute function private.haber();
create trigger haber after insert on public.paylasimlar for each row execute function private.haber();
create trigger haber after insert or delete on public.begeniler for each row execute function private.haber();
create trigger haber after insert on public.yorumlar for each row execute function private.haber();
create trigger haber after insert or delete on public.yorum_begenileri for each row execute function private.haber();
create trigger haber after insert on public.engeller for each row execute function private.haber();

-- İzinler
alter table public.takipler enable row level security;
alter table public.bildirimler enable row level security;
revoke all on public.takipler, public.bildirimler from anon, authenticated;
grant select, delete on public.takipler to authenticated;
grant insert (takip_edilen) on public.takipler to authenticated;
grant select on public.bildirimler to authenticated;
grant update (okundu) on public.bildirimler to authenticated;
create policy "kendi takipleri" on public.takipler for select to authenticated using (takip_eden = (select auth.uid()));
create policy "takip eder" on public.takipler for insert to authenticated
  with check (takip_eden = (select auth.uid()) and (select private.uye_mi())
    and takip_edilen <> all ((select private.gizliler())::uuid[]));
create policy "takibi birakir" on public.takipler for delete to authenticated using (takip_eden = (select auth.uid()));
create policy "kendi bildirimleri" on public.bildirimler for select to authenticated
  using (kime = (select auth.uid()) and kimden <> all ((select private.gizliler())::uuid[]));
create policy "okundu yapar" on public.bildirimler for update to authenticated
  using (kime = (select auth.uid())) with check (kime = (select auth.uid()));

-- Beğendikleri, sahibi izin verdiyse başkalarına da görünür
alter policy "kendi begenileri" on public.begeniler
  using (kisi = (select auth.uid())
    or exists (select 1 from public.profiller p where p.id = kisi and p.begeni_acik));

-- Arama
create index on public.paylasimlar using gin (etiketler);
create function public.etiket_ara(p_q text) returns table (etiket text, adet bigint)
language sql stable set search_path = '' as $$
  select e, count(*) from public.paylasimlar, unnest(etiketler) e
  where strpos(e, p_q) > 0 group by e order by 2 desc, 1 limit 8
$$;
create function public.begeni_toplam(p_kisi uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(begeni), 0) from public.paylasimlar where sahip = p_kisi
$$;

revoke all on function public.etiket_ara, public.begeni_toplam from public, anon, authenticated;
grant execute on function public.etiket_ara, public.begeni_toplam to authenticated;

select 'Takip, arama ve bildirim hazır' as sonuc;

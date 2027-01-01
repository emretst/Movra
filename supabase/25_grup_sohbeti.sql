-- Movra 25: grup sohbeti (en fazla 30 kişi)
create table public.gruplar (
  id uuid primary key default gen_random_uuid(),
  ad text not null check (char_length(btrim(ad)) between 1 and 40),
  kuran uuid references public.profiller on delete set null,
  olusturma timestamptz not null default now()
);
create index on public.gruplar (kuran);
create table public.grup_uyeleri (
  grup uuid not null references public.gruplar on delete cascade,
  kisi uuid not null references public.profiller on delete cascade,
  yonetici boolean not null default false,
  sessiz boolean not null default false,
  katilma timestamptz not null default now(),
  okunan timestamptz,
  primary key (grup, kisi)
);
create index on public.grup_uyeleri (kisi);
create table public.grup_mesajlari (
  id uuid primary key default gen_random_uuid(),
  grup uuid not null references public.gruplar on delete cascade,
  gonderen uuid not null default auth.uid() references public.profiller on delete cascade,
  metin text not null check (char_length(btrim(metin)) between 1 and 1000),
  foto text unique check (foto ~ ('^' || gonderen::text || '/[^/]{1,80}$')),
  ses text unique check (ses ~ ('^' || gonderen::text || '/[^/]{1,80}$')),
  ses_sure smallint check (ses_sure between 1 and 120),
  olusturma timestamptz not null default now(),
  constraint grup_mesaj_eki check ((ses is null) = (ses_sure is null) and (ses is null or foto is null))
);
create index on public.grup_mesajlari (grup, olusturma desc);
create index on public.grup_mesajlari (gonderen);
-- Kendi isteğiyle ayrılan kişi aynı gruba tekrar eklenemez
create table private.grup_ayrilan (
  grup uuid references public.gruplar on delete cascade,
  kisi uuid references public.profiller on delete cascade,
  primary key (grup, kisi)
);
create index on private.grup_ayrilan (kisi);
alter table private.grup_ayrilan enable row level security;

create function private.gruplarim() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(grup), '{}') from public.grup_uyeleri where kisi = auth.uid()
$$;
-- Gruba sonradan giren, girmeden önceki mesajları görmez
create function private.grup_gorur(p_grup uuid, p_zaman timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grup_uyeleri where grup = p_grup and kisi = auth.uid() and katilma <= p_zaman)
$$;

alter table public.gruplar enable row level security;
alter table public.grup_uyeleri enable row level security;
alter table public.grup_mesajlari enable row level security;
revoke all on public.gruplar, public.grup_uyeleri, public.grup_mesajlari from anon, authenticated;
grant select on public.gruplar to authenticated;
grant select (grup, kisi, yonetici, katilma) on public.grup_uyeleri to authenticated;
grant select, delete on public.grup_mesajlari to authenticated;
grant insert (grup, metin, foto, ses, ses_sure) on public.grup_mesajlari to authenticated;
create policy "grubu uyesi gorur" on public.gruplar for select to authenticated
  using (id = any ((select private.gruplarim())::uuid[]));
create policy "uyeleri uyesi gorur" on public.grup_uyeleri for select to authenticated
  using (grup = any ((select private.gruplarim())::uuid[]) and kisi <> all ((select private.gizliler())::uuid[]));
-- Engellenen kişiyle aynı grupta olsalar da birbirlerinin mesajını görmezler
create policy "grup mesaji gorur" on public.grup_mesajlari for select to authenticated
  using (private.grup_gorur(grup, olusturma) and gonderen <> all ((select private.gizliler())::uuid[]));
create policy "grup mesaji yazar" on public.grup_mesajlari for insert to authenticated
  with check (gonderen = (select auth.uid()) and grup = any ((select private.gruplarim())::uuid[]));
create policy "grup mesajini siler" on public.grup_mesajlari for delete to authenticated
  using (gonderen = (select auth.uid()));

alter policy "mesaj dosyasi gor" on storage.objects
  using (bucket_id = 'mesaj' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.mesajlar m where m.foto = name or m.ses = name)
    or exists (select 1 from public.grup_mesajlari m where m.foto = name or m.ses = name)));

-- Kişi ekleme: yalnız ekleyenle birbirini takip edenler
create function private.grup_doldur(p_grup uuid, p_kisiler uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  perform 1 from public.gruplar where id = p_grup for update;
  foreach k in array coalesce(p_kisiler, '{}') loop
    if k is null or not private.karsilikli(k) then raise exception 'arkadas_degil'; end if;
    if exists (select 1 from private.grup_ayrilan where grup = p_grup and kisi = k) then raise exception 'ayrilmis'; end if;
    insert into public.grup_uyeleri (grup, kisi) values (p_grup, k) on conflict do nothing;
  end loop;
  if (select count(*) from public.grup_uyeleri where grup = p_grup) > 30 then raise exception 'grup_dolu'; end if;
end $$;
revoke all on function private.grup_doldur from public, anon, authenticated;

create function public.grup_kur(p_ad text, p_kisiler uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if not private.uye_mi() then raise exception 'giris_gerekli'; end if;
  if coalesce(cardinality(p_kisiler), 0) not between 1 and 29 then raise exception 'kisi_sec'; end if;
  if (select count(*) from public.gruplar where kuran = auth.uid()) >= 20 then raise exception 'cok_grup'; end if;
  insert into public.gruplar (ad, kuran) values (btrim(p_ad), auth.uid()) returning id into g;
  insert into public.grup_uyeleri (grup, kisi, yonetici, okunan) values (g, auth.uid(), true, now());
  perform private.grup_doldur(g, p_kisiler);
  return g;
end $$;
create function public.grup_ekle(p_grup uuid, p_kisiler uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.grup_uyeleri where grup = p_grup and kisi = auth.uid() and yonetici)
    or coalesce(cardinality(p_kisiler), 0) not between 1 and 29 then raise exception 'izin_yok'; end if;
  perform private.grup_doldur(p_grup, p_kisiler);
end $$;
-- Yönetici çıkarır ya da kişi kendisi ayrılır
create function public.grup_cikar(p_grup uuid, p_kisi uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kisi is distinct from auth.uid()
    and not exists (select 1 from public.grup_uyeleri where grup = p_grup and kisi = auth.uid() and yonetici)
    then raise exception 'izin_yok'; end if;
  if not exists (select 1 from public.grup_uyeleri where grup = p_grup and kisi = p_kisi) then return; end if;
  if p_kisi = auth.uid() then insert into private.grup_ayrilan values (p_grup, p_kisi) on conflict do nothing; end if;
  delete from public.grup_uyeleri where grup = p_grup and kisi = p_kisi;
end $$;
create function public.grup_adla(p_grup uuid, p_ad text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.grup_uyeleri where grup = p_grup and kisi = auth.uid() and yonetici)
    then raise exception 'izin_yok'; end if;
  update public.gruplar set ad = btrim(p_ad) where id = p_grup;
end $$;
create function public.grup_sessiz(p_grup uuid, p_sessiz boolean) returns void
language sql security definer set search_path = '' as $$
  update public.grup_uyeleri set sessiz = p_sessiz where grup = p_grup and kisi = auth.uid()
$$;
create function public.grup_okudum(p_grup uuid) returns void
language sql security definer set search_path = '' as $$
  update public.grup_uyeleri set okunan = now() where grup = p_grup and kisi = auth.uid()
$$;

-- Mesaj kutusundaki gruplar. Yeni eklenilen grup açılana kadar 1 okunmamış sayılır
create function public.gruplarim()
returns table (grup uuid, ad text, yonetici boolean, sessiz boolean, kisi_sayisi bigint,
  metin text, kimden text, benden boolean, olusturma timestamptz, okunmamis bigint)
language sql stable security definer set search_path = '' as $$
  select g.id, g.ad, u.yonetici, u.sessiz,
    (select count(*) from public.grup_uyeleri x where x.grup = g.id and x.kisi <> all (z.g)),
    s.metin, p.kullanici_adi, s.gonderen = auth.uid(), coalesce(s.olusturma, u.katilma),
    (select count(*) from public.grup_mesajlari m where m.grup = g.id and m.gonderen <> auth.uid()
      and m.gonderen <> all (z.g) and m.olusturma >= u.katilma and (u.okunan is null or m.olusturma > u.okunan))
      + (case when u.okunan is null then 1 else 0 end)
  from public.grup_uyeleri u
  join public.gruplar g on g.id = u.grup
  cross join (select private.gizliler() as g) z
  left join lateral (select m.metin, m.gonderen, m.olusturma from public.grup_mesajlari m
    where m.grup = g.id and m.olusturma >= u.katilma and m.gonderen <> all (z.g)
    order by m.olusturma desc limit 1) s on true
  left join public.profiller p on p.id = s.gonderen
  where u.kisi = auth.uid()
$$;
revoke all on function public.grup_kur, public.grup_ekle, public.grup_cikar, public.grup_adla, public.grup_sessiz,
  public.grup_okudum, public.gruplarim from public, anon, authenticated;
grant execute on function public.grup_kur, public.grup_ekle, public.grup_cikar, public.grup_adla, public.grup_sessiz,
  public.grup_okudum, public.gruplarim to authenticated;

-- Yönetici kalmazsa en eski üye yönetici olur, kimse kalmazsa grup silinir
create function private.grup_duzen() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.gruplar where id = old.grup for update;
  if not found then return null; end if;
  if not exists (select 1 from public.grup_uyeleri where grup = old.grup) then
    delete from public.gruplar where id = old.grup;
  elsif not exists (select 1 from public.grup_uyeleri where grup = old.grup and yonetici) then
    update public.grup_uyeleri set yonetici = true where grup = old.grup and kisi =
      (select kisi from public.grup_uyeleri where grup = old.grup order by katilma, kisi limit 1);
  end if;
  return null;
end $$;
revoke all on function private.grup_duzen from public, anon, authenticated;
create trigger duzen after delete on public.grup_uyeleri for each row execute function private.grup_duzen();

-- Grup mesajı şikayeti
alter table public.sikayetler drop constraint sikayetler_tur_check;
alter table public.sikayetler add constraint sikayetler_tur_check
  check (tur in ('paylasim', 'yorum', 'kisi', 'mesaj', 'hikaye', 'grup_mesaj'));
create or replace function private.sikayet_metni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tur = 'mesaj' then
    select m.metin || coalesce(' (dosya: ' || coalesce(m.foto, m.ses) || ')', ''), m.gonderen into new.metin, new.edilen
      from public.mesajlar m where m.id = new.hedef and m.alan = new.eden;
    if not found then raise exception 'mesaj_yok'; end if;
  elsif new.tur = 'grup_mesaj' then
    select m.metin || coalesce(' (dosya: ' || coalesce(m.foto, m.ses) || ')', '') || ' [grup: ' || g.ad || ']', m.gonderen
      into new.metin, new.edilen
      from public.grup_mesajlari m join public.gruplar g on g.id = m.grup
      where m.id = new.hedef and m.gonderen <> new.eden and private.grup_gorur(m.grup, m.olusturma);
    if not found then raise exception 'mesaj_yok'; end if;
  end if;
  return new;
end $$;

-- Gruba mesaj gelince gönderici bir kez çağrılır, kime gideceğini gönderici bulur
create function private.grup_telefona() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.grup_uyeleri u join private.cihazlar c on c.kisi = u.kisi
    where u.grup = new.grup and u.kisi <> new.gonderen and not u.sessiz) then
    perform net.http_post(
      url := 'https://pezhjdiajhvkztptvjqk.supabase.co/functions/v1/bildirim',
      body := jsonb_build_object('tablo', tg_table_name, 'id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cagri', (select deger from private.ayarlar where ad = 'cagri')),
      timeout_milliseconds := 5000);
  end if;
  return null;
exception when others then return null;
end $$;
revoke all on function private.grup_telefona from public, anon, authenticated;
create trigger telefona after insert on public.grup_mesajlari for each row execute function private.grup_telefona();

select 'Grup sohbeti hazır' as sonuc;

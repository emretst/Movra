-- Movra 8: telefona bildirim
create extension if not exists pg_net with schema extensions;

-- Gizli ayarlar: çağrı anahtarı burada kendiliğinden üretilir, dışarıdan okunamaz
create table private.ayarlar (ad text primary key, deger text not null);
alter table private.ayarlar enable row level security;
insert into private.ayarlar
values ('cagri', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- Bildirim açan telefonlar (yalnızca bilinen bildirim servisleri)
create table private.cihazlar (
  adres text primary key check (char_length(adres) < 1000 and adres ~
    '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  kisi uuid not null references public.profiller on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 40),
  olusturma timestamptz not null default now()
);
alter table private.cihazlar enable row level security;
create index on private.cihazlar (kisi);

create function public.bildirim_ac(p_adres text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() then raise exception 'giris_gerekli'; end if;
  insert into private.cihazlar (adres, kisi, p256dh, auth) values (p_adres, auth.uid(), p_p256dh, p_auth)
  on conflict (adres) do update set kisi = excluded.kisi, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from private.cihazlar where kisi = auth.uid() and adres not in
    (select c.adres from private.cihazlar c where c.kisi = auth.uid() order by c.olusturma desc limit 10);
end $$;
create function public.bildirim_kapat(p_adres text) returns void
language sql security definer set search_path = '' as $$
  delete from private.cihazlar where adres = p_adres and kisi = auth.uid()
$$;
revoke all on function public.bildirim_ac, public.bildirim_kapat from public, anon, authenticated;
grant execute on function public.bildirim_ac, public.bildirim_kapat to authenticated;

-- Yeni bildirim ya da mesajda gönderici çağrılır. Sorun çıkarsa beğeni ve mesaj yine kaydedilir.
create function private.telefona() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kisi_id uuid;
begin
  if tg_table_name = 'mesajlar' then kisi_id := new.alan; else kisi_id := new.kime; end if;
  if exists (select 1 from private.cihazlar where kisi = kisi_id) then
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
create trigger telefona after insert on public.bildirimler for each row execute function private.telefona();
create trigger telefona after insert on public.mesajlar for each row execute function private.telefona();

select 'Telefon bildirimi hazır' as sonuc;

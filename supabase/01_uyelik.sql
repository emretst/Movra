-- Movra 1: üyelik ve davet kodları
create schema if not exists private;

create table private.davet_kodlari (
  kod text primary key,
  kalan int not null check (kalan >= 0)
);

create table public.profiller (
  id uuid primary key references auth.users on delete cascade,
  kullanici_adi text not null unique
    check (kullanici_adi ~ '^[a-zçğıöşü0-9._]{3,20}$'),
  tanitim text not null default '' check (char_length(tanitim) <= 100),
  begeni_acik boolean not null default false,
  olusturma timestamptz not null default now()
);

-- İzinler: sadece üyeler görür, herkes yalnız kendi profilini değiştirir
create function private.uye_mi() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiller where id = auth.uid())
$$;
grant usage on schema private to authenticated;

alter table private.davet_kodlari enable row level security;
alter table public.profiller enable row level security;
revoke all on private.davet_kodlari, public.profiller from anon, authenticated;
grant select on public.profiller to authenticated;
grant update (kullanici_adi, tanitim, begeni_acik) on public.profiller to authenticated;

create policy "uyeler gorur" on public.profiller
  for select to authenticated using ((select private.uye_mi()));
create policy "kendini degistirir" on public.profiller
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kayıt formu kodu ve adı önceden kontrol eder
create function public.kayit_kontrol(p_kod text, p_ad text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from private.davet_kodlari
      where kod = upper(trim(p_kod)) and kalan > 0) then 'kod_gecersiz'
    when exists (select 1 from public.profiller
      where kullanici_adi = p_ad) then 'ad_alinmis'
    else 'uygun' end
$$;

-- Giriş yapan kişi geçerli kodla üye olur, kodun hakkı bir azalır
create function public.uyelik_tamamla(p_kod text, p_ad text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  if private.uye_mi() then return; end if;
  update private.davet_kodlari set kalan = kalan - 1
    where kod = upper(trim(p_kod)) and kalan > 0;
  if not found then raise exception 'kod_gecersiz'; end if;
  insert into public.profiller (id, kullanici_adi) values (auth.uid(), p_ad);
exception when unique_violation then raise exception 'ad_alinmis';
end $$;

revoke all on function public.kayit_kontrol, public.uyelik_tamamla from public, anon, authenticated;
grant execute on function public.kayit_kontrol to anon, authenticated;
grant execute on function public.uyelik_tamamla to authenticated;

-- 10 kişilik rastgele davet kodu
insert into private.davet_kodlari
values (upper(substr(md5(gen_random_uuid()::text), 1, 12)), 10)
returning kod as davet_kodun, kalan as kac_kisilik;

-- Movra 19: açık oturumlar ve sorun bildirme
-- Kendi oturumların; internet adresi gösterilmez
create function public.oturumlarim() returns table (id uuid, cihaz text, son timestamptz, bu boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, left(s.user_agent, 300), coalesce(s.refreshed_at at time zone 'UTC', s.created_at),
    s.id::text = coalesce(auth.jwt() ->> 'session_id', '')
  from auth.sessions s where s.user_id = auth.uid() order by 4 desc, 3 desc limit 30
$$;
create function public.oturum_kapat(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where id = p_id and user_id = auth.uid()
$$;

-- Sorun bildirimleri: yalnız yazılır, uygulamadan okunmaz. Günde en fazla 10
create table private.geri_bildirim (
  id bigint generated always as identity primary key,
  kisi uuid references public.profiller on delete cascade,
  metin text not null check (char_length(btrim(metin)) between 5 and 1000),
  surum text check (char_length(surum) <= 20),
  cihaz text check (char_length(cihaz) <= 300),
  olusturma timestamptz not null default now()
);
create index on private.geri_bildirim (kisi, olusturma);
alter table private.geri_bildirim enable row level security;
create function public.sorun_bildir(p_metin text, p_surum text, p_cihaz text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() then raise exception 'giris_gerekli'; end if;
  if (select count(*) from private.geri_bildirim where kisi = auth.uid() and olusturma > now() - interval '1 day') >= 10
    then raise exception 'cok_fazla'; end if;
  insert into private.geri_bildirim (kisi, metin, surum, cihaz)
    values (auth.uid(), btrim(p_metin), left(p_surum, 20), left(p_cihaz, 300));
end $$;
revoke all on function public.oturumlarim, public.oturum_kapat, public.sorun_bildir from public, anon, authenticated;
grant execute on function public.oturumlarim, public.oturum_kapat, public.sorun_bildir to authenticated;

select 'Ayarlar hazır' as sonuc;

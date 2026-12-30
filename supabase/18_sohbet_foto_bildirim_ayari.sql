-- Movra 18: sohbette fotoğraf ve telefon bildirimi ayarları
alter table public.mesajlar add column foto text unique
  check (foto ~ ('^' || gonderen::text || '/[^/]{1,80}$'));
grant insert (foto) on public.mesajlar to authenticated;

-- Fotoğraf dosyasını yalnız gönderen ve mesajı görebilen kişi açar
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mesaj', 'mesaj', false, 5242880, array['image/jpeg']);
create policy "mesaj dosyasi gor" on storage.objects for select to authenticated
  using (bucket_id = 'mesaj' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.mesajlar m where m.foto = name)));
create policy "mesaj dosyasi yukle" on storage.objects for insert to authenticated
  with check (bucket_id = 'mesaj' and (select private.uye_mi())
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "mesaj dosyasi sil" on storage.objects for delete to authenticated
  using (bucket_id = 'mesaj' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Fotoğraflı mesaj şikayet edilince dosyanın yeri de yazılır
create or replace function private.sikayet_metni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tur = 'mesaj' then
    select m.metin || coalesce(' (dosya: ' || m.foto || ')', ''), m.gonderen into new.metin, new.edilen
      from public.mesajlar m where m.id = new.hedef and m.alan = new.eden;
    if not found then raise exception 'mesaj_yok'; end if;
  end if;
  return new;
end $$;

-- Hangi bildirimler telefona gelmesin
create table public.bildirim_ayar (
  kisi uuid primary key references public.profiller on delete cascade,
  kapali text[] not null default '{}' check (array_position(kapali, null) is null and kapali <@ array[
    'mesaj', 'takip', 'istek', 'kabul', 'begeni', 'yorum_begeni', 'yorum', 'yanit', 'bahset', 'paylasim'])
);
alter table public.bildirim_ayar enable row level security;
revoke all on public.bildirim_ayar from anon, authenticated;
grant select on public.bildirim_ayar to authenticated;
create policy "kendi ayari" on public.bildirim_ayar for select to authenticated using (kisi = (select auth.uid()));
create function public.bildirim_ayarla(p_kapali text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() then raise exception 'giris_gerekli'; end if;
  insert into public.bildirim_ayar values (auth.uid(), p_kapali)
  on conflict (kisi) do update set kapali = excluded.kapali;
end $$;
revoke all on function public.bildirim_ayarla from public, anon, authenticated;
grant execute on function public.bildirim_ayarla to authenticated;

create or replace function private.telefona() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kisi_id uuid; t text;
begin
  if tg_table_name = 'mesajlar' then kisi_id := new.alan; t := 'mesaj'; else kisi_id := new.kime; t := new.tur; end if;
  if exists (select 1 from private.cihazlar where kisi = kisi_id)
    and not exists (select 1 from public.bildirim_ayar where kisi = kisi_id and t = any (kapali)) then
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

select 'Sohbet fotoğrafı hazır' as sonuc;

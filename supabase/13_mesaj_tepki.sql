-- Movra 13: mesajlara tepki ve yeni telefon bildirimleri
alter table public.mesajlar
  add column tepki_g text check (tepki_g in ('❤️', '😂', '😮', '😢', '👍', '🔥')),
  add column tepki_a text check (tepki_a in ('❤️', '😂', '😮', '😢', '👍', '🔥'));

-- Yalnız yazışan iki kişi tepki verir: gönderenin tepkisi tepki_g, alanınki tepki_a. Boş gönderince kaldırır
create function public.mesaj_tepki(p_mesaj uuid, p_tepki text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.mesajlar set
    tepki_g = case when gonderen = auth.uid() then p_tepki else tepki_g end,
    tepki_a = case when alan = auth.uid() then p_tepki else tepki_a end
  where id = p_mesaj and auth.uid() in (gonderen, alan)
    and private.karsilikli(case when gonderen = auth.uid() then alan else gonderen end);
  if not found then raise exception 'izin_yok'; end if;
end $$;
revoke all on function public.mesaj_tepki from public, anon, authenticated;
grant execute on function public.mesaj_tepki to authenticated;

-- Takip isteği, isteğin kabulü ve @isim artık telefona da gider
create or replace trigger telefona after insert on public.bildirimler for each row execute function private.telefona();

select 'Tepkiler hazır' as sonuc;

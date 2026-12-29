-- Movra 11: birden fazla fotoğraflı paylaşım ve yorum sabitleme
-- ekler: ilk fotoğraftan sonrakiler (en fazla 9), hepsi paylaşanın kendi klasöründe
alter table public.paylasimlar add column ekler text[] not null default '{}' check (
  cardinality(ekler) <= 9 and array_position(ekler, null) is null
  and (cardinality(ekler) = 0 or tur = 'foto'
    and array_to_string(ekler, '|') ~ ('^(' || sahip::text || '/[^|/]{1,80}([|]|$))+$')));
grant insert (ekler) on public.paylasimlar to authenticated;

-- Sabit yorum silinirse sabitleme de kalkar
alter table public.paylasimlar add column sabit uuid references public.yorumlar on delete set null;
create index on public.paylasimlar (sabit) where sabit is not null;

-- Yalnız paylaşımın sahibi, kendi paylaşımındaki bir ana yorumu sabitler. Boş gönderince kaldırır
create function public.yorum_sabitle(p_paylasim uuid, p_yorum uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.paylasimlar set sabit = p_yorum
  where id = p_paylasim and sahip = auth.uid() and private.uye_mi()
    and (p_yorum is null or exists (select 1 from public.yorumlar y
      where y.id = p_yorum and y.paylasim = p_paylasim and y.ust is null and y.kisi <> all (private.gizliler())));
  if not found then raise exception 'izin_yok'; end if;
end $$;
revoke all on function public.yorum_sabitle from public, anon, authenticated;
grant execute on function public.yorum_sabitle to authenticated;

select 'Fotoğraflar ve sabitleme hazır' as sonuc;

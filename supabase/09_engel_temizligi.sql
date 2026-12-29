-- Movra 9: engelleyince iki kişinin birbirindeki beğeni ve yorumları silinir
create function private.aradakileri_sil(p_a uuid, p_b uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.yorum_begenileri b using public.yorumlar y
    where y.id = b.yorum and (b.kisi, y.kisi) in ((p_a, p_b), (p_b, p_a));
  delete from public.begeniler b using public.paylasimlar p
    where p.id = b.paylasim and (b.kisi, p.sahip) in ((p_a, p_b), (p_b, p_a));
  delete from public.yorumlar y using public.paylasimlar p
    where p.id = y.paylasim and (y.kisi, p.sahip) in ((p_a, p_b), (p_b, p_a));
$$;
revoke all on function private.aradakileri_sil from public, anon, authenticated;

create function private.engel_temizle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.aradakileri_sil(new.engelleyen, new.engellenen);
  return null;
end $$;
create trigger temizle after insert on public.engeller for each row execute function private.engel_temizle();

-- Daha önce engellenmiş kişiler için de bir kez uygulanır
do $$ declare e record; begin
  for e in select engelleyen, engellenen from public.engeller loop
    perform private.aradakileri_sil(e.engelleyen, e.engellenen);
  end loop;
end $$;

select 'Engel temizliği hazır' as sonuc;

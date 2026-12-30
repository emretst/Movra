-- Movra 16: paylaşan kişi için istatistikler
-- Bundan sonraki izlemelerin tarihi tutulur, öncekilerin tarihi bilinmediği için boş kalır
alter table private.izlemeler add column olusturma timestamptz;
alter table private.izlemeler alter column olusturma set default now();
create index on private.izlemeler (paylasim, olusturma);

-- Günlük sayılar (Türkiye saatiyle) ve bir önceki aynı uzunluktaki dönemin toplamı.
-- Yalnız kendi paylaşımların; kimin izlediği hiçbir zaman gösterilmez
create function public.istatistik(p_gun int, p_paylasim uuid default null) returns json
language plpgsql stable security definer set search_path = '' as $$
declare bugun date := (now() at time zone 'Europe/Istanbul')::date; ilk date; sonuc json;
begin
  if not private.uye_mi() or p_gun is null or p_gun not in (7, 28) then raise exception 'izin_yok'; end if;
  if p_paylasim is not null and not exists
    (select 1 from public.paylasimlar where id = p_paylasim and sahip = auth.uid()) then raise exception 'izin_yok'; end if;
  ilk := bugun - p_gun + 1;
  with benim as materialized (
    select id from public.paylasimlar where sahip = auth.uid() and (p_paylasim is null or id = p_paylasim)
  ), olay as (
    select 'i' as tur, x.olusturma from private.izlemeler x join benim on benim.id = x.paylasim
    union all select 'b', x.olusturma from public.begeniler x join benim on benim.id = x.paylasim
    union all select 'y', x.olusturma from public.yorumlar x join benim on benim.id = x.paylasim
    union all select 'k', x.olusturma from public.kaydedilenler x join benim on benim.id = x.paylasim
    union all select 't', x.olusturma from public.takipler x where p_paylasim is null and x.takip_edilen = auth.uid()
  ), g as materialized (
    select tur, (olusturma at time zone 'Europe/Istanbul')::date as gun, count(*) as n from olay
    where olusturma >= (ilk - p_gun)::timestamp at time zone 'Europe/Istanbul' group by 1, 2
  )
  select json_build_object(
    'gunler', (select json_agg(json_build_object('g', d::date,
        'i', coalesce((select n from g where tur = 'i' and gun = d::date), 0),
        'b', coalesce((select n from g where tur = 'b' and gun = d::date), 0),
        'y', coalesce((select n from g where tur = 'y' and gun = d::date), 0),
        'k', coalesce((select n from g where tur = 'k' and gun = d::date), 0),
        't', coalesce((select n from g where tur = 't' and gun = d::date), 0)) order by d)
      from generate_series(ilk::timestamp, bugun::timestamp, interval '1 day') d),
    'onceki', (select json_object_agg(t, coalesce((select sum(n) from g where tur = t and gun < ilk), 0))
      from unnest(array['i', 'b', 'y', 'k', 't']) t)
  ) into sonuc;
  return sonuc;
end $$;
revoke all on function public.istatistik from public, anon, authenticated;
grant execute on function public.istatistik to authenticated;

select 'İstatistikler hazır' as sonuc;

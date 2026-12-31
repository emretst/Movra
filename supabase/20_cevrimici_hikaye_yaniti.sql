-- Movra 20: çevrimiçi görünme ve hikayeye yanıt
create table public.cevrimici (
  kisi uuid primary key references public.profiller on delete cascade,
  goster boolean not null default true,
  son timestamptz
);
alter table public.cevrimici enable row level security;
revoke all on public.cevrimici from anon, authenticated;
grant select on public.cevrimici to authenticated;
create policy "kendi durumu" on public.cevrimici for select to authenticated using (kisi = (select auth.uid()));

-- Uygulama açıkken dakikada bir çağrılır. Kapatan kişinin zamanı hiç yazılmaz
create function public.buradayim() returns void
language sql security definer set search_path = '' as $$
  insert into public.cevrimici (kisi, son) select auth.uid(), now() where private.uye_mi()
  on conflict (kisi) do update set son = now() where public.cevrimici.goster
$$;
create function public.cevrimici_goster(p_goster boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() or p_goster is null then raise exception 'giris_gerekli'; end if;
  insert into public.cevrimici values (auth.uid(), p_goster, case when p_goster then now() end)
  on conflict (kisi) do update set goster = excluded.goster, son = excluded.son;
end $$;
-- Yalnız birbirini takip edenler görür. Kendini gizleyen başkalarını da göremez
create function public.son_gorulme() returns table (kisi uuid, son timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.kisi, c.son from public.cevrimici c
  join public.takipler a on a.takip_eden = auth.uid() and a.takip_edilen = c.kisi
  join public.takipler b on b.takip_eden = c.kisi and b.takip_edilen = auth.uid()
  where c.goster and c.son is not null and private.uye_mi()
    and not exists (select 1 from public.cevrimici x where x.kisi = auth.uid() and not x.goster)
$$;
revoke all on function public.buradayim, public.cevrimici_goster, public.son_gorulme from public, anon, authenticated;
grant execute on function public.buradayim, public.cevrimici_goster, public.son_gorulme to authenticated;

-- Hangi hikayeye yanıt olduğu. Hikaye silinse de mesaj "yanıt" olarak kalsın diye bağ kurulmaz
alter table public.mesajlar add column hikaye uuid;
grant insert (hikaye) on public.mesajlar to authenticated;
alter policy "mesaj yazar" on public.mesajlar
  with check (gonderen = (select auth.uid()) and private.karsilikli(alan)
    and (paylasim is null or exists (select 1 from public.paylasimlar p where p.id = paylasim))
    and (hikaye is null or exists (select 1 from public.hikayeler h where h.id = hikaye and h.sahip = alan)));

select 'Çevrimiçi hazır' as sonuc;

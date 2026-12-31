-- Movra 23: çalma listeleri ve profile sabitleme
alter table public.paylasimlar add column profil_sabit timestamptz;
create function public.profil_sabitle(p_paylasim uuid, p_sabit boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.uye_mi() or p_sabit is null then raise exception 'giris_gerekli'; end if;
  perform 1 from public.profiller where id = auth.uid() for update; -- aynı anda iki istek sınırı aşmasın
  if p_sabit and (select count(*) from public.paylasimlar
    where sahip = auth.uid() and profil_sabit is not null and id <> p_paylasim) >= 3 then raise exception 'sabit_dolu'; end if;
  update public.paylasimlar set profil_sabit = case when p_sabit then now() end
    where id = p_paylasim and sahip = auth.uid() and planli is null;
  if not found then raise exception 'izin_yok'; end if;
end $$;
revoke all on function public.profil_sabitle from public, anon, authenticated;
grant execute on function public.profil_sabitle to authenticated;

create table public.listeler (
  id uuid primary key default gen_random_uuid(),
  sahip uuid not null default auth.uid() references public.profiller on delete cascade,
  ad text not null check (char_length(btrim(ad)) between 1 and 40),
  olusturma timestamptz not null default now()
);
create index on public.listeler (sahip, olusturma);
create table public.liste_ogeleri (
  liste uuid not null references public.listeler on delete cascade,
  paylasim uuid not null references public.paylasimlar on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (liste, paylasim)
);
create index on public.liste_ogeleri (paylasim);
create function private.liste_yeri_var() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 20 from public.listeler where sahip = auth.uid()
$$;

alter table public.listeler enable row level security;
alter table public.liste_ogeleri enable row level security;
revoke all on public.listeler, public.liste_ogeleri from anon, authenticated;
grant select, delete on public.listeler, public.liste_ogeleri to authenticated;
grant insert (ad), update (ad) on public.listeler to authenticated;
grant insert (liste, paylasim) on public.liste_ogeleri to authenticated;
create policy "listeleri gorur" on public.listeler for select to authenticated
  using ((select private.uye_mi()) and sahip <> all ((select private.gizliler())::uuid[])
    and sahip <> all ((select private.kapali())::uuid[]));
create policy "liste acar" on public.listeler for insert to authenticated
  with check (sahip = (select auth.uid()) and (select private.uye_mi()) and private.liste_yeri_var());
create policy "liste adini degistirir" on public.listeler for update to authenticated
  using (sahip = (select auth.uid())) with check (sahip = (select auth.uid()));
create policy "listesini siler" on public.listeler for delete to authenticated using (sahip = (select auth.uid()));
-- Listeyi görebilen içindekileri görür; planlanan paylaşım yayına girene kadar başkasına görünmez
create policy "ogeleri gorur" on public.liste_ogeleri for select to authenticated
  using (exists (select 1 from public.listeler l where l.id = liste)
    and exists (select 1 from public.paylasimlar p where p.id = paylasim));
create policy "kendi paylasimini ekler" on public.liste_ogeleri for insert to authenticated
  with check (exists (select 1 from public.listeler l where l.id = liste and l.sahip = (select auth.uid()))
    and exists (select 1 from public.paylasimlar p where p.id = paylasim and p.sahip = (select auth.uid())));
create policy "listeden cikarir" on public.liste_ogeleri for delete to authenticated
  using (exists (select 1 from public.listeler l where l.id = liste and l.sahip = (select auth.uid())));

select 'Listeler hazır' as sonuc;

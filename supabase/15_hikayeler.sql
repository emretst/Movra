-- Movra 15: 24 saat sonra kaybolan hikayeler
create table public.hikayeler (
  id uuid primary key default gen_random_uuid(),
  sahip uuid not null default auth.uid() references public.profiller on delete cascade,
  tur text not null check (tur in ('video', 'foto')),
  yol text not null unique check (yol ~ ('^' || sahip::text || '/[^/]{1,80}$')),
  olusturma timestamptz not null default now()
);
create index on public.hikayeler (sahip, olusturma);
create index on public.hikayeler (olusturma);

create function private.takip_ettiklerim() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(takip_edilen), '{}') from public.takipler where takip_eden = auth.uid()
$$;
-- Aynı anda en fazla 20 hikaye
create function private.hikaye_yeri_var() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 20 from public.hikayeler where sahip = auth.uid() and olusturma > now() - interval '24 hours'
$$;

-- Hikayeyi 24 saat boyunca yalnız takipçiler görür. Sahibi süresi dolanı da görür ki uygulama silebilsin
alter table public.hikayeler enable row level security;
revoke all on public.hikayeler from anon, authenticated;
grant select, delete on public.hikayeler to authenticated;
grant insert (tur, yol) on public.hikayeler to authenticated;
create policy "takipciler gorur" on public.hikayeler for select to authenticated
  using (sahip = (select auth.uid()) or ((select private.uye_mi()) and olusturma > now() - interval '24 hours'
    and sahip = any ((select private.takip_ettiklerim())::uuid[]) and sahip <> all ((select private.gizliler())::uuid[])));
create policy "hikaye ekler" on public.hikayeler for insert to authenticated
  with check (sahip = (select auth.uid()) and (select private.uye_mi()) and private.hikaye_yeri_var());
create policy "hikayesini siler" on public.hikayeler for delete to authenticated using (sahip = (select auth.uid()));

-- Kim baktı: yalnız hikayenin sahibi ve bakanın kendisi görür
create table public.hikaye_bakanlar (
  hikaye uuid not null references public.hikayeler on delete cascade,
  kisi uuid not null default auth.uid() references public.profiller on delete cascade,
  olusturma timestamptz not null default now(),
  primary key (hikaye, kisi)
);
create index on public.hikaye_bakanlar (kisi);
alter table public.hikaye_bakanlar enable row level security;
revoke all on public.hikaye_bakanlar from anon, authenticated;
grant select on public.hikaye_bakanlar to authenticated;
grant insert (hikaye) on public.hikaye_bakanlar to authenticated;
create policy "bakanlari gorur" on public.hikaye_bakanlar for select to authenticated
  using (kisi = (select auth.uid()) or (kisi <> all ((select private.gizliler())::uuid[])
    and exists (select 1 from public.hikayeler h where h.id = hikaye and h.sahip = (select auth.uid()))));
create policy "bakti" on public.hikaye_bakanlar for insert to authenticated
  with check (kisi = (select auth.uid())
    and exists (select 1 from public.hikayeler h where h.id = hikaye and h.sahip <> (select auth.uid())));

-- Dosyalar ayrı yerde: yalnız görebildiğin hikayenin dosyası açılır
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hikaye', 'hikaye', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg']);
create policy "hikaye dosyasi gor" on storage.objects for select to authenticated
  using (bucket_id = 'hikaye' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.hikayeler h where h.yol = name)));
create policy "hikaye dosyasi yukle" on storage.objects for insert to authenticated
  with check (bucket_id = 'hikaye' and (select private.uye_mi())
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "hikaye dosyasi sil" on storage.objects for delete to authenticated
  using (bucket_id = 'hikaye' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Hikaye şikayeti: hikaye kaybolsa da kimin olduğu listede kalır
alter table public.sikayetler drop constraint sikayetler_tur_check;
alter table public.sikayetler add constraint sikayetler_tur_check
  check (tur in ('paylasim', 'yorum', 'kisi', 'mesaj', 'hikaye'));
create function private.hikaye_sikayeti() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select h.sahip, 'Hikaye dosyası: ' || h.yol into new.edilen, new.metin from public.hikayeler h
    where h.id = new.hedef and h.sahip = any (private.takip_ettiklerim());
  if not found then raise exception 'hikaye_yok'; end if;
  return new;
end $$;
revoke all on function private.hikaye_sikayeti from public, anon, authenticated;
create trigger metin_hikaye before insert on public.sikayetler for each row
  when (new.tur = 'hikaye') execute function private.hikaye_sikayeti();

select 'Hikayeler hazır' as sonuc;

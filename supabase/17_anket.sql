-- Movra 17: paylaşıma anket ekleme
create function private.anket_uygun(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(p) between 2 and 4 and array_ndims(p) = 1
    and not exists (select 1 from unnest(p) x where x is null or char_length(btrim(x)) not between 1 and 40)
$$;
alter table public.paylasimlar
  add column anket_soru text,
  add column anket text[],
  add column anket_oy int[] not null default '{0,0,0,0}',
  add constraint anket_kurali check ((anket is null and anket_soru is null)
    or (anket is not null and anket_soru is not null and char_length(btrim(anket_soru)) between 1 and 80 and private.anket_uygun(anket)));
grant insert (anket_soru, anket) on public.paylasimlar to authenticated;

-- Oylar: herkes yalnız kendi oyunu görür, toplamlar paylaşımda durur
create table public.anket_oylar (
  paylasim uuid not null references public.paylasimlar on delete cascade,
  kisi uuid not null references public.profiller on delete cascade,
  secim smallint not null check (secim between 1 and 4),
  olusturma timestamptz not null default now(),
  primary key (paylasim, kisi)
);
create index on public.anket_oylar (kisi);
alter table public.anket_oylar enable row level security;
revoke all on public.anket_oylar from anon, authenticated;
grant select on public.anket_oylar to authenticated;
create policy "kendi oyu" on public.anket_oylar for select to authenticated using (kisi = (select auth.uid()));

create function private.anket_say() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'engeller' then -- engellenince birbirlerinin anketindeki oyları da silinir
    delete from public.anket_oylar o using public.paylasimlar p where p.id = o.paylasim
      and (p.sahip, o.kisi) in ((new.engelleyen, new.engellenen), (new.engellenen, new.engelleyen));
  elsif tg_op = 'INSERT' then
    update public.paylasimlar set anket_oy[new.secim] = anket_oy[new.secim] + 1 where id = new.paylasim;
  else
    update public.paylasimlar set anket_oy[old.secim] = greatest(anket_oy[old.secim] - 1, 0) where id = old.paylasim;
  end if;
  return null;
end $$;
revoke all on function private.anket_say from public, anon, authenticated;
create trigger anket_say after insert or delete on public.anket_oylar for each row execute function private.anket_say();
create trigger anket_say after insert on public.engeller for each row execute function private.anket_say();

-- Oy verir, güncel sayıları döndürür. Herkes bir kez oy verir, sonradan değişmez
create function public.oy_ver(p_paylasim uuid, p_secim int) returns json
language plpgsql security definer set search_path = '' as $$
declare a text[];
begin
  if private.uye_mi() then select anket into a from public.paylasimlar
    where id = p_paylasim and sahip <> all (private.gizliler() || private.kapali()); end if;
  if a is null or p_secim is null or p_secim not between 1 and cardinality(a) then raise exception 'izin_yok'; end if;
  insert into public.anket_oylar (paylasim, kisi, secim) values (p_paylasim, auth.uid(), p_secim) on conflict do nothing;
  return (select json_build_object('oy', p.anket_oy, 'secim', o.secim) from public.paylasimlar p
    join public.anket_oylar o on o.paylasim = p.id and o.kisi = auth.uid() where p.id = p_paylasim);
end $$;
revoke all on function public.oy_ver from public, anon, authenticated;
grant execute on function public.oy_ver to authenticated;

select 'Anket hazır' as sonuc;

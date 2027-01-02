-- Movra 26: grup mesajına tepki ve gruba paylaşım gönderme
alter table public.grup_mesajlari add column paylasim uuid references public.paylasimlar on delete set null;
create index on public.grup_mesajlari (paylasim);
grant insert (paylasim) on public.grup_mesajlari to authenticated;
alter policy "grup mesaji yazar" on public.grup_mesajlari
  with check (gonderen = (select auth.uid()) and grup = any ((select private.gruplarim())::uuid[])
    and (paylasim is null or exists (select 1 from public.paylasimlar p where p.id = paylasim)));

-- Kaldırılan tepki boş (null) olarak durur
create table public.grup_tepkileri (
  mesaj uuid not null references public.grup_mesajlari on delete cascade,
  kisi uuid not null references public.profiller on delete cascade,
  tepki text check (tepki in ('❤️', '😂', '😮', '😢', '👍', '🔥')),
  primary key (mesaj, kisi)
);
create index on public.grup_tepkileri (kisi);
alter table public.grup_tepkileri enable row level security;
revoke all on public.grup_tepkileri from anon, authenticated;
grant select on public.grup_tepkileri to authenticated;
-- Mesajı gören tepkilerini de görür, engellilerinki hariç
create policy "grup tepkisi gorur" on public.grup_tepkileri for select to authenticated
  using (tepki is not null and kisi <> all ((select private.gizliler())::uuid[])
    and exists (select 1 from public.grup_mesajlari m where m.id = mesaj));

create function public.grup_tepki(p_mesaj uuid, p_tepki text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.grup_mesajlari m where m.id = p_mesaj
    and private.grup_gorur(m.grup, m.olusturma) and m.gonderen <> all (private.gizliler())) then raise exception 'izin_yok'; end if;
  insert into public.grup_tepkileri values (p_mesaj, auth.uid(), p_tepki)
  on conflict (mesaj, kisi) do update set tepki = excluded.tepki;
end $$;
revoke all on function public.grup_tepki from public, anon, authenticated;
grant execute on function public.grup_tepki to authenticated;

select 'Grup tepkisi hazır' as sonuc;

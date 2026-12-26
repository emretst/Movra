-- Movra 7: hesap silme
-- Hesabını silen kişinin profili, paylaşımları, yorumları, beğenileri ve mesajları da silinir
create function public.hesabimi_sil() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'giris_gerekli'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.hesabimi_sil from public, anon, authenticated;
grant execute on function public.hesabimi_sil to authenticated;

select 'Hesap silme hazır' as sonuc;

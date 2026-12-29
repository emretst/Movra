-- Movra 14: önce bildirim fonksiyonunun yeni hali yüklenmeli, sonra bu çalıştırılmalı
-- Takip isteği, isteğin kabulü ve @isim artık telefona da gider
create or replace trigger telefona after insert on public.bildirimler for each row execute function private.telefona();

select 'Yeni bildirimler hazır' as sonuc;

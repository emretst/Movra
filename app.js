// Movra giriş ve üyelik. Buradaki anahtar herkese açık türdendir; verileri Supabase'deki izin kuralları korur.
{
const PROJE = 'https://pezhjdiajhvkztptvjqk.supabase.co';
const ANAHTAR = 'sb_publishable_BKi_mzH78y3us8s-x2Bjhg_u6gyTvjn';
const GOOGLE_ACIK = false; // Google girişi Supabase'de kurulunca true olacak
const ADRES = location.origin + location.pathname;

const $ = i => document.getElementById(i);
const EKRAN = ['bekle', 'giris', 'kayit', 'tamamla', 'unuttum', 'yenisifre', 'ev', 'sonuc'];
const git = e => { EKRAN.forEach(x => $(x).hidden = x !== e); scrollTo(0, 0); };
const sonuc = (baslik, metin) => {
  const [h, p] = $('sonuc').children;
  h.textContent = baslik; p.textContent = metin;
  git('sonuc'); $('sonuc').focus({ preventScroll: true });
};
const adYap = v => v.trim().toLocaleLowerCase('tr');

// Alan kontrolleri
const KURAL = {
  mail: v => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Geçerli bir e-posta yaz',
  ad: v => /^[a-zçğıöşü0-9._]{3,20}$/.test(adYap(v)) ? '' : '3-20 karakter: harf, rakam, nokta ya da alt çizgi',
  kod: v => v.trim() ? '' : 'Davet kodunu yaz',
  sifre: (v, yeni) => !v ? 'Şifreni yaz' : yeni && v.length < 8 ? 'Şifre en az 8 karakter olmalı' : ''
};
const alanHata = (i, m) => { i.parentNode.nextElementSibling.textContent = m; i.setAttribute('aria-invalid', !!m); return !m; };
const bak = i => alanHata(i, KURAL[i.id.split('-')[1]](i.value, i.id[0] !== 'g'));

const MESAJ = {
  invalid_credentials: 'E-posta ya da şifre yanlış',
  email_not_confirmed: 'Önce e-postana gelen doğrulama bağlantısına bas',
  weak_password: 'Bu şifre çok kolay tahmin edilir, daha güçlü bir şifre seç',
  same_password: 'Yeni şifren eskisinden farklı olmalı',
  email_address_not_authorized: 'Bu e-postaya henüz doğrulama gönderilemiyor',
  email_address_invalid: 'Bu e-posta adresi kabul edilmedi',
  over_email_send_rate_limit: 'Şu an çok fazla e-posta gönderildi, bir saat sonra tekrar dene',
  over_request_rate_limit: 'Çok fazla deneme yapıldı, biraz bekleyip tekrar dene',
  signup_disabled: 'Kayıtlar şu an kapalı'
};
const cevir = e => MESAJ[e.code] || (/fetch|network|load failed/i.test(e.message) ? 'Bağlantı kurulamadı, internetini kontrol et' : 'Bir sorun oldu, biraz sonra tekrar dene');

const sb = supabase.createClient(PROJE, ANAHTAR);
const dene = async istek => { const { data, error } = await istek; if (error) throw error; return data; };

// Davet kodu ve ad hatalarını ilgili kutunun altında gösterir
const uyelikHata = (on, m) => {
  if (m === 'kod_gecersiz') { alanHata($(on + '-kod'), 'Bu davet kodu geçersiz ya da hakkı dolmuş'); $(on + '-kod').focus(); return true; }
  if (m === 'ad_alinmis') { alanHata($(on + '-ad'), 'Bu kullanıcı adı alınmış'); $(on + '-ad').focus(); return true; }
  return false;
};

let yenileme = false;
// Oturum açıkken nereye gidileceğine karar verir
const oturum = async kisi => {
  if (yenileme) return git('yenisifre');
  try {
    let p = await dene(sb.from('profiller').select('kullanici_adi').eq('id', kisi.id).maybeSingle());
    if (!p) {
      const { kod, ad } = kisi.user_metadata || {};
      if (!kod || !ad) return git('tamamla');
      const { error } = await sb.rpc('uyelik_tamamla', { p_kod: kod, p_ad: ad });
      if (error) {
        $('o-kod').value = kod; $('o-ad').value = ad; git('tamamla');
        if (!uyelikHata('o', error.message)) $('tamamla').querySelector('.hata').textContent = cevir(error);
        return;
      }
      p = { kullanici_adi: ad };
    }
    $('ev').querySelector('h1').textContent = 'Hoş geldin @' + p.kullanici_adi;
    git('ev');
  } catch (e) { git('giris'); $('giris').querySelector('.hata').textContent = cevir(e); }
};

const GONDER = {
  async giris() {
    await dene(sb.auth.signInWithPassword({ email: $('g-mail').value.trim(), password: $('g-sifre').value }));
    $('g-sifre').value = '';
  },
  async kayit() {
    const kod = $('k-kod').value.trim(), ad = adYap($('k-ad').value), email = $('k-mail').value.trim();
    if (uyelikHata('k', await dene(sb.rpc('kayit_kontrol', { p_kod: kod, p_ad: ad })))) return;
    const d = await dene(sb.auth.signUp({ email, password: $('k-sifre').value, options: { data: { kod, ad }, emailRedirectTo: ADRES } }));
    $('k-sifre').value = '';
    if (!d.session) sonuc('E-postanı kontrol et', email + ' adresine bir doğrulama bağlantısı gönderdik. Bağlantıya basınca hesabın açılır. Gelmezse spam klasörüne bak. Bu e-postayla zaten hesabın varsa giriş yapmayı dene.');
  },
  async tamamla() {
    const { error } = await sb.rpc('uyelik_tamamla', { p_kod: $('o-kod').value.trim(), p_ad: adYap($('o-ad').value) });
    if (error && uyelikHata('o', error.message)) return;
    if (error) throw error;
    await oturum((await dene(sb.auth.getUser())).user);
  },
  async unuttum() {
    await dene(sb.auth.resetPasswordForEmail($('u-mail').value.trim(), { redirectTo: ADRES }));
    sonuc('E-postanı kontrol et', 'Bu e-postayla bir hesap varsa şifre yenileme bağlantısı gönderdik. Gelmezse spam klasörüne bak.');
  },
  async yenisifre() {
    const d = await dene(sb.auth.updateUser({ password: $('y-sifre').value }));
    $('y-sifre').value = ''; yenileme = false;
    await oturum(d.user);
  }
};

document.querySelectorAll('form').forEach(f => f.onsubmit = async e => {
  e.preventDefault();
  const kotu = [...f.querySelectorAll('input')].filter(i => !bak(i));
  if (kotu.length) return kotu[0].focus();
  const b = f.querySelector('button.b:not([type=button])'), h = f.querySelector('.hata'), yazi = b.textContent;
  h.textContent = ''; b.disabled = true; b.textContent = 'Bekle…';
  try { await GONDER[f.id](); } catch (x) { h.textContent = cevir(x); }
  b.disabled = false; b.textContent = yazi;
});
document.querySelectorAll('input').forEach(i => i.oninput = () => { if (i.getAttribute('aria-invalid') === 'true') bak(i); });
document.querySelectorAll('[data-gkutu]').forEach(k => k.hidden = !GOOGLE_ACIK);
document.onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.git) git(b.dataset.git);
  if ('cik' in b.dataset) sb.auth.signOut({ scope: 'local' });
  if ('google' in b.dataset) sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: ADRES } });
  if ('goster' in b.dataset) {
    const i = b.previousElementSibling, a = i.type === 'password';
    i.type = a ? 'text' : 'password'; b.textContent = a ? 'Gizle' : 'Göster';
  }
};

// E-postadaki bağlantı eskimişse adreste hata bilgisi gelir
const gelen = new URLSearchParams(location.hash.slice(1));
const eski = gelen.get('error_code') || gelen.get('error');
if (eski) history.replaceState(null, '', ADRES);

let acik = '';
sb.auth.onAuthStateChange((olay, s) => {
  if (olay === 'PASSWORD_RECOVERY') { yenileme = true; acik = s.user.id; return git('yenisifre'); }
  if (!s) {
    acik = ''; yenileme = false;
    return eski && olay === 'INITIAL_SESSION'
      ? sonuc('Bağlantı geçersiz', 'Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Hesabını doğruladıysan giriş yapabilirsin.')
      : git('giris');
  }
  if (acik === s.user.id) return;
  acik = s.user.id;
  setTimeout(() => oturum(s.user)); // bu olayın içinden doğrudan Supabase çağrısı yapılmaz
});
}

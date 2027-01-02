// Movra giriş ve üyelik. Buradaki anahtar herkese açık türdendir; verileri Supabase'deki izin kuralları korur.
{
// Tarayıcı sayfanın eski halini hatırlıyorsa yenisi farklı adresle çağrılır. index.html ile birlikte artırılır.
const SURUM = '34';
// Gönderilen bağlantıdaki paylaşım (?p=...)
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, gelenPay = new URLSearchParams(location.search).get('p');
// Gönderilen profil bağlantısı (?u=isim)
const AD = /^[a-zçğıöşü0-9._]{3,20}$/, gelenKisi = (new URLSearchParams(location.search).get('u') || '').toLocaleLowerCase('tr');
// Telefon bildirimine basınca gelen ekran: b bildirimler, m mesajlar
let gelenAc = new URLSearchParams(location.search).get('ac');
if (document.querySelector('meta[name=surum]')?.content !== SURUM && !location.search.includes('s=' + SURUM))
  location.replace(location.pathname + '?s=' + SURUM + (UUID.test(gelenPay) ? '&p=' + gelenPay : '') + (AD.test(gelenKisi) ? '&u=' + encodeURIComponent(gelenKisi) : '') + (/^[bm]$/.test(gelenAc) ? '&ac=' + gelenAc : '') + location.hash);

const PROJE = 'https://pezhjdiajhvkztptvjqk.supabase.co';
const ANAHTAR = 'sb_publishable_BKi_mzH78y3us8s-x2Bjhg_u6gyTvjn';
const GOOGLE_ACIK = true;
const ADRES = location.origin + location.pathname;

const $ = i => document.getElementById(i);
if (navigator.standalone === true) document.documentElement.classList.add('iosapp');
const EKRAN = ['bekle', 'giris', 'kayit', 'tamamla', 'unuttum', 'yenisifre', 'akis', 'ev', 'duz', 'yeni', 'ara', 'bil', 'soh', 'ayar', 'hsil', 'tlist', 'pduz', 'ista', 'yazi', 'ayr2', 'oynl', 'grp', 'sonuc'];
const menu = document.querySelector('nav');
let simdi = 'bekle', gecmis = [], liste = null; // gecmis: geri tuşunun sırayla yapacağı işler, liste: akışta açılan profil ya da arama videoları
const git = e => {
  simdi = e; EKRAN.forEach(x => $(x).hidden = x !== e);
  $('ust').hidden = ['akis', 'ev', 'duz', 'yeni', 'ara', 'bil', 'soh', 'ayar', 'hsil', 'tlist', 'pduz', 'ista', 'yazi', 'ayr2', 'oynl', 'grp'].includes(e);
  menu.hidden = !['akis', 'ev', 'ara', 'bil', 'ayar', 'ayr2'].includes(e);
  document.body.classList.toggle('menu', !menu.hidden); document.body.classList.toggle('akista', e === 'akis'); document.body.classList.toggle('sohbet', e === 'soh');
  if (e !== 'soh') sohKapat();
  const sayfa = e === 'akis' && !liste ? 'm-ana' : e === 'ara' ? 'm-ara' : e === 'bil' ? 'm-bil' : e === 'ayar' || e === 'ayr2' || e === 'ev' && kim === ben ? 'm-ben' : '';
  menu.querySelectorAll('button').forEach(b => b.toggleAttribute('aria-current', b.id === sayfa));
  $('a-geri').hidden = e !== 'akis' || !gecmis.length; $('a-sek').hidden = e !== 'akis' || !!gecmis.length;
  yorKapat(); gonKapat(); $('soru').hidden = true;
  scrollTo(0, 0); akisDurum();
};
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
  etk: () => '',
  kod: v => v.trim() ? '' : 'Davet kodunu yaz',
  sifre: (v, yeni) => !v ? 'Şifreni yaz' : yeni && v.length < 8 ? 'Şifre en az 8 karakter olmalı' : ''
};
const alanHata = (i, m) => { i.parentNode.nextElementSibling.textContent = m; i.setAttribute('aria-invalid', !!m); return !m; };
const bak = i => alanHata(i, i.id === 'x-ad' ? '' : KURAL[i.id.split('-')[1]](i.value, i.id[0] !== 'g'));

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
const cevir = e => MESAJ[e.code] || (e.originalResponse?.getStatus() === 413 ? 'Bu dosya çok büyük, en fazla 50 MB olabilir' : /fetch|network|load failed|ProgressEvent/i.test(e.message) ? 'Bağlantı kurulamadı, internetini kontrol et' : 'Bir sorun oldu, biraz sonra tekrar dene');

const sb = supabase.createClient(PROJE, ANAHTAR);
const dene = async istek => { const { data, error } = await istek; if (error) throw error; return data; };

// Davet kodu ve ad hatalarını ilgili kutunun altında gösterir
const uyelikHata = (on, m) => {
  if (m === 'kod_gecersiz') { alanHata($(on + '-kod'), 'Bu davet kodu geçersiz ya da hakkı dolmuş'); $(on + '-kod').focus(); return true; }
  if (m === 'ad_alinmis') { alanHata($(on + '-ad'), 'Bu kullanıcı adı alınmış'); $(on + '-ad').focus(); return true; }
  return false;
};

// Profil
let ben = null, benResim = '', kim = null, kimResim = ''; // ben: giriş yapan, kim: profiline bakılan
let yeniResim = null; // yeniResim: null değişmedi, '' kaldırıldı, Blob yeni seçildi
const yuzCiz = (kutu, adres, ad) => {
  kutu.textContent = adres ? '' : ad[0].toLocaleUpperCase('tr');
  if (adres) { const m = new Image(); m.alt = 'Profil resmi'; m.src = adres; kutu.append(m); }
};
const resimAl = async yol => (await dene(sb.storage.from('profil').createSignedUrl(yol, 86400))).signedUrl;
// Bağlantı yalnızca https olabilir; adres çubuğunda görünecek gerçek adıyla gösterilir
const bagAyir = m => { try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(m) ? m : 'https://' + m); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && u.href.length <= 200 ? u : null; } catch (e) { return null; } };
$('p-bag').onclick = () => { const u = bagAyir(kim.baglanti); if (u) soru('Movra\'dan çıkıyorsun', u.host + ' adresi açılacak. Bu siteyi Movra kontrol etmez, orada şifreni yazarken dikkatli ol.', [['Aç', () => { window.open(u.href, '_blank', 'noopener,noreferrer'); }]]); };
const evCiz = () => {
  const o = kim === ben;
  yuzCiz($('p-yuz'), o ? benResim : kimResim, kim.kullanici_adi);
  hikHalka(); $('p-ad').textContent = '@' + kim.kullanici_adi + (kim.gizli ? ' 🔒' : '');
  $('p-tanit').textContent = kim.tanitim || (o ? 'Henüz tanıtım yazısı eklemedin' : '');
  const bu2 = bagAyir(kim.baglanti); $('p-bag').hidden = !bu2; $('p-bag').textContent = bu2 ? '🔗 ' + bu2.host.replace(/^www\./, '') + bu2.pathname.replace(/\/$/, '') : '';
  $('p-geri').hidden = !gecmis.length; $('p-marka').hidden = !!gecmis.length;
  $('p-ayar').hidden = $('p-duzenle').hidden = $('p-paylas').hidden = $('p-ista').hidden = $('s-kay').hidden = !o; if (sekme === 'k' && !o) sekme = 'p'; $('p-mesaj').hidden = $('p-diger').hidden = $('p-takipet').hidden = o;
  $('p-takip').textContent = say(kim.takip || 0); $('p-takipci').textContent = say(kim.takipci || 0); $('p-begeni').textContent = say(kimBegeni);
  takipDugme($('p-takipet'), kim);
  if (sekme === 'b' && !o && (!kim.begeni_acik || kilitli(kim))) sekme = 'p';
  $('s-pay').setAttribute('aria-selected', sekme === 'p'); $('s-beg').setAttribute('aria-selected', sekme === 'b'); $('s-kay').setAttribute('aria-selected', sekme === 'k');
  $('s-beg').hidden = !o && (!kim.begeni_acik || kilitli(kim)); $('s-beg').textContent = o ? 'Beğendiklerim' : 'Beğendikleri';
  $('p-giz').hidden = !o || sekme !== 'b';
  $('p-giz').firstElementChild.textContent = ben.begeni_acik ? 'Herkes görebilir' : 'Sadece sen görüyorsun'; $('p-giz').lastElementChild.textContent = ben.begeni_acik ? 'Gizle' : 'Herkese aç';
};
let sekme = 'p', kimBegeni = 0, takipte = new Set(), istekte = new Set(); // istekte: takip isteği gönderilen gizli hesaplar
const kilitli = k => !!k.gizli && k.id !== ben.id && !takipte.has(k.id);
const takipDugme = (b, k) => { b.textContent = takipte.has(k.id) ? 'Takiptesin' : istekte.has(k.id) ? 'İstek gönderildi' : 'Takip et'; b.classList.toggle('s', takipte.has(k.id) || istekte.has(k.id)); };
const takipTazele = async () => {
  const id = ben?.id; if (!id) return;
  const [a, b] = await Promise.all([sb.from('takipler').select('takip_edilen').eq('takip_eden', id), sb.from('istekler').select('istenen').eq('isteyen', id)]);
  if (ben?.id !== id) return;
  if (!a.error) takipte = new Set(a.data.map(x => x.takip_edilen)); istekte = new Set((b.data || []).map(x => x.istenen)); takipYaz();
};
// Bir kişinin profilini açar, sayıları tazeler
const profilAc = async (p, resim, sek = 'p') => {
  kim = p.id === ben.id ? ben : p; kimResim = resim || ''; sekme = sek; kimBegeni = 0;
  evCiz(); git('ev'); payYukle(); hikYukle();
  const id = kim.id;
  const [a, b] = await Promise.all([sb.from('profiller').select('*').eq('id', id).maybeSingle(), sb.rpc('begeni_toplam', { p_kisi: id })]);
  if (kim?.id !== id) return;
  const once_ = kilitli(kim); if (a.data) { if (kim === ben) ben = kim = a.data; else kim = a.data; }
  if (kim.gizli && kim !== ben) { await takipTazele(); if (kim?.id !== id) return; } if (kilitli(kim) !== once_) payYukle();
  kimBegeni = b.data || 0; evCiz();
};
const sekmeSec = s => { sekme = s; evCiz(); payYukle(); };
$('s-pay').onclick = () => sekmeSec('p'); $('s-beg').onclick = () => sekmeSec('b'); $('s-kay').onclick = () => sekmeSec('k');
$('p-tkp').onclick = () => { const k = kim; ilerleGit(() => takipListe(k, false)); }; $('p-tkc').onclick = () => { const k = kim; ilerleGit(() => takipListe(k, true)); };
$('p-paylas').onclick = () => profilGonder(ben);
$('p-giz').lastElementChild.onclick = async e => {
  e.target.disabled = true;
  try { ben = kim = await dene(sb.from('profiller').update({ begeni_acik: !ben.begeni_acik }).eq('id', ben.id).select().single()); evCiz(); not(ben.begeni_acik ? 'Beğendiklerini artık herkes görebilir' : 'Beğendiklerin gizlendi'); } catch (x) { not(cevir(x)); }
  e.target.disabled = false;
};
// Takip et ya da bırak. k: profil, bitince: ekranı tazeleyen iş
const takipDegis = async (k, bitince) => {
  const o = !takipte.has(k.id), T = sb.from('takipler'), I = sb.from('istekler');
  if (istekte.has(k.id) && o) { // bekleyen isteği geri çek
    const { error } = await I.delete().eq('istenen', k.id).eq('isteyen', ben.id);
    if (error) return not('Kaydedilemedi, tekrar dene'); istekte.delete(k.id); await takipTazele(); not('Takip isteği geri çekildi'); bitince(); return;
  }
  let gizli = !!k.gizli; const dene2 = () => gizli ? I.insert({ istenen: k.id }) : T.insert({ takip_edilen: k.id });
  let { error } = o ? await dene2() : await T.delete().eq('takip_edilen', k.id).eq('takip_eden', ben.id);
  if (o && error?.code === '42501') { gizli = !gizli; ({ error } = await dene2()); if (!error) k.gizli = gizli; } // hesap bu arada gizlenmiş ya da açılmış
  if (error && error.code !== '23505') return not('Kaydedilemedi, tekrar dene');
  if (o && gizli) { istekte.add(k.id); not('Takip isteği gönderildi'); bitince(); return; }
  if (o) takipte.add(k.id); else takipte.delete(k.id);
  if (!error) { k.takipci = Math.max(0, (k.takipci || 0) + (o ? 1 : -1)); ben.takip = Math.max(0, (ben.takip || 0) + (o ? 1 : -1)); }
  takipYaz(); bitince();
};
$('p-takipet').onclick = async e => { const k = kim; e.target.disabled = true; await takipDegis(k, () => { if (kim === k) { evCiz(); if (k.gizli) payYukle(); } }); e.target.disabled = false; };

// Geri tuşu: bir ekrandan ayrılmadan önce ona nasıl dönüleceği saklanır
const buradan = () => {
  if (simdi === 'ev') { const k = kim, x = kimResim, y = sekme; return () => profilAc(k, x, y); }
  if (simdi === 'akis' && liste) { const l = liste, p = sira[aktif]?.p; return () => akisListe(l, Math.max(0, l.indexOf(p))); }
  if (simdi === 'akis') return () => { if (liste) akisYukle(true); git('akis'); };
  if (simdi === 'oynl') { const [x, k] = olAcik; return () => listeAc(x, k); }
  if (simdi === 'ista') { const p = istaP; return () => istaAc(p); }
  if (simdi === 'tlist') { const [k, x] = tListe; return () => takipListe(k, x); }
  if (simdi === 'ara') return () => { gecCiz(); git('ara'); };
  if (simdi === 'soh') { const k = sohK, x = sohResim; return () => sohbetAc(k, x); }
  if (simdi === 'grp') return grpAcan;
  if (simdi === 'bil') { const x = bilSek; return () => bilAc(x); }
  const e = simdi; return () => git(e);
};
const ilerleGit = fn => { gecmis.push(buradan()); fn(); };
const geriGit = () => { const f = gecmis.pop(); if (f) f(); else git('akis'); };
$('p-geri').onclick = $('a-geri').onclick = geriGit;
$('m-ben').onclick = () => { gecmis = []; profilAc(ben); };
$('m-ana').onclick = () => { gecmis = []; if (simdi === 'akis' || liste || engelTaze) akisYukle(true); git('akis'); };
const secCiz = adres => {
  yuzCiz($('d-yuz'), adres, ben.kullanici_adi);
  $('rsec').textContent = adres ? 'Değiştir' : 'Resim seç'; $('rsil').hidden = !adres;
};
const duzAc = () => {
  yeniResim = null; $('d-ad').value = ben.kullanici_adi; $('d-tanit').value = ben.tanitim; $('d-bag').value = (ben.baglanti || '').replace(/^https:\/\//, ''); $('d-acik').checked = ben.begeni_acik;
  alanHata($('d-ad'), ''); $('duz').querySelector('.hata').textContent = ''; secCiz(benResim); git('duz');
};
$('rsec').onclick = () => $('rdosya').click();
$('rsil').onclick = () => { yeniResim = ''; secCiz(''); };
// Resim ortadan kare kırpılıp küçültülür, böylece konum gibi gizli bilgiler de silinir
$('rdosya').onchange = e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  const m = new Image(), u = URL.createObjectURL(d), hata = $('duz').querySelector('.hata'); hata.textContent = '';
  const olmadi = () => { URL.revokeObjectURL(u); hata.textContent = 'Bu resim açılamadı, başka bir tane dene'; };
  m.onerror = olmadi;
  m.onload = () => {
    const c = document.createElement('canvas'), b = Math.min(m.naturalWidth, m.naturalHeight), x = c.getContext('2d');
    c.width = c.height = 400; x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 400);
    x.drawImage(m, (m.naturalWidth - b) / 2, (m.naturalHeight - b) / 2, b, b, 0, 0, 400, 400);
    c.toBlob(y => { if (!y) return olmadi(); URL.revokeObjectURL(u); yeniResim = y; secCiz(URL.createObjectURL(y)); }, 'image/jpeg', .88);
  };
  m.src = u;
};

// Paylaşımlar
const SINIR = 50 * 1024 * 1024, UZANTI = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
const depoP = () => sb.storage.from('paylasim');
let yeni = null, etiketler = [], yukleme = null, payNo = 0;
const SECIM = '*, profiller!paylasimlar_sahip_fkey(*)';

const payYukle = async () => {
  const no = ++payNo, id = kim.id, s = sekme, o = kim === ben; listeCiz();
  $('izgara').replaceChildren(); $('p-bos').hidden = false; $('p-bos').textContent = 'Yükleniyor…';
  try {
    const l = s === 'p'
      ? await dene(sb.from('paylasimlar').select(SECIM).eq('sahip', id).order('profil_sabit', { ascending: false, nullsFirst: false }).order('olusturma', { ascending: false }).limit(60))
      : (await dene(sb.from(s === 'k' ? 'kaydedilenler' : 'begeniler').select('paylasimlar!' + (s === 'k' ? 'kaydedilenler' : 'begeniler') + '_paylasim_fkey(' + SECIM + ')').eq('kisi', id).order('olusturma', { ascending: false }).limit(60))).map(x => x.paylasimlar).filter(p => p?.profiller);
    if (s === 'p') l.sort((a, b) => !!b.planli - !!a.planli || !!b.profil_sabit - !!a.profil_sabit);
    const k = await imzala('paylasim', l.map(p => p.kapak).filter(Boolean));
    if (no !== payNo) return;
    izgaraCiz($('izgara'), l, k);
    $('p-bos').hidden = l.length > 0;
    $('p-bos').textContent = kilitli(kim) ? '🔒 Bu hesap gizli. Paylaşımlarını görmek için takip isteği gönder.' : s === 'k' ? 'Henüz bir şey kaydetmedin. Bir videoda üç noktaya basıp kaydedebilirsin. Bunları sadece sen görürsün.' : s === 'b' ? (o ? 'Henüz bir şey beğenmedin.' : 'Gösterilecek bir şey yok.') : o ? 'Henüz paylaşımın yok. İlkini eklemek için + butonuna bas.' : 'Henüz paylaşımı yok.';
  } catch (e) { if (no === payNo) { $('p-bos').hidden = false; $('p-bos').textContent = 'Yüklenemedi. Sayfayı yenileyip tekrar dene.'; } }
};
// Küçük resimler: basılınca liste akışta açılır
const izgaraCiz = (kutu, l, k) => kutu.replaceChildren(...l.map((p, i) => {
  const b = el('button', 'iz' + (p.tur === 'video' ? ' vd' : p.ekler?.length ? ' ck' : '')); b.setAttribute('aria-label', p.aciklama || 'Paylaşımı aç');
  if (k[p.kapak]) { const m = new Image(); m.alt = ''; m.loading = 'lazy'; m.src = k[p.kapak]; b.append(m); }
  if (p.planli) b.classList.add('pl'); b.append(el('span', '', p.planli ? '🕒 ' + new Date(p.planli).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '♥ ' + say(p.begeni || 0)));
  if (p.profil_sabit && kutu.id === 'izgara' && sekme === 'p') b.append(el('span', 'sab', 'Sabit'));
  b.onclick = () => ilerleGit(() => akisListe(l, i));
  return b;
}));
// Çalma listeleri
let olAcik = null, olNo = 0;
const LISTE = '*, liste_ogeleri(count)', kacTane = x => x.liste_ogeleri?.[0]?.count || 0;
const listeAl = async id => dene(sb.from('listeler').select(LISTE).eq('sahip', id).order('olusturma'));
const listeCiz = async () => {
  const kutu = $('p-list'), id = kim.id, o = kim === ben; kutu.hidden = true; if (sekme !== 'p') return;
  let l = []; try { l = await listeAl(id); } catch (e) { return; } if (kim?.id !== id || sekme !== 'p') return;
  if (!o) l = l.filter(kacTane); kutu.hidden = !l.length && !o;
  kutu.replaceChildren(...l.map(x => { const b = el('button'); b.append(el('span', '', '▶ ' + x.ad), el('small', '', String(kacTane(x)))); b.onclick = () => { const k = kim; ilerleGit(() => listeAc(x, k)); }; return b; }), ...o ? [(() => { const b = el('button'); b.append(el('span', '', '+ Liste')); b.onclick = () => listeAdSor(null, () => listeCiz()); return b; })()] : []);
};
const listeAdSor = (x, bitince) => {
  const i = document.createElement('input'); i.maxLength = 40; i.autocomplete = 'off'; i.placeholder = 'Örneğin oyun videolarım'; i.setAttribute('aria-label', 'Liste adı'); i.value = x?.ad || '';
  soru(x ? 'Listenin adını değiştir' : 'Yeni çalma listesi', x ? '' : 'Listelerin profilinde görünür.', [[x ? 'Kaydet' : 'Oluştur', async () => {
    const ad = i.value.trim(); if (!ad) { not('Listeye bir ad yaz'); return true; }
    const { data, error } = await (x ? sb.from('listeler').update({ ad }).eq('id', x.id) : sb.from('listeler').insert({ ad })).select(LISTE).single();
    if (error) { if (error.code === '42501' && !x) { not('En fazla 20 listen olabilir'); return true; } throw error; }
    return bitince(data);
  }]]);
  i.onkeydown = e => { if (e.key === 'Enter') $('soru').querySelector('.b.ana')?.click(); };
  $('soru').firstElementChild.children[3].prepend(i); i.focus(); return true;
};
const listeAc = async (x, k) => {
  olAcik = [x, k]; const no = ++olNo, benim = k.id === ben.id; $('ol-ad').textContent = x.ad; $('o-nokta').hidden = !benim; $('o-alt').textContent = 'Yükleniyor…'; $('o-izg').replaceChildren(); git('oynl');
  try {
    const l = (await dene(sb.from('liste_ogeleri').select('paylasimlar!liste_ogeleri_paylasim_fkey(' + SECIM + ')').eq('liste', x.id).order('olusturma').limit(100))).map(y => y.paylasimlar).filter(p => p?.profiller), kp = await imzala('paylasim', l.map(p => p.kapak).filter(Boolean));
    if (no !== olNo) return; izgaraCiz($('o-izg'), l, kp);
    $('o-alt').textContent = l.length ? '@' + k.kullanici_adi + ' · ' + l.length + ' paylaşım' : benim ? 'Liste boş. Bir paylaşımında üç nokta > Listeye ekle ile doldurabilirsin.' : 'Liste boş.';
  } catch (e) { if (no === olNo) $('o-alt').textContent = 'Liste yüklenemedi, tekrar dene.'; }
};
$('o-geri').onclick = () => geriGit();
$('o-nokta').onclick = () => { const [x, k] = olAcik; soru(x.ad, '', [['Adını değiştir', () => listeAdSor(x, y => { x.ad = y.ad; $('ol-ad').textContent = y.ad; })], ['Listeyi sil', () => soru('Liste silinsin mi?', 'İçindeki paylaşımlar silinmez.', [['Sil', async () => { await dene(sb.from('listeler').delete().eq('id', x.id)); not('Liste silindi'); geriGit(); }, 1]]), 1]]); };
const listeyeEkle = async p => {
  const [l, v] = await Promise.all([listeAl(ben.id), dene(sb.from('liste_ogeleri').select('liste').eq('paylasim', p.id))]), icinde = new Set(v.map(x => x.liste));
  const degis = async (x, ekle) => { const t = sb.from('liste_ogeleri'), { error } = await (ekle ? t.insert({ liste: x.id, paylasim: p.id }) : t.delete().eq('liste', x.id).eq('paylasim', p.id)); if (error && error.code !== '23505') throw error; not(ekle ? '"' + x.ad + '" listesine eklendi' : '"' + x.ad + '" listesinden çıkarıldı'); };
  return soru('Listeye ekle', l.length ? 'Eklemek ya da çıkarmak için bas.' : 'Henüz listen yok.', [...l.map(x => [(icinde.has(x.id) ? '✓ ' : '') + x.ad, () => degis(x, !icinde.has(x.id))]), ['+ Yeni liste', () => listeAdSor(null, async y => { await degis(y, true); })]]);
};
const profilSabit = async p => {
  const y = !p.profil_sabit, { error } = await sb.rpc('profil_sabitle', { p_paylasim: p.id, p_sabit: y });
  if (error) { if (error.message === 'sabit_dolu') return not('En fazla 3 paylaşım sabitleyebilirsin. Önce birini kaldır'); throw error; }
  p.profil_sabit = y ? new Date().toISOString() : null; not(y ? 'Profilinin başına sabitlendi' : 'Sabitleme kaldırıldı');
};
const paylasimSil = p => soru('Paylaşım silinsin mi?', 'Bunu geri alamazsın.', [['Sil', async () => {
  await dene(sb.from('paylasimlar').delete().eq('id', p.id));
  depoP().remove([p.yol, p.kapak, ...(p.ekler || [])].filter(Boolean));
  if (liste) liste.splice(liste.indexOf(p), 1);
  akisCikar(p.id); not('Paylaşımın silindi');
  if (liste && !liste.length) geriGit();
}, 1]]);

// Kaynağı en uzun kenarı verilen boyu geçmeyen bir JPEG yapar
const jpeg = (kaynak, w, h, enUzun) => new Promise((ok, no) => {
  const o = Math.min(1, enUzun / Math.max(w, h)), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = Math.max(1, Math.round(w * o)); c.height = Math.max(1, Math.round(h * o));
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(kaynak, 0, 0, c.width, c.height);
  c.toBlob(b => b ? ok(b) : no(new Error('jpeg')), 'image/jpeg', .85);
});
// Videonun başından küçük bir kapak resmi alır, olmazsa null
const kapakAl = m => new Promise(ok => {
  const son = setTimeout(() => ok(null), 6000);
  m.addEventListener('seeked', () => { clearTimeout(son); jpeg(m, m.videoWidth, m.videoHeight, 640).then(ok, () => ok(null)); }, { once: true });
  m.currentTime = Math.min(.1, (m.duration || 1) / 2);
});
const yeniHata = m => { $('yeni').querySelector('.hata').textContent = m; };
const yeniCiz = () => {
  $('sec').hidden = $('n-yaziac').hidden = !!yeni; $('oniz').hidden = !yeni; $('kpk').hidden = !yeni?.vid || !yeni.hazir; $('n-gonder').disabled = !yeni; $('n-taslak').hidden = $('n-hikaye').hidden = !yeni; $('tas').hidden = !!yeni;
  if (!yeni) $('oniz').replaceChildren();
};
const birak = () => { yeni?.adresler.forEach(a => URL.revokeObjectURL(a)); yeni = null; yeniCiz(); };
const etkCiz = () => $('n-liste').replaceChildren(...etiketler.map((e, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = '#' + e + ' ×'; b.setAttribute('aria-label', e + ' etiketini kaldır');
  b.onclick = () => { etiketler.splice(i, 1); etkCiz(); }; return b;
}));
const etkEkle = () => {
  const l = $('n-etk').value.split(/[\s,#]+/).map(x => x.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}_]/gu, '')).filter(Boolean);
  $('n-etk').value = ''; let dolu = false;
  for (const e of l) { if (etiketler.includes(e)) continue; if (etiketler.length >= 5) { dolu = true; break; } etiketler.push(e); }
  alanHata($('n-etk'), dolu ? 'En fazla 5 etiket ekleyebilirsin' : ''); etkCiz();
};
$('n-ekle').onclick = () => { etkEkle(); $('n-etk').focus(); };
$('n-etk').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); etkEkle(); } };
$('n-yazi').oninput = () => { $('n-say').textContent = $('n-yazi').value.length + '/150'; };
let donus = 'akis';
$('m-ekle').onclick = () => { donus = simdi; birak(); etiketler = []; etkCiz(); $('n-yazi').value = $('n-etk').value = ''; $('n-say').textContent = '0/150'; alanHata($('n-etk'), ''); yeniHata(''); $('cubuk').hidden = true; taslakAcik = null; $('n-kyazi').value = ''; anketYaz(null); planYaz(false); taslakCiz(); git('yeni'); };
$('n-vazgec').onclick = () => { yukleme?.iptal(); birak(); git(donus); };
$('sec').onclick = () => $('n-dosya').click();
$('n-dosya').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) dosyaSec(l); };
const dosyaSec = l => {
  const d = l[0], vid = d.type.startsWith('video/'); yeniHata('');
  if (l.some(x => !/^(video|image)\//.test(x.type))) return yeniHata('Sadece video ya da fotoğraf seçebilirsin');
  if (l.length > 1 && l.some(x => x.type.startsWith('video/'))) return yeniHata('Video tek başına paylaşılır. Bir video ya da sadece fotoğraf seç');
  if (l.length > 10) return yeniHata('En fazla 10 fotoğraf seçebilirsin');
  if (vid && !UZANTI[d.type]) return yeniHata('Bu video türü desteklenmiyor. MP4 ya da MOV dene');
  if (vid && d.size > SINIR) return yeniHata('Bu video ' + Math.ceil(d.size / 1048576) + ' MB, en fazla 50 MB olabilir. Daha kısa bir video seç ya da kırp');
  birak();
  const bu = yeni = { d, vid, dosyalar: l, adresler: l.map(x => URL.createObjectURL(x)) }, b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Değiştir'; b.onclick = () => $('n-dosya').click();
  bu.ml = bu.adresler.map(a => {
    const m = document.createElement(vid ? 'video' : 'img');
    m.onerror = () => { if (yeni === bu) { birak(); yeniHata(l.length > 1 ? 'Fotoğraflardan biri açılamadı, yeniden seç' : 'Bu dosya açılamadı, başka bir tane dene'); } };
    if (vid) { m.muted = m.playsInline = true; m.preload = 'auto'; m.onloadeddata = async () => { m.onloadeddata = null; bu.kapak = await kapakAl(m); if (yeni === bu && isFinite(m.duration) && !yukleme) { bu.hazir = true; $('n-kapak').value = 0; yeniCiz(); kapakOn(); } }; }
    m.src = a; return m;
  });
  bu.m = bu.ml[0]; const cok = l.length > 1; $('oniz').classList.toggle('cok', cok);
  $('oniz').replaceChildren(...bu.ml.map((m, n) => { if (!cok) return m; const f = el('div', 'ft'); f.append(m, el('b', '', String(n + 1))); return f; }), b);
  yeniCiz(); if (vid) bu.m.load();
};
$('n-kapak').oninput = () => {
  const y = yeni; if (!y?.hazir || yukleme) return; const m = y.m;
  m.onseeked = async () => { try { const b = await jpeg(m, m.videoWidth, m.videoHeight, 640); if (yeni === y) { y.kapak = b; kapakOn(); } } catch (e) {} };
  m.currentTime = Math.min($('n-kapak').value / 1000 * m.duration, m.duration - .05);
};
// Kapağın üstüne yazı çizer. Izgarada ortadan 3:4 kesildiği için yazı o alana sığdırılır
const kapakResmi = b => new Promise((ok, no) => { const m = new Image(), u = URL.createObjectURL(b); m.onload = () => { URL.revokeObjectURL(u); ok(m); }; m.onerror = () => { URL.revokeObjectURL(u); no(new Error('kapak')); }; m.src = u; });
const kapakYazi = (x, w, h, metin) => {
  const en = Math.min(w, h * .75), EN = en * .86; let boy = en * .17, satir = [];
  for (; boy > en * .07; boy *= .92) {
    x.font = '700 ' + boy + 'px Outfit, system-ui, sans-serif'; satir = []; let s = '';
    for (const k of metin.split(/\s+/)) { const y = s ? s + ' ' + k : k; if (s && x.measureText(y).width > EN) { satir.push(s); s = k; } else s = y; } satir.push(s);
    if (satir.length <= 3 && satir.every(s => x.measureText(s).width <= EN)) break;
  }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = boy * .22; x.strokeStyle = '#000c'; x.fillStyle = '#fff';
  satir.forEach((s, n) => { const y = h / 2 + (n - (satir.length - 1) / 2) * boy * 1.2; x.strokeText(s, w / 2, y, EN); x.fillText(s, w / 2, y, EN); });
};
const kapakSon = async (b, metin) => { // paylaşılacak kapak
  if (!b || !metin) return b; const m = await kapakResmi(b), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = m.naturalWidth; c.height = m.naturalHeight;
  await document.fonts?.load('700 50px Outfit').catch(() => {}); x.drawImage(m, 0, 0); kapakYazi(x, c.width, c.height, metin); return new Promise(ok => c.toBlob(y => ok(y || b), 'image/jpeg', .88));
};
let konNo = 0;
const kapakOn = async () => { // seçerken görünen küçük önizleme
  const no = ++konNo, b = yeni?.kapak; if (!b) return; let m; try { m = await kapakResmi(b); } catch (e) { return; } if (no !== konNo) return;
  const c = $('n-kon'), x = c.getContext('2d'), o = Math.max(270 / m.naturalWidth, 360 / m.naturalHeight), w = m.naturalWidth * o, h = m.naturalHeight * o, t = $('n-kyazi').value.trim(); c.width = 270; c.height = 360;
  x.translate((270 - w) / 2, (360 - h) / 2); x.drawImage(m, 0, 0, w, h); if (t) kapakYazi(x, w, h, t);
};
$('n-kyazi').oninput = kapakOn;
const ilerle = y => { $('cubuk').hidden = false; $('cubuk').firstElementChild.style.width = y + '%'; $('cubuk').setAttribute('aria-valuenow', y); $('n-gonder').textContent = 'Yükleniyor %' + y; };
// İleri tarihe planlama
const yerel = d => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const planTarih = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const planSinir = i => { i.min = yerel(new Date(Date.now() + 300000)); i.max = yerel(new Date(Date.now() + 30 * 86400000)); };
const planOku = i => { const t = i.value ? new Date(i.value) : null, k = t ? t - Date.now() : 0; return !t || isNaN(t) ? 'Gün ve saat seç' : k < 120000 ? 'İleri bir saat seç, en az birkaç dakika sonrası olmalı' : k > 30 * 86400000 + 60000 ? 'En fazla 30 gün sonrasını seçebilirsin' : t; };
const planYaz = ac => { $('n-plan').hidden = !ac; $('n-planac').hidden = ac; if (!yukleme) $('n-gonder').textContent = ac ? 'Planla' : 'Paylaş'; if (ac) { planSinir($('n-zaman')); const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); if (d - Date.now() < 900000) d.setHours(d.getHours() + 1); $('n-zaman').value = yerel(d); } };
$('n-planac').onclick = () => planYaz(true); $('n-plans').onclick = () => { planYaz(false); yeniHata(''); };
const planHata = e => { if (/plan_zamani/.test(e.message)) return 'İleri bir saat seç, en az birkaç dakika sonrası olmalı'; if (/plan_dolu/.test(e.message)) return 'Aynı anda en fazla 20 paylaşım planlayabilirsin'; };
const planDegisSor = p => {
  const i = document.createElement('input'); i.type = 'datetime-local'; i.setAttribute('aria-label', 'Yeni gün ve saat'); planSinir(i); i.value = yerel(new Date(p.planli));
  soru('Yeni zamanı seç', '', [['Kaydet', async () => { const t = planOku(i); if (typeof t === 'string') { not(t); return true; } const { error } = await sb.rpc('plan_degis', { p_paylasim: p.id, p_zaman: t.toISOString() }); if (error) { const m = planHata(error); if (m) { not(m); return true; } throw error; } p.planli = t.toISOString(); not('Zaman değişti: ' + planTarih(t)); if (liste) akisListe(liste, Math.max(0, liste.indexOf(p))); }]]);
  $('soru').firstElementChild.children[3].prepend(i); return true;
};
// Anket alanları: ilk kutu soru, sonrakiler seçenekler
const anketYaz = l => { document.querySelectorAll('.an').forEach((i, n) => { i.value = l?.[n] || ''; }); $('n-anket').hidden = !l; $('n-anketac').hidden = !!l; };
$('n-anketac').onclick = () => { anketYaz([]); $('an-0').focus(); }; $('n-ankets').onclick = () => { anketYaz(null); yeniHata(''); };
const anketAl = () => {
  if ($('n-anket').hidden) return null;
  const [soru_, ...s] = [...document.querySelectorAll('.an')].map(i => i.value.trim()), anket = s.filter(Boolean);
  const m = !soru_ ? 'Anketin sorusunu yaz' : anket.length < 2 ? 'Ankete en az 2 seçenek yaz' : new Set(anket.map(x => x.toLocaleLowerCase('tr'))).size < anket.length ? 'Seçenekler birbirinden farklı olmalı' : '';
  if (m) { yeniHata(m); return false; } return { anket_soru: soru_, anket };
};
// Yazılı paylaşım: yazı bir resme çizilir, sonrası fotoğraf gibi ilerler
const ARKA = [['Mor', '#8b3dff', '#3a0ca3'], ['Gece', '#1b1f3b', '#05060d'], ['Gün batımı', '#d1366f', '#8a2a0b'], ['Deniz', '#0b6e99', '#07304f'], ['Orman', '#1f7a4d', '#0b3324'], ['Kağıt', '#f6f1e7', '#e6dcc8']];
let arka = 0;
const yaziCiz = () => {
  const c = $('z-tuval'), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 1080, 1920), metin = $('z-metin').value.trim(), EN = 690, BOY = 1000;
  g.addColorStop(0, ARKA[arka][1]); g.addColorStop(1, ARKA[arka][2]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  let satir = [], boy = 104;
  for (; boy >= 40; boy -= 4) {
    x.font = '600 ' + boy + 'px Outfit, system-ui, sans-serif'; satir = [];
    for (const p of (metin || 'Yazın burada görünür').split('\n')) {
      let s = '';
      for (let k of p.split(' ')) {
        while (x.measureText(k).width > EN) { let n = k.length; const h = [...k]; n = h.length; while (n > 1 && x.measureText(h.slice(0, n).join('')).width > EN) n--; if (s) { satir.push(s); s = ''; } satir.push(h.slice(0, n).join('')); k = h.slice(n).join(''); if (n < 1) break; }
        const y = s ? s + ' ' + k : k; if (s && x.measureText(y).width > EN) { satir.push(s); s = k; } else s = y;
      }
      satir.push(s);
    }
    if (satir.length * boy * 1.25 <= BOY) break;
  }
  x.fillStyle = arka === 5 ? '#1c1822' : '#fff'; x.globalAlpha = metin ? 1 : .5; x.textAlign = 'center'; x.textBaseline = 'middle';
  satir.forEach((s, n) => x.fillText(s, 540, 860 + (n - (satir.length - 1) / 2) * boy * 1.25)); x.globalAlpha = 1;
  $('z-say').textContent = $('z-metin').value.length + '/220'; $('z-ok').disabled = !metin;
};
const arkaSec = n => { arka = n; [...$('z-renk').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n)); yaziCiz(); };
$('z-renk').replaceChildren(...ARKA.map(([ad, a, b], n) => { const d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', ad); d.style.background = 'linear-gradient(135deg,' + a + ',' + b + ')'; d.onclick = () => arkaSec(n); return d; }));
$('z-metin').oninput = yaziCiz;
$('n-yaziac').onclick = () => { yeniHata(''); $('z-metin').value = ''; git('yazi'); arkaSec(arka); document.fonts?.load('600 100px Outfit').then(yaziCiz, () => {}); $('z-metin').focus({ preventScroll: true }); };
$('z-geri').onclick = () => git('yeni');
$('z-ok').onclick = () => $('z-tuval').toBlob(b => { if (!b) return not('Yazı hazırlanamadı, tekrar dene'); git('yeni'); dosyaSec([new File([b], 'yazi.png', { type: 'image/png' })]); }, 'image/png');

// Taslaklar yalnızca bu cihazda, tarayıcının kendi deposunda durur
let taslakAcik = null;
const taslakIs = (tur, is) => new Promise((ok, no) => {
  const a = indexedDB.open('movra', 1);
  a.onupgradeneeded = () => a.result.createObjectStore('taslak', { keyPath: 'id' });
  a.onerror = () => no(a.error);
  a.onsuccess = () => {
    const t = a.result.transaction('taslak', tur), q = is(t.objectStore('taslak'));
    t.oncomplete = () => { a.result.close(); ok(q.result); }; t.onerror = t.onabort = () => { a.result.close(); no(t.error || q.error); };
  };
});
const taslakSil = id => taslakIs('readwrite', d => d.delete(id));
const taslaklar = async () => (await taslakIs('readonly', d => d.getAll())).filter(x => x.sahip === ben?.id).sort((a, b) => b.zaman - a.zaman);
const taslakCiz = async () => {
  const kutu = $('tas'); let l = []; try { l = await taslaklar(); } catch (e) {}
  kutu.querySelectorAll('img').forEach(m => URL.revokeObjectURL(m.src));
  kutu.replaceChildren(...l.length ? [el('h2', '', 'Taslaklar (sadece bu cihazda)')] : [], ...l.map(t => {
    const s = el('div', 'ts'), ac = el('button', 'ac'), sil = el('button', 'l', 'Sil'), m = t.kapak ? new Image() : el('span', 'bk'); ac.type = sil.type = 'button';
    if (t.kapak) { m.alt = ''; m.src = URL.createObjectURL(new Blob([t.kapak], { type: 'image/jpeg' })); }
    ac.append(el('span', '', t.yazi || 'Açıklama yok'), el('small', '', (t.dosyalar[0].tur.startsWith('video/') ? 'Video' : t.dosyalar.length + ' fotoğraf') + ' · ' + once(t.zaman)));
    ac.onclick = () => {
      dosyaSec(t.dosyalar.map(x => new File([x.veri], x.ad, { type: x.tur }))); if (!yeni) return;
      taslakAcik = t.id; $('n-yazi').value = t.yazi; $('n-yazi').oninput(); etiketler = [...t.etiketler]; etkCiz(); anketYaz(t.anket); $('n-kyazi').value = t.kyazi || '';
    };
    sil.onclick = () => soru('Taslak silinsin mi?', '', [['Sil', async () => { await taslakSil(t.id); taslakCiz(); }, 1]]);
    s.append(m, ac, sil); return s;
  }));
};
$('n-taslak').onclick = async e => {
  const y = yeni; if (!y || yukleme) return; etkEkle(); if ($('n-etk').getAttribute('aria-invalid') === 'true') return;
  e.target.disabled = true; yeniHata('');
  try {
    const l = await taslaklar(); if (l.length >= 5 && !l.some(x => x.id === taslakAcik)) { yeniHata('En fazla 5 taslak saklanır. Önce eskilerden birini sil'); return; }
    const kapak = y.vid ? y.kapak : await jpeg(y.m, y.m.naturalWidth, y.m.naturalHeight, 320).catch(() => null);
    const dosyalar = await Promise.all(y.dosyalar.map(async d => ({ ad: d.name, tur: d.type, veri: await d.arrayBuffer() })));
    const t = { id: taslakAcik || crypto.randomUUID(), sahip: ben.id, zaman: Date.now(), yazi: $('n-yazi').value.trim(), etiketler: [...etiketler], kyazi: $('n-kyazi').value, anket: $('n-anket').hidden ? null : [...document.querySelectorAll('.an')].map(i => i.value), kapak: kapak ? await kapak.arrayBuffer() : null, dosyalar };
    await taslakIs('readwrite', d => d.put(t));
    if (yeni !== y) return; not('Taslağa kaydedildi'); birak(); git(donus);
  } catch (x) { yeniHata('Taslak kaydedilemedi, cihazda yer kalmamış olabilir'); }
  finally { e.target.disabled = false; }
};
// Büyük dosyayı parça parça yükler, bağlantı koparsa kaldığı yerden sürer
const parcali = async (dosya, yol, tur, sira = 0, adet = 1, kova = 'paylasim') => {
  const { session } = await dene(sb.auth.getSession());
  return new Promise((ok, no) => {
    const u = new tus.Upload(dosya, {
      endpoint: PROJE + '/storage/v1/upload/resumable', chunkSize: 6 * 1024 * 1024, retryDelays: [0, 2000, 5000, 10000],
      headers: { authorization: 'Bearer ' + session.access_token, apikey: ANAHTAR }, uploadDataDuringCreation: true, storeFingerprintForResuming: false,
      metadata: { bucketName: kova, objectName: yol, contentType: tur, cacheControl: '86400' },
      onProgress: (a, b) => ilerle(Math.floor((sira + a / b) / adet * 100)), onSuccess: ok, onError: e => no(e)
    });
    yukleme.iptal = () => { yukleme.bitti = true; u.abort(true).catch(() => {}); no(new Error('iptal')); };
    if (yukleme.bitti) no(new Error('iptal')); else u.start();
  });
};

// Küçük bildirim ve soru penceresi
let notSaat;
const not = m => { $('not').textContent = m; $('not').hidden = false; clearTimeout(notSaat); notSaat = setTimeout(() => { $('not').hidden = true; }, 2600); };
// secenekler: [yazı, yapılacak iş, silen ya da engelleyen mi]. İş true dönerse pencere açık kalır.
const soru = (baslik, metin, secenekler, vazgec = 'Vazgeç') => {
  const [h, p, hata, kutu] = $('soru').firstElementChild.children;
  h.textContent = baslik; p.textContent = metin; hata.textContent = '';
  const kapat = document.createElement('button'); kapat.className = 'b bos2'; kapat.textContent = vazgec; kapat.onclick = () => { $('soru').hidden = true; };
  kutu.replaceChildren(...secenekler.map(([yazi, is, kir]) => {
    const b = document.createElement('button'); b.className = 'b' + (kir ? ' kir' : secenekler.length === 1 ? ' ana' : ''); b.textContent = yazi;
    b.onclick = async () => { b.disabled = true; try { if (await is() !== true) $('soru').hidden = true; } catch (e) { hata.textContent = cevir(e); } b.disabled = false; };
    return b;
  }), kapat);
  $('soru').hidden = false; kapat.focus({ preventScroll: true });
  return true;
};

// Şikayet ve engelleme
const SEBEP = ['Spam', 'Taciz ya da zorbalık', 'Nefret söylemi', 'Cinsel içerik', 'Çocuk güvenliği', 'Şiddet ya da tehlike', 'Telif hakkı', 'Başka bir şey'];
const sikayetSor = (tur, hedef) => soru('Neden şikayet ediyorsun?', '', SEBEP.map(sebep => [sebep, async () => {
  const { error } = await sb.from('sikayetler').insert({ tur, hedef, sebep });
  if (error && error.code !== '23505') throw error;
  not(error ? 'Bunu zaten şikayet etmiştin' : 'Şikayetin kaydedildi');
}]));
const engelSor = k => soru('@' + k.kullanici_adi + ' engellensin mi?', 'Birbirinizi göremez ve mesajlaşamazsınız. Birbirinizin paylaşımlarındaki beğeni ve yorumlar kalıcı olarak silinir. Ortak gruplarda da birbirinizin mesajlarını görmezsiniz. Engeli sonradan ayarlardan kaldırabilirsin.', [['Engelle', async () => {
  const { error } = await sb.from('engeller').insert({ engellenen: k.id });
  if (error && error.code !== '23505') throw error;
  takipte.delete(k.id); not('@' + k.kullanici_adi + ' engellendi'); gecmis = []; akisYukle(true); git('akis');
}, 1]]);
$('p-diger').onclick = () => { const k = kim; soru('@' + k.kullanici_adi, '', [['Profili paylaş', () => { profilGonder(k); }], ['Kişiyi şikayet et', () => sikayetSor('kisi', k.id)], ['Kişiyi engelle', () => engelSor(k)]]); };
let engelTaze = false; // engel kalkınca ana akış bir sonraki açılışta yenilenir
$('d-gizli').onchange = async e => {
  const x = e.target, yeniD = x.checked; x.disabled = true;
  try { ben = await dene(sb.from('profiller').update({ gizli: yeniD }).eq('id', ben.id).select().single()); not(yeniD ? 'Hesabın artık gizli' : 'Hesabın herkese açık, bekleyen istekler kabul edildi'); }
  catch (y) { x.checked = !yeniD; not(cevir(y)); }
  x.disabled = false;
};
// Telefona hangi bildirimler gelsin
const TELTUR = [['Mesajlar', ['mesaj']], ['Takip ve takip istekleri', ['takip', 'istek', 'kabul']], ['Beğeniler', ['begeni', 'yorum_begeni']], ['Yorumlar ve bahsetmeler', ['yorum', 'yanit', 'bahset']], ['Takip ettiklerinin paylaşımları', ['paylasim']]];
const telTurler = async () => {
  const kutu = $('d-turler'), id = ben.id; kutu.replaceChildren();
  const { data, error } = await sb.from('bildirim_ayar').select('kapali').eq('kisi', id).maybeSingle(); if (error || ben?.id !== id) return;
  let kapali = new Set(data?.kapali || []);
  kutu.replaceChildren(el('p', '', 'Telefonuna gelsin:'), ...TELTUR.map(([ad, l]) => {
    const s = el('label', 'ackapa'), i = document.createElement('input'); i.type = 'checkbox'; i.checked = !l.some(t => kapali.has(t)); s.append(el('span', '', ad), i);
    i.onchange = async () => {
      const yeniK = new Set(kapali); l.forEach(t => i.checked ? yeniK.delete(t) : yeniK.add(t)); kutu.querySelectorAll('input').forEach(x => { x.disabled = true; });
      try { await dene(sb.rpc('bildirim_ayarla', { p_kapali: [...yeniK] })); kapali = yeniK; } catch (e) { i.checked = !i.checked; not(cevir(e)); }
      kutu.querySelectorAll('input').forEach(x => { x.disabled = false; });
    };
    return s;
  }));
};
const engelListe = async () => {

  const kutu = $('d-engel'); kutu.textContent = 'Yükleniyor…';
  try {
    const l = await dene(sb.from('engeller').select('engellenen, profiller!engeller_engellenen_fkey(kullanici_adi)'));
    if (!l.length) { kutu.textContent = 'Kimseyi engellemedin.'; return; }
    kutu.replaceChildren(...l.map(x => {
      const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('button');
      d.className = 'eng'; a.textContent = '@' + (x.profiller?.kullanici_adi || 'bilinmeyen'); b.type = 'button'; b.className = 'l'; b.textContent = 'Engeli kaldır';
      b.onclick = async () => { b.disabled = true; try { await dene(sb.from('engeller').delete().eq('engellenen', x.engellenen).eq('engelleyen', ben.id)); not('Engel kaldırıldı'); engelTaze = true; engelListe(); } catch (e) { b.disabled = false; not(cevir(e)); } };
      d.append(a, b); return d;
    }));
  } catch (e) { kutu.textContent = 'Liste yüklenemedi.'; }
};

// Yazıdaki @isim ve #etiket basılabilir olur
const baglantili = (metin, kutu) => {
  for (const x of metin.split(/([@#][\p{L}\p{N}_.]+)/u)) {
    const ad = x.slice(1).toLocaleLowerCase('tr').replace(/\.+$/, '');
    if (!(x[0] === '@' && AD.test(ad) || x[0] === '#' && ad)) { kutu.append(x); continue; }
    const b = el('button', 'bag', x); b.type = 'button';
    b.onclick = () => x[0] === '@' ? kisiAc(ad) : ilerleGit(() => araAc('#' + ad)); kutu.append(b);
  }
  return kutu;
};
const kisiAc = async ad => {
  const { data, error } = await sb.from('profiller').select('*').eq('kullanici_adi', ad).maybeSingle();
  if (!ben) return; if (!data) return not(error ? 'Profil açılamadı, tekrar dene' : 'Böyle bir kişi yok');
  const r = await imzala('profil', [data.resim].filter(Boolean)).catch(() => ({})); ilerleGit(() => profilAc(data, r[data.resim]));
};
// Takip ve takipçi listesi
let tListe = null, tNo = 0;
const takipListe = async (k, takipci) => {
  tListe = [k, takipci]; const no = ++tNo, kutu = $('t-liste'); $('t-bas').textContent = takipci ? 'Takipçiler' : 'Takip edilenler';
  kutu.replaceChildren(el('p', 'bos', 'Yükleniyor…')); git('tlist');
  try {
    const l = (await dene(sb.rpc('takip_listesi', { p_kisi: k.id, p_takipci: takipci }))).map(x => x.kisi);
    const pr = l.length ? await dene(sb.from('profiller').select('*').in('id', l)) : [], r = await imzala('profil', pr.map(x => x.resim).filter(Boolean));
    if (no !== tNo) return; pr.sort((a, b) => l.indexOf(a.id) - l.indexOf(b.id));
    if (!pr.length) return kutu.replaceChildren(el('p', 'bos', kilitli(k) ? '🔒 Bu hesap gizli. Listeyi sadece takipçileri görür.' : takipci ? 'Henüz takipçisi yok.' : 'Henüz kimseyi takip etmiyor.'));
    kutu.replaceChildren(...pr.map(x => {
      let b; if (x.id !== ben.id) { b = el('button', 'ku'); const yaz = () => takipDugme(b, x); yaz(); b.onclick = async () => { b.disabled = true; await takipDegis(x, yaz); b.disabled = false; }; }
      if (b && takipci && k.id === ben.id) {
        const iki = el('span', 'iki'), c = el('button', 'l', 'Çıkar'); iki.append(b, c); b = iki;
        c.onclick = () => soru('@' + x.kullanici_adi + ' takipçilerinden çıkarılsın mı?', 'Ona haber verilmez.', [['Çıkar', async () => { await dene(sb.rpc('takipci_cikar', { p_kisi: x.id })); ben.takipci = Math.max(0, (ben.takipci || 0) - 1); not('Takipçilerinden çıkarıldı'); takipListe(k, true); }, 1]]);
      }
      return kisiSatir(x, r[x.resim], x.id === ben.id ? 'Sen' : say(x.takipci || 0) + ' takipçi', b);
    }));
  } catch (e) { if (no === tNo) kutu.replaceChildren(el('p', 'bos', 'Liste yüklenemedi, tekrar dene.')); }
};
$('t-geri').onclick = () => geriGit();
// Paylaşımın yazısını ve etiketlerini sonradan değiştirme
const etiketAyir = x => [...new Set(x.split(/[\s,#]+/).map(y => y.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 25)).filter(Boolean))];
let duzP = null;
const payDuzAc = p => { duzP = p; $('w-yazi').value = p.aciklama; $('w-etk').value = p.etiketler.join(' '); $('w-yazi').oninput(); alanHata($('w-etk'), ''); $('pduz').querySelector('.hata').textContent = ''; git('pduz'); };
$('w-yazi').oninput = () => { $('w-say').textContent = $('w-yazi').value.length + '/150'; };
$('w-vaz').onclick = () => geriGit();

// Beğeni
const KALP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/></svg>';
const BALON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6 3 2 6.500 2 11c0 2.600 1.400 4.900 3.600 6.300L5 22l5-3.200q1 .2 2 .2c6 0 10-3.500 10-8s-4-8-10-8z"/></svg>';
const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4l9 8-9 8v-5c-5 0-8 1.500-11 5 1-7 5-11 11-11z"/></svg>';
const NOKTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/></svg>';
const say = n => n < 1000 ? String(n) : (n / 1000).toFixed(1).replace('.', ',') + ' B';
const begendiklerim = async (tablo, alan, idler) => {
  if (!idler.length) return new Set();
  const { data } = await sb.from(tablo).select(alan).eq('kisi', ben.id).in(alan, idler);
  return new Set((data || []).map(x => x[alan]));
};
// Ekranda hemen değişir, kaydedilemezse geri alınır
const begeniDegis = async (tablo, alan, o, yaz) => {
  if (o.bekle) return;
  const degis = () => { o.begendim = !o.begendim; o.begeni = Math.max(0, (o.begeni || 0) + (o.begendim ? 1 : -1)); yaz(); };
  o.bekle = true; degis();
  const t = sb.from(tablo), { error } = await (o.begendim ? t.insert({ [alan]: o.id }) : t.delete().eq(alan, o.id).eq('kisi', ben.id));
  if (error && error.code !== '23505') { degis(); not('Beğeni kaydedilemedi, tekrar dene'); }
  o.bekle = false;
};

// Yorumlar
let yorP = null, yorYaz = null, yorumlar = [], yanit = null, yorResim = {};
const once = t => { const d = (Date.now() - new Date(t)) / 60000; return d < 1 ? 'şimdi' : d < 60 ? Math.floor(d) + ' dk' : d < 1440 ? Math.floor(d / 60) + ' sa' : Math.floor(d / 1440) + ' gün'; };
function yorKapat() { yorP = null; $('yor').hidden = $('y-perde').hidden = true; }
$('y-kapat').onclick = $('y-perde').onclick = yorKapat;
const yanitla = y => { yanit = y; $('y-kime').hidden = !y; if (y) $('y-kime').firstElementChild.textContent = '@' + y.profiller.kullanici_adi + ' kişisine yanıt'; };
$('y-vaz').onclick = () => yanitla(null);
$('y-metin').oninput = () => { $('y-yolla').disabled = !$('y-metin').value.trim(); };
const yorSatir = y => {
  const d = el('div', 'y' + (y.ust ? ' alt2' : '')), a = y.profiller, f = el('span', 'yuz'), o = el('div'), is = el('div', 'is'), kb = el('button', 'kb');
  yuzCiz(f, a.id === ben.id ? benResim : yorResim[a.resim], a.kullanici_adi);
  const dugme = (yazi, fn) => { const b = el('button', '', yazi); b.onclick = fn; is.append(b); };
  is.append(el('span', '', once(y.olusturma)));
  if (!yorP.yorum_kapali) dugme('Yanıtla', () => { yanitla(y); $('y-metin').focus(); });
  if (y.kisi === ben.id || yorP.sahip === ben.id) dugme('Sil', async e => {
    e.target.disabled = true; const p = yorP;
    try {
      await dene(sb.from('yorumlar').delete().eq('id', y.id));
      const once_ = yorumlar.length; yorumlar = yorumlar.filter(x => x.id !== y.id && x.ust !== y.id);
      p.yorum = Math.max(0, p.yorum - (once_ - yorumlar.length)); yorYaz(); if (yanit === y || yanit?.ust === y.id) yanitla(null); if (yorP === p) yorCiz();
    } catch (x) { e.target.disabled = false; not(cevir(x)); }
  });
  if (y.kisi !== ben.id) dugme('Şikayet et', () => sikayetSor('yorum', y.id));
  if (yorP.sahip === ben.id && !y.ust) dugme(yorP.sabit === y.id ? 'Sabitlemeyi kaldır' : 'Sabitle', async e => {
    e.target.disabled = true; const p = yorP, yeniS = p.sabit === y.id ? null : y.id;
    try { await dene(sb.rpc('yorum_sabitle', { p_paylasim: p.id, p_yorum: yeniS })); p.sabit = yeniS; not(yeniS ? 'Yorum en üste sabitlendi' : 'Sabitleme kaldırıldı'); if (yorP === p) { yorCiz(); $('y-liste').scrollTop = 0; } } catch (x) { e.target.disabled = false; not(cevir(x)); }
  });
  const kad = el('button', 'kad', a.kullanici_adi); kad.onclick = () => ilerleGit(() => profilAc(a, yorResim[a.resim])); if (yorP.sabit === y.id) o.append(el('span', 'sbt', '📌 Sabitlendi')); o.append(kad, baglantili(y.metin, el('p')), is);
  kb.innerHTML = KALP + '<span></span>'; kb.setAttribute('aria-label', 'Yorumu beğen');
  const yaz = () => { kb.classList.toggle('ok', !!y.begendim); kb.setAttribute('aria-pressed', !!y.begendim); kb.lastChild.textContent = y.begeni ? say(y.begeni) : ''; };
  kb.onclick = () => begeniDegis('yorum_begenileri', 'yorum', y, yaz); yaz();
  d.append(f, o, kb); y.satir = d; return d;
};
const yorCiz = () => {
  $('y-bas').textContent = yorP.yorum ? say(yorP.yorum) + ' yorum' : 'Yorumlar';
  const ana = yorumlar.filter(y => !y.ust).reverse(); ana.sort((a, b) => (b.id === yorP.sabit) - (a.id === yorP.sabit));
  if (!ana.length) return $('y-liste').replaceChildren(el('p', 'bos', yorP.yorum_kapali ? 'Henüz yorum yok.' : 'Henüz yorum yok. İlk yorumu sen yaz.'));
  $('y-liste').replaceChildren(...ana.flatMap(y => [y, ...yorumlar.filter(x => x.ust === y.id)]).map(yorSatir));
};
const YORUM = '*, profiller!yorumlar_kisi_fkey(*)';
const yorAc = async (p, yaz) => {
  yorP = p; yorYaz = yaz; yorumlar = []; $('y-form').hidden = !!p.yorum_kapali; $('y-kapali').hidden = !p.yorum_kapali; yanitla(null); $('y-metin').value = ''; $('y-yolla').disabled = true;
  $('y-bas').textContent = 'Yorumlar'; $('y-liste').replaceChildren(el('p', 'bos', 'Yükleniyor…'));
  $('yor').hidden = $('y-perde').hidden = false; $('y-kapat').focus({ preventScroll: true });
  try {
    const l = (await dene(sb.from('yorumlar').select(YORUM).eq('paylasim', p.id).order('olusturma', { ascending: false }).limit(300))).reverse().filter(y => y.kisi === ben.id || !yasakli(y.metin));
    const [b, r] = await Promise.all([begendiklerim('yorum_begenileri', 'yorum', l.map(y => y.id)), imzala('profil', [...new Set(l.map(y => y.profiller.resim).filter(Boolean))])]);
    if (yorP !== p) return;
    l.forEach(y => { y.begendim = b.has(y.id); }); yorResim = r; yorumlar = l; yorCiz();
  } catch (e) { if (yorP === p) $('y-liste').replaceChildren(el('p', 'bos', 'Yorumlar yüklenemedi. Kapatıp tekrar aç.')); }
};
$('y-form').onsubmit = async e => {
  e.preventDefault(); const metin = $('y-metin').value.trim(), p = yorP; if (!metin || $('y-yolla').disabled) return;
  $('y-yolla').disabled = true;
  try {
    const ek = yanit?.ust ? '@' + yanit.profiller.kullanici_adi + ' ' : '';
    const y = await dene(sb.from('yorumlar').insert({ paylasim: p.id, ust: yanit ? yanit.ust || yanit.id : null, metin: (ek + metin).slice(0, 150) }).select(YORUM).single());
    p.yorum = (p.yorum || 0) + 1;
    if (yorP !== p) return;
    yorYaz(); yorumlar.push(y); $('y-metin').value = ''; yanitla(null); yorCiz(); y.satir.scrollIntoView({ block: 'nearest' });
  } catch (x) { not(cevir(x)); $('y-yolla').disabled = !$('y-metin').value.trim(); }
};
addEventListener('keydown', e => { if (hikAcik) return hikTus(e); if (e.key === 'Escape') { if (!$('soru').hidden) $('soru').hidden = true; else if (buyukM) buyukKapat(); else { yorKapat(); gonKapat(); } } });

// Ana akış
const akis = $('akis');
let sira = [], aktif = -1, akisNo = 0, dahaVar = false, yukleniyor = false, sessiz = false;
// Tek bir oynatıcı videodan videoya taşınır: iPhone ses iznini böyle hatırlar, yalnızca bakılan video indirilir
const oyn = document.createElement('video');
oyn.loop = oyn.playsInline = true; oyn.setAttribute('playsinline', '');
const doldur = (m, w, h) => m.classList.toggle('dolu', w / h < .7);
oyn.onloadedmetadata = () => doldur(oyn, oyn.videoWidth, oyn.videoHeight);
oyn.ontimeupdate = () => { const i = oyn.parentNode?.querySelector('.sure:not(.tut) i'); if (i && oyn.duration) i.style.width = oyn.currentTime / oyn.duration * 100 + '%'; };
// Veri beklenirken dönen halka
const bekliyor = x => oyn.parentNode?.classList.toggle('yuk', x);
oyn.onwaiting = oyn.onloadstart = () => bekliyor(true); oyn.onplaying = oyn.oncanplay = oyn.onseeked = () => bekliyor(false);
const takipYaz = () => sira.forEach(s => s.takip());
const sesYaz = () => akis.querySelectorAll('.ses').forEach(b => { b.lastElementChild.textContent = sessiz ? 'Sessiz' : 'Sesli'; b.setAttribute('aria-label', sessiz ? 'Sesi aç' : 'Sesi kapat'); b.style.opacity = sessiz ? .7 : 1; });
const oynat = () => {
  oyn.muted = sessiz;
  oyn.play().catch(e => { if (e.name === 'NotAllowedError' && !sessiz) { sessiz = true; sesYaz(); oynat(); } else if (e.name === 'NotAllowedError') oyn.parentNode?.classList.add('dur'); });
};
// Akış görünmüyorsa video durur, dönünce sürer
function akisDurum() {
  if (simdi !== 'akis' || document.hidden || hikAcik) return oyn.pause();
  const s = sira[aktif]; if (!s) return;
  akis.scrollTop = s.kutu.offsetTop;
  if (s.p.tur === 'video' && !s.kutu.classList.contains('dur')) oynat();
}
document.addEventListener('visibilitychange', akisDurum);
let izSaat = 0; const izlenen = new Set();
const sec = n => {
  if (n === aktif || !sira[n]) return;
  sira[aktif]?.kutu.classList.remove('dur', 'yuk');
  aktif = n; const { p, kutu, adres } = sira[n];
  oyn.pause();
  if (p.tur === 'video' && adres) {
    kutu.insertBefore(oyn, kutu.querySelector('.tap')); oyn.src = adres;
    oyn.onerror = () => { if (oyn.parentNode === kutu) { bekliyor(false); kutu.querySelector('.bilgi p').textContent = 'Bu video bu cihazda açılamadı'; } };
    if (simdi === 'akis') oynat();
  } else {
    oyn.remove(); oyn.removeAttribute('src'); oyn.load();
    const m = kutu.querySelector('img.tam'); if (m && !m.src && adres) m.src = adres; kutu.querySelectorAll('.kr img').forEach(x => { if (x.dataset.src) { x.src = x.dataset.src; x.dataset.src = ''; } });
  }
  clearTimeout(izSaat); if (p.sahip !== ben.id && !izlenen.has(p.id)) izSaat = setTimeout(() => { if (sira[aktif]?.p === p && simdi === 'akis' && !document.hidden) { izlenen.add(p.id); sb.rpc('izledim', { p_paylasim: p.id }).then(() => {}, () => {}); } }, 2000);
  if (n >= sira.length - 3) akisYukle(false);
};
const goz = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting && simdi === 'akis') sec(sira.findIndex(s => s.kutu === x.target)); }), { root: akis, threshold: .6 });
const el = (tur, sinif, yazi) => { const x = document.createElement(tur); if (sinif) x.className = sinif; if (yazi) x.textContent = yazi; return x; };
const kart = (p, kapak, adres, resim, ekler = []) => {
  const kutu = el('section', 'v'), k = p.profiller;
  const ekleResim = (sinif, src) => { const m = new Image(); m.className = sinif; m.alt = ''; m.onload = () => doldur(m, m.naturalWidth, m.naturalHeight); if (src) m.src = src; kutu.append(m); };
  if (kapak) ekleResim('', kapak);
  if (p.tur === 'foto' && !ekler.length) ekleResim('tam', '');
  const tap = el('button', 'tap'); tap.setAttribute('aria-label', p.tur === 'video' ? 'Durdur veya oynat' : 'Fotoğraf');
  let bek = 0; // bir dokunuş durdurur, iki dokunuş beğenir
  // Basılı tutunca 2x hız
  let tutSaat = 0, hizli = false;
  if (p.tur === 'video') kutu.append(el('span', 'hz', '2x hız'));
  tap.oncontextmenu = e => e.preventDefault();
  tap.onpointerdown = () => { hizli = false; tutSaat = setTimeout(() => { if (p.tur === 'video' && oyn.parentNode === kutu && !oyn.paused) { hizli = true; oyn.playbackRate = 2; kutu.classList.add('hiz'); } }, 400); };
  tap.onpointerup = tap.onpointercancel = tap.onpointerleave = () => { clearTimeout(tutSaat); if (kutu.classList.contains('hiz')) { oyn.playbackRate = 1; kutu.classList.remove('hiz'); } };
  tap.onclick = e => {
    if (hizli) { hizli = false; return; }
    if (bek) {
      clearTimeout(bek); bek = 0; if (!p.begendim) begen();
      const k = document.createElement('div'), q = kutu.getBoundingClientRect(); k.innerHTML = KALP; const g = k.firstChild;
      g.setAttribute('class', 'kalp'); g.style.left = e.clientX - q.left + 'px'; g.style.top = e.clientY - q.top + 'px';
      kutu.append(g); setTimeout(() => g.remove(), 800);
    } else bek = setTimeout(() => { bek = 0; if (p.tur !== 'video' || oyn.parentNode !== kutu) return; if (kutu.classList.toggle('dur')) oyn.pause(); else oynat(); }, 240);
  };
  // Birden fazla fotoğraf yana kaydırılır
  if (ekler.length) {
    const l = [adres, ...ekler], kr = el('div', 'kr'), nk = el('div', 'nk'), kac = el('span', 'kac'), oklar = [['g', '‹', 'Önceki', -1], ['i', '›', 'Sonraki', 1]].map(([s, y, a, d]) => { const b = el('button', 'yn ' + s, y); b.setAttribute('aria-label', a + ' fotoğraf'); b.onclick = () => kr.scrollBy({ left: d * kr.clientWidth, behavior: 'smooth' }); return b; });
    l.forEach((a, n) => { const s = el('div'), m = new Image(); m.alt = 'Fotoğraf ' + (n + 1); m.draggable = false; m.dataset.src = a || ''; m.onload = () => doldur(m, m.naturalWidth, m.naturalHeight); if (!n && kapak) m.src = kapak; s.append(m); kr.append(s); nk.append(el('i')); });
    const yazN = () => { const n = Math.round(kr.scrollLeft / (kr.clientWidth || 1)); kac.textContent = n + 1 + '/' + l.length; [...nk.children].forEach((i, x) => i.classList.toggle('ok', x === n)); oklar[0].hidden = !n; oklar[1].hidden = n === l.length - 1; };
    kr.onscroll = yazN; kr.onclick = tap.onclick; yazN(); kutu.classList.add('cok'); kutu.append(kr, nk, kac, ...oklar); tap.hidden = true;
  }
  const bilgi = el('div', 'bilgi'), ad = el('button', '', '@' + k.kullanici_adi), ust2 = el('div', 'ust2'), yazi = el('p', p.aciklama ? 'kis' : ''); baglantili(p.aciklama, yazi);
  const izl = el('small', '', once(p.olusturma) + (p.izlenme ? ' · ' + say(p.izlenme) + ' izlenme' : '')); ust2.append(ad, izl); if (p.planli) bilgi.append(el('div', 'pln', '🕒 Planlandı: ' + planTarih(p.planli))); bilgi.append(ust2, yazi); yazi.onclick = e => { if (!e.target.closest('.bag')) yazi.classList.toggle('kis'); }; // uzun açıklama dokununca açılır
  if (p.anket) {
    const k2 = el('div', 'ank'), ciz = () => {
      const oy = p.anket_oy || [], top = p.anket.reduce((t, _, n) => t + (oy[n] || 0), 0);
      k2.replaceChildren(el('b', '', p.anket_soru), ...p.anket.map((yaz2, n) => {
        const b = el(p.oyum ? 'div' : 'button', 'se' + (p.oyum === n + 1 ? ' ben' : '')); b.append(el('i'), el('span', '', yaz2));
        if (p.oyum) { const o = top ? Math.round((oy[n] || 0) / top * 100) : 0; b.style.setProperty('--o', o + '%'); b.append(el('em', '', '%' + o)); if (p.oyum === n + 1) b.setAttribute('aria-label', yaz2 + ', senin oyun, yüzde ' + o); }
        else { b.style.setProperty('--o', '0%'); b.onclick = async () => { if (p.bekleOy) return; p.bekleOy = true; const { data, error } = await sb.rpc('oy_ver', { p_paylasim: p.id, p_secim: n + 1 }); p.bekleOy = false; if (error) return not('Oy verilemedi, tekrar dene'); p.anket_oy = data.oy; p.oyum = data.secim; ciz(); }; }
        return b;
      }), el('small', '', p.oyum ? say(top) + ' oy' : 'Sonucu görmek için oy ver'));
    };
    ciz(); bilgi.prepend(k2);
  }
  if (p.etiketler.length) { const e = el('div', 'e'); p.etiketler.forEach(t => { const b = el('button', '', '#' + t); b.onclick = () => ilerleGit(() => araAc('#' + t)); e.append(b); }); bilgi.append(e); }
  const yan = el('div', 'yan'), y = el('button', 'yuz'); y.setAttribute('aria-label', k.kullanici_adi + ' profili'); yuzCiz(y, resim, k.kullanici_adi);
  const av = el('div', 'av'), tk = el('button', 'tk'); av.append(y); yan.append(av);
  if (p.sahip !== ben.id) { tk.append(el('i', '', '+')); tk.setAttribute('aria-label', k.kullanici_adi + ' kişisini takip et'); av.append(tk); tk.onclick = async () => { tk.disabled = true; await takipDegis(k, () => { if (takipte.has(k.id)) not('@' + k.kullanici_adi + ' takip ediliyor'); }); tk.disabled = false; }; }
  const takip = () => { tk.hidden = takipte.has(p.sahip); }; takip();
  ad.onclick = y.onclick = () => ilerleGit(() => profilAc(k, resim));
  const dugme = (ad, svg, sinif) => { const x = el('button', 'ek ' + (sinif || '')); x.setAttribute('aria-label', ad); x.innerHTML = svg + '<span></span>'; yan.append(x); return x; };
  const kb = dugme('Beğen', KALP), yb = dugme('Yorumlar', BALON);
  const yaz = () => { kb.classList.toggle('ok', p.begendim); kb.setAttribute('aria-pressed', p.begendim); kb.lastChild.textContent = say(p.begeni || 0); yb.lastChild.textContent = say(p.yorum || 0); };
  const begen = () => begeniDegis('begeniler', 'paylasim', p, yaz);
  kb.onclick = begen; yb.onclick = () => yorAc(p, yaz); yaz();
  const gb = dugme('Gönder', OK); gb.lastChild.textContent = 'Gönder'; gb.onclick = () => p.planli ? not('Yayına girince gönderebilirsin') : gonAc(p);
  dugme('Diğer seçenekler', NOKTA).onclick = async () => {
    const kayitli = await begendiklerim('kaydedilenler', 'paylasim', [p.id]).then(x => x.has(p.id), () => false);
    const kaydet = [kayitli ? 'Kaydedilenlerden çıkar' : 'Kaydet', async () => {
      const t = sb.from('kaydedilenler'), { error } = await (kayitli ? t.delete().eq('paylasim', p.id).eq('kisi', ben.id) : t.insert({ paylasim: p.id }));
      if (error && error.code !== '23505') throw error; not(kayitli ? 'Kaydedilenlerden çıkarıldı' : 'Kaydedildi, profilinde bulabilirsin');
    }];
    soru('@' + k.kullanici_adi, '', p.sahip === ben.id
      ? p.planli ? [['Şimdi yayınla', async () => { await dene(sb.rpc('plan_degis', { p_paylasim: p.id, p_zaman: null })); p.planli = null; not('Paylaşımın yayında'); gecmis = []; akisSek('k'); akisYukle(true); git('akis'); }], ['Zamanı değiştir', () => planDegisSor(p)], ['Açıklamayı düzenle', () => { ilerleGit(() => payDuzAc(p)); }], ['Sil', () => paylasimSil(p), 1]] : [['İstatistikler', () => { ilerleGit(() => istaAc(p)); }], kaydet, ['Açıklamayı düzenle', () => { ilerleGit(() => payDuzAc(p)); }], ['Listeye ekle', () => listeyeEkle(p)], [p.profil_sabit ? 'Profil sabitlemesini kaldır' : 'Profile sabitle', () => profilSabit(p)], [p.yorum_kapali ? 'Yorumları aç' : 'Yorumları kapat', async () => { const y = !p.yorum_kapali; await dene(sb.from('paylasimlar').update({ yorum_kapali: y }).eq('id', p.id)); p.yorum_kapali = y; not(y ? 'Yeni yorumlar kapatıldı' : 'Yorumlar açıldı'); }], ['Sil', () => paylasimSil(p), 1]]
      : [kaydet, ['İlgilenmiyorum', async () => { const { error } = await sb.from('ilgisizler').insert({ paylasim: p.id }); if (error && error.code !== '23505') throw error; ilgisiz.unshift(p.id); if (liste) not('Keşfet\'te artık çıkmayacak'); else { akisCikar(p.id); not('Bunu bir daha göstermeyeceğiz'); } }], ['Paylaşımı şikayet et', () => sikayetSor('paylasim', p.id)], ['Kişiyi engelle', () => engelSor(k)]]);
  };
  kutu.append(tap, bilgi, yan);
  if (p.tur === 'video') {
    const b = el('button', 'ses'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9zM16 8c2.500 2 2.500 6 0 8l1.300 1.500c4-3 4-8 0-11z"/></svg><span></span>';
    b.onclick = () => { sessiz = !sessiz; oyn.muted = sessiz; sesYaz(); if (!kutu.classList.contains('dur')) oynat(); };
    yan.append(b); const s = el('div', 'sure'), i = el('i'); s.append(i); kutu.append(s); s.setAttribute('aria-hidden', 'true');
    // Alttaki çizgiden ileri geri sarma
    const yer = e => { const q = s.getBoundingClientRect(), o = Math.min(1, Math.max(0, (e.clientX - q.left) / q.width)); i.style.width = o * 100 + '%'; return o; };
    s.onpointerdown = e => { if (oyn.parentNode !== kutu) return; s.setPointerCapture(e.pointerId); s.classList.add('tut'); yer(e); };
    s.onpointermove = e => { if (s.classList.contains('tut')) yer(e); };
    s.onpointerup = e => { if (!s.classList.contains('tut')) return; s.classList.remove('tut'); if (oyn.parentNode === kutu && oyn.duration) oyn.currentTime = Math.min(yer(e) * oyn.duration, oyn.duration - .1); };
    s.onpointercancel = () => s.classList.remove('tut');
  }
  return { p, kutu, adres, takip };
};
const akisYazi = m => { akis.querySelector('#a-bos')?.remove(); if (m) { const x = el('p', '', m); x.id = 'a-bos'; akis.append(x); } };
function akisTemizle() { akisNo++; goz.disconnect(); oyn.pause(); oyn.remove(); oyn.removeAttribute('src'); oyn.load(); sira = []; aktif = -1; dahaVar = false; yukleniyor = false; akis.replaceChildren(); }
const imzala = async (kova, yollar) => {
  if (!yollar.length) return {};
  const l = await dene(sb.storage.from(kova).createSignedUrls(yollar, 86400));
  return Object.fromEntries(l.filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
};
// Paylaşımların beğeni bilgisini ve imzalı adreslerini alıp akışa ekler
const oylarim = async idler => new Map(idler.length ? ((await sb.from('anket_oylar').select('paylasim, secim').eq('kisi', ben.id).in('paylasim', idler)).data || []).map(x => [x.paylasim, x.secim]) : []);
const akisEkle = async (l, no) => {
  const [b, a, r, o] = await Promise.all([
    begendiklerim('begeniler', 'paylasim', l.map(p => p.id)),
    imzala('paylasim', l.flatMap(p => [p.yol, p.kapak, ...(p.ekler || [])]).filter(Boolean)),
    imzala('profil', [...new Set(l.map(p => p.profiller.resim).filter(Boolean))]),
    oylarim(l.filter(p => p.anket).map(p => p.id))
  ]);
  if (no !== akisNo) return false;
  akisYazi('');
  for (const p of l) { p.begendim = b.has(p.id); p.oyum = o.get(p.id); const s = kart(p, a[p.kapak], a[p.yol], r[p.profiller.resim], (p.ekler || []).map(x => a[x]).filter(Boolean)); sira.push(s); akis.append(s.kutu); goz.observe(s.kutu); }
  sesYaz(); return true;
};
// Keşfet herkesin, Takip yalnızca takip ettiklerinin paylaşımlarını gösterir
let akisTur = 'k', ilgisiz = [], akisSon = '';
const ilgisizAl = async () => { const id = ben.id, { data } = await sb.from('ilgisizler').select('paylasim').eq('kisi', id).order('olusturma', { ascending: false }).limit(100); if (ben?.id !== id || !data?.length) return; ilgisiz = data.map(x => x.paylasim); if (!liste) ilgisiz.forEach(akisCikar); };
const bosYazi = () => akisTur === 't' ? (takipte.size ? 'Takip ettiklerin henüz bir şey paylaşmadı.' : 'Henüz kimseyi takip etmiyorsun. Keşfet\'te beğendiğin kişilerin resmindeki + işaretine bas.') : A.kelime.length ? 'Gösterilecek paylaşım yok. Gizlediğin kelimeleri Ayarlar\'dan değiştirebilirsin.' : 'Henüz paylaşım yok. İlkini eklemek için + butonuna bas.';
const akisSek = t => { akisTur = t; $('a-kes').setAttribute('aria-selected', t === 'k'); $('a-tak').setAttribute('aria-selected', t === 't'); };
$('a-kes').onclick = () => { akisSek('k'); akisYukle(true); }; $('a-tak').onclick = () => { akisSek('t'); akisYukle(true); };
async function akisYukle(bastan) {
  if (!ben || !bastan && (yukleniyor || !dahaVar)) return;
  if (bastan) { akisTemizle(); liste = null; engelTaze = false; akisYazi('Yükleniyor…'); }
  const no = akisNo; yukleniyor = true;
  try {
    let q = sb.from('paylasimlar').select(SECIM).is('planli', null).order('olusturma', { ascending: false }).limit(10);
    if (akisTur === 't') q = q.in('sahip', [...takipte]); else if (ilgisiz.length) q = q.not('id', 'in', '(' + ilgisiz.slice(0, 100).join() + ')');
    if (!bastan) q = q.lt('olusturma', akisSon);
    const ham = akisTur === 't' && !takipte.size ? [] : await dene(q), l = ham.filter(p => p.sahip === ben.id || !yasakli(p.aciklama, p.anket_soru, ...p.etiketler));
    if (!await akisEkle(l, no)) return;
    if (ham.length) akisSon = ham.at(-1).olusturma; dahaVar = ham.length === 10;
    if (dahaVar && sira.length < 3) { yukleniyor = false; const bos = !sira.length; if (bos) akisYazi('Yükleniyor…'); else if (bastan) { akis.scrollTop = 0; sec(0); } await akisYukle(false); if (no === akisNo && bos) { if (sira.length) { akis.scrollTop = 0; sec(0); } else if (!dahaVar) akisYazi(bosYazi()); } return; }
    if (!sira.length) akisYazi(bosYazi());
    else if (bastan) { akis.scrollTop = 0; sec(0); }
  } catch (e) { if (no === akisNo && !sira.length) akisYazi('Akış yüklenemedi. Ana sayfaya basıp tekrar dene.'); }
  if (no === akisNo) yukleniyor = false;
}
// Profil, arama ya da bildirimden seçilen paylaşımları akış gibi açar
async function akisListe(l, i) {
  akisTemizle(); liste = l; akisYazi('Yükleniyor…'); git('akis');
  const no = akisNo;
  try { if (await akisEkle(l, no) && l.length) { akis.scrollTop = sira[i].kutu.offsetTop; sec(i); return true; } } catch (e) { if (no === akisNo) akisYazi('Açılamadı. Geri dönüp tekrar dene.'); }
}

function akisCikar(id) {
  const i = sira.findIndex(s => s.p.id === id); if (i < 0) return;
  const [s] = sira.splice(i, 1); goz.unobserve(s.kutu);
  if (i === aktif) { oyn.pause(); oyn.remove(); aktif = -1; s.kutu.remove(); sec(Math.min(i, sira.length - 1)); akisDurum(); } else { s.kutu.remove(); if (i < aktif) aktif--; }
  if (!sira.length && !liste) akisYazi(bosYazi());
}

// Gönder penceresi: karşılıklı takip edilen kişilere mesaj olarak ya da bağlantıyla
let gonP = null;
const GONDERI = 'Bir paylaşım gönderdi';
function gonKapat() { gonP = null; $('gon').hidden = $('g-perde').hidden = true; }
$('g-kapat').onclick = $('g-perde').onclick = gonKapat;
$('g-dis').onclick = () => { const p = gonP; gonKapat(); gonder(p); };
const gonAc = async p => {
  gonP = p; const kutu = $('g-liste'); kutu.replaceChildren(el('p', 'bos', 'Yükleniyor…'));
  $('gon').hidden = $('g-perde').hidden = false; $('g-kapat').focus({ preventScroll: true });
  try {
    const [as_, gl] = await Promise.all([arkadasAl(), grupAl()]), ark = [...as_], l = ark.length ? await dene(sb.from('profiller').select('*').in('id', ark).order('kullanici_adi')) : [];
    const r = await imzala('profil', l.map(k => k.resim).filter(Boolean));
    if (gonP !== p) return;
    gl.sort((a, b) => a.olusturma < b.olusturma ? 1 : -1);
    if (!l.length && !gl.length) return kutu.replaceChildren(el('p', 'bos', 'Birbirinizi takip ettiğin kişiler burada çıkar. Şimdilik bağlantıyla paylaşabilirsin.'));
    kutu.replaceChildren(...[...gl, ...l].map(k => {
      const b = el('button', 'ku', 'Gönder');
      const yolla = async () => {
        if (b.disabled) return; b.disabled = true; b.textContent = 'Bekle…';
        const { error } = await mYolla(k, { metin: GONDERI, paylasim: p.id });
        b.textContent = error ? 'Gönder' : 'Gönderildi'; b.disabled = !error; if (error) not('Gönderilemedi, tekrar dene');
      };
      b.setAttribute('aria-live', 'polite'); b.onclick = yolla;
      if (k.grup) { const d = kisiSatir({ id: k.id, kullanici_adi: k.ad }, '', k.kisi_sayisi + ' kişi', b, yolla); grupYuz(d.querySelector('.yuz')); return d; }
      return kisiSatir(k, r[k.resim], '', b, yolla);
    }));
  } catch (e) { if (gonP === p) kutu.replaceChildren(el('p', 'bos', 'Kişiler yüklenemedi. Kapatıp tekrar aç.')); }
};

// Paylaşımın bağlantısını gönderir: telefonda paylaş menüsü, yoksa kopyalama
const gonder = p => baglantiGonder(ADRES + '?p=' + p.id, '@' + p.profiller.kullanici_adi + ' Movra\'da paylaştı');
const profilGonder = k => baglantiGonder(ADRES + '?u=' + encodeURIComponent(k.kullanici_adi), '@' + k.kullanici_adi + ' Movra\'da');
const baglantiGonder = async (url, text) => {
  if (navigator.share) {
    try { return await navigator.share({ title: 'Movra', text, url }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); not('Bağlantı kopyalandı'); } catch (e) { soru('Bağlantı', url, [], 'Kapat'); }
};
// Bağlantıyla gelinen paylaşımı açar, geri tuşu ana akışa döner
const baglantiAc = async id => {
  git('akis'); akisTemizle(); akisYazi('Yükleniyor…');
  const { data, error } = await sb.from('paylasimlar').select(SECIM).eq('id', id).maybeSingle();
  if (!ben) return;
  if (!data) { not(error ? 'Paylaşım açılamadı, bağlantıya tekrar bas' : 'Bu paylaşım silinmiş ya da sana açık değil'); akisYukle(true); return git('akis'); }
  gecmis = [() => { akisYukle(true); git('akis'); }]; akisListe([data], 0);
};

// Arama
let araNo = 0, araSaat;
const kisiSatir = (k, resim, alt, sag, tikla) => {
  const d = el('div', 'ks'), g = el('button', 'git'), y = el('span', 'yuz'), o = el('div');
  yuzCiz(y, k.id === ben.id ? benResim : resim, k.kullanici_adi); o.append(el('b', '', k.kullanici_adi), el('small', '', alt)); g.append(y, o);
  g.onclick = tikla || (() => ilerleGit(() => profilAc(k, resim))); d.append(g); if (sag) d.append(sag); return d;
};
const araYap = async () => {
  const no = ++araNo, ham = $('a-q').value.trim().toLocaleLowerCase('tr').replace(/^@/, ''), et = ham[0] === '#', q = et ? ham.slice(1) : ham;
  const kac = q.replace(/[\\%_]/g, '\\$&'), yeniden = () => sb.from('paylasimlar').select(SECIM).is('planli', null).order('begeni', { ascending: false }).order('olusturma', { ascending: false }).limit(30);
  try {
    const [e, k, v, ev] = await Promise.all([
      dene(sb.rpc('etiket_ara', { p_q: q })),
      et || !q ? [] : dene(sb.from('profiller').select('*').ilike('kullanici_adi', '%' + kac + '%').order('takipci', { ascending: false }).limit(10)),
      et && q ? [] : dene(q ? yeniden().ilike('aciklama', '%' + kac + '%') : yeniden()),
      q ? dene(yeniden().contains('etiketler', [q])) : []
    ]);
    const l = [...ev, ...v.filter(p => !ev.some(x => x.id === p.id))];
    const [a, r] = await Promise.all([imzala('paylasim', l.map(p => p.kapak).filter(Boolean)), imzala('profil', k.map(x => x.resim).filter(Boolean))]);
    if (no !== araNo) return;
    const kutu = $('a-sonuc'), ek = []; const baslik = m => ek.push(el('h1', 'altb', m));
    if (e.length) {
      baslik(q ? 'Etiketler' : 'Popüler etiketler'); const d = el('div', 'etl');
      e.forEach(x => { const b = el('button', '', '#' + x.etiket); b.append(el('small', '', x.adet + ' paylaşım')); b.onclick = () => araAc('#' + x.etiket); d.append(b); }); ek.push(d);
    }
    if (k.length) { baslik('Kişiler'); k.forEach(x => ek.push(kisiSatir(x, r[x.resim], say(x.takipci) + ' takipçi'))); }
    if (l.length) { baslik(q ? 'Videolar ve fotoğraflar' : 'Çok beğenilenler'); const d = el('div', 'izg'); izgaraCiz(d, l, a); ek.push(d); }
    if (!ek.length) ek.push(el('p', 'bos', q ? 'Sonuç bulunamadı. Başka bir kelime dene.' : 'Henüz aranacak bir şey yok.'));
    kutu.replaceChildren(...ek);
  } catch (x) { if (no === araNo) $('a-sonuc').replaceChildren(el('p', 'bos', cevir(x))); }
};
// Son aramalar yalnızca bu cihazda durur. Yarım yazılanlar değil, sonuca basılan ya da Ara'ya basılan kelimeler saklanır
const GEC = () => 'movra-arama-' + ben.id, gecOku = () => { try { const l = JSON.parse(localStorage.getItem(GEC())); return Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, 8) : []; } catch (e) { return []; } };
const gecYaz = l => { try { if (l.length) localStorage.setItem(GEC(), JSON.stringify(l)); else localStorage.removeItem(GEC()); } catch (e) {} };
const gecEkle = q => { q = q.trim().slice(0, 40); if (q.length > 1) gecYaz([q, ...gecOku().filter(x => x.toLocaleLowerCase('tr') !== q.toLocaleLowerCase('tr'))].slice(0, 8)); };
const gecCiz = () => {
  const l = $('a-q').value.trim() ? [] : gecOku(), kutu = $('a-gec'); kutu.hidden = !l.length; if (!l.length) return kutu.replaceChildren();
  const ub = el('div', 'ub'), t = el('button', 'l', 'Temizle'); t.onclick = () => { gecYaz([]); gecCiz(); }; ub.append(el('h1', '', 'Son aramalar'), t);
  kutu.replaceChildren(ub, ...l.map(q => { const d = el('div', 'gs'), b = el('button', '', q), x = el('button', '', '×'); x.setAttribute('aria-label', q + ' aramasını sil'); b.onclick = () => { gecEkle(q); araAc(q); }; x.onclick = () => { gecYaz(gecOku().filter(y => y !== q)); gecCiz(); }; d.append(b, x); return d; }));
};
$('a-sonuc').addEventListener('click', e => { if (e.target.closest('button') && $('a-q').value.trim()) gecEkle($('a-q').value); }, true);
$('a-q').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { gecEkle($('a-q').value); $('a-q').blur(); } };
const araAc = q => { if (q[0] === '#') gecEkle(q); $('a-q').value = q; gecCiz(); $('a-sonuc').replaceChildren(el('p', 'bos', 'Aranıyor…')); git('ara'); araYap(); };
$('m-ara').onclick = () => { gecmis = []; araAc(''); };
$('a-q').oninput = () => { gecCiz(); clearTimeout(araSaat); araSaat = setTimeout(araYap, 300); };

// Bildirimler
const HABER = { takip: 'seni takip etmeye başladı', paylasim: 'yeni bir paylaşım yaptı', begeni: 'paylaşımını beğendi', yorum: 'yorum yaptı', yanit: 'yorumuna yanıt verdi', yorum_begeni: 'yorumunu beğendi', bahset: 'senden bahsetti', kabul: 'takip isteğini kabul etti' };
let bilSek = 'b', yeniB = 0, yeniM = 0; // okunmamış bildirim ve mesaj sayıları
const noktaYaz = () => { $('nokta').hidden = !(yeniB || yeniM); $('b-bil').lastElementChild.hidden = !yeniB; $('b-mes').lastElementChild.hidden = !yeniM; };
// Kim ne zaman buradaydı: yalnız birbirini takip edenler için gelir
let sonGor = new Map();
const CEV = 130000, cevrim = id => Date.now() - (sonGor.get(id) || 0) < CEV;
const sonAl = async () => { const id = ben?.id; if (!id) return; const { data, error } = await sb.rpc('son_gorulme'); if (!error && ben?.id === id) { sonGor = new Map((data || []).map(x => [x.kisi, +new Date(x.son)])); sonYaz(); } };
const sonYaz = () => {
  const y = $('h-son'); if (sohK?.grup) { y.classList.remove('acik'); y.hidden = !sohUye; y.textContent = sohUye ? sohUye.length + ' kişi' : ''; return; }
  const t = sohK && sonGor.get(sohK.id); y.hidden = !t; if (!t) return;
  const c = cevrim(sohK.id); y.classList.toggle('acik', c); y.textContent = c ? 'Çevrimiçi' : 'Son görülme: ' + once(t) + ' önce';
};
let buradaSon = 0;
const buradaBak = () => { if (!ben || document.hidden) return; if (Date.now() - buradaSon > 55000) { buradaSon = Date.now(); sb.rpc('buradayim').then(() => {}, () => {}); } if (simdi === 'soh') sonAl().catch(() => {}); };
setInterval(buradaBak, 60000); document.addEventListener('visibilitychange', buradaBak);
const noktaBak = async () => {
  if (!ben || document.hidden) return;
  const kac = q => q.eq('okundu', false);
  const [b, m, g] = await Promise.all([
    kac(sb.from('bildirimler').select('id', { count: 'exact', head: true })),
    kac(sb.from('mesajlar').select('id', { count: 'exact', head: true }).eq('alan', ben.id)),
    grupAl().catch(() => null)
  ]);
  if (!ben) return;
  if (!b.error && !(simdi === 'bil' && bilSek === 'b')) yeniB = b.count || 0;
  if (!m.error && g) { const eski = yeniM; yeniM = (m.count || 0) + grupYeni(g); if (yeniM !== eski && simdi === 'bil' && bilSek === 'm') mesajKutusu(); }
  noktaYaz();
};
setInterval(noktaBak, 60000); document.addEventListener('visibilitychange', noktaBak);
const bilAc = x => {
  bilSek = x; $('b-bil').setAttribute('aria-selected', x === 'b'); $('b-mes').setAttribute('aria-selected', x === 'm');
  git('bil'); telYaz(); hikYukle(); if (x === 'b') bildirimler(); else mesajKutusu();
};
$('m-bil').onclick = () => { gecmis = []; bilAc(yeniM && !yeniB ? 'm' : 'b'); };
$('b-bil').onclick = () => bilAc('b'); $('b-mes').onclick = () => bilAc('m');
let kutuNo = 0;
const bildirimler = async () => {
  const no = ++kutuNo, kutu = $('b-liste'); kutu.replaceChildren(el('p', 'bos', 'Yükleniyor…'));
  try {
    const l = (await dene(sb.from('bildirimler').select('*, profiller!bildirimler_kimden_fkey(*), yorumlar!bildirimler_yorum_fkey(metin), paylasimlar!bildirimler_paylasim_fkey(' + SECIM + ')').order('olusturma', { ascending: false }).limit(50))).filter(b => b.profiller && (!b.paylasim || b.paylasimlar?.profiller) && HABER[b.tur]);
    if (l.some(b => b.tur === 'kabul')) await takipTazele();
    const [a, r] = await Promise.all([imzala('paylasim', [...new Set(l.map(b => b.paylasimlar?.kapak).filter(Boolean))]), imzala('profil', [...new Set(l.map(b => b.profiller.resim).filter(Boolean))])]);
    if (no !== kutuNo) return;
    const is = (await sb.from('istekler').select('*, profiller!istekler_isteyen_fkey(*)').eq('istenen', ben.id).order('olusturma', { ascending: false }).limit(50)).data?.filter?.(x => x.profiller) || [];
    if (is.length) Object.assign(r, await imzala('profil', is.map(x => x.profiller.resim).filter(x => x && !r[x])));
    if (no !== kutuNo) return;
    const istekler = is.length ? [el('h1', 'altb', 'Takip istekleri'), ...is.map(x => {
      const iki = el('span', 'iki'), ok = el('button', 'ku', 'Onayla'), sil = el('button', 'l', 'Sil'); iki.append(ok, sil);
      const yap = async (is2, m) => { ok.disabled = sil.disabled = true; try { await dene(is2()); not(m); bildirimler(); } catch (e) { not(cevir(e)); bildirimler(); } };
      ok.onclick = () => yap(() => sb.rpc('istek_kabul', { p_kisi: x.isteyen }), '@' + x.profiller.kullanici_adi + ' artık takipçin');
      sil.onclick = () => yap(() => sb.from('istekler').delete().eq('isteyen', x.isteyen).eq('istenen', ben.id), 'İstek silindi');
      return kisiSatir(x.profiller, r[x.profiller.resim], 'seni takip etmek istiyor · ' + once(x.olusturma), iki);
    })] : [];
    if (!l.length && !is.length) return kutu.replaceChildren(el('p', 'bos', 'Henüz bildirimin yok.'));
    const bugun = new Date().setHours(0, 0, 0, 0), donem = t => new Date(t) >= bugun ? 'Bugün' : new Date(t) >= bugun - 6 * 86400000 ? 'Bu hafta' : 'Daha önce'; let sonDonem = '';
    kutu.replaceChildren(...istekler, ...l.flatMap(b => {
      const k = b.profiller, p = b.paylasimlar, alt = HABER[b.tur] + (b.yorumlar && b.tur !== 'yorum_begeni' ? ': ' + b.yorumlar.metin : '') + ' · ' + once(b.olusturma);
      let sag, tikla;
      if (p) {
        tikla = () => ilerleGit(async () => { if (await akisListe([p], 0) && b.yorum) akis.querySelector('.yan [aria-label=Yorumlar]')?.click(); });
        sag = el('button', 'mini'); sag.setAttribute('aria-label', 'Paylaşımı aç'); sag.onclick = tikla;
        if (a[p.kapak]) { const m = new Image(); m.alt = ''; m.src = a[p.kapak]; sag.append(m); }
      } else {
        sag = el('button', 'ku'); const yaz = () => takipDugme(sag, k); yaz();
        sag.onclick = async () => { sag.disabled = true; await takipDegis(k, yaz); sag.disabled = false; };
      }
      const d = kisiSatir(k, r[k.resim], alt, sag, tikla); if (!b.okundu) d.classList.add('yen');
      const x = donem(b.olusturma); return x === sonDonem ? [d] : [el('h1', 'altb', sonDonem = x), d];
    }));
    yeniB = 0; noktaYaz();
    if (l.some(b => !b.okundu)) sb.from('bildirimler').update({ okundu: true }).eq('kime', ben.id).eq('okundu', false).then(() => {});
  } catch (e) { if (no === kutuNo) kutu.replaceChildren(el('p', 'bos', 'Bildirimler yüklenemedi. Tekrar dene.')); }
};

// Mesaj kutusu: önce yazışmalar, altında henüz yazışmadığın karşılıklı takipler
const arkadasAl = async () => new Set((await dene(sb.rpc('arkadaslar'))).map(x => x.kisi));
// Gruplar: sohbet ekranında kişi yerine { grup: true, id, ad } taşınır
const grupAl = async () => { const l = await dene(sb.rpc('gruplarim')); return Array.isArray(l) ? l.map(g => ({ ...g, grup: true, id: g.grup })) : []; };
const grupYeni = l => l.reduce((n, g) => n + (g.sessiz ? 0 : g.okunmamis), 0);
const GRUPS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500a6.500 6.500 0 0 1 13 0M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14a6.500 6.500 0 0 1 3.500 5.500"/></svg>';
const grupYuz = y => { y.innerHTML = GRUPS; y.classList.add('gy'); };
const mesajKutusu = async () => {
  const no = ++kutuNo, kutu = $('b-liste'); if (!kutu.querySelector('.tek')) kutu.replaceChildren(el('p', 'bos', 'Yükleniyor…'));
  try {
    const [s, ark, gl] = await Promise.all([dene(sb.rpc('sohbetler')), arkadasAl(), grupAl(), sonAl().catch(() => {})]);
    const idler = [...new Set([...s.map(x => x.kisi), ...ark])];
    const pr = idler.length ? await dene(sb.from('profiller').select('*').in('id', idler)) : [];
    const r = await imzala('profil', pr.map(k => k.resim).filter(Boolean)), bul = Object.fromEntries(pr.map(k => [k.id, k]));
    if (no !== kutuNo) return;
    yeniM = s.reduce((n, x) => n + x.okunmamis, 0) + grupYeni(gl); noktaYaz();
    const satir = (k, alt, sag) => { const d = kisiSatir(k, r[k.resim], alt, sag, () => ilerleGit(() => sohbetAc(k, r[k.resim]))); d.firstChild.classList.add('tek'); if (cevrim(k.id)) { const y = d.querySelector('.yuz'); y.classList.add('cev'); y.setAttribute('role', 'img'); y.setAttribute('aria-label', 'Çevrimiçi'); } return d; };
    const grupSatir = g => {
      const d = kisiSatir({ id: g.id, kullanici_adi: g.ad }, '', (g.metin === null ? 'Yeni grup' : (g.benden ? 'Sen' : '@' + g.kimden) + ': ' + g.metin) + ' · ' + once(g.olusturma), g.okunmamis ? el('span', 'rz' + (g.sessiz ? ' sz' : ''), say(g.okunmamis)) : null, () => ilerleGit(() => sohbetAc(g)));
      d.firstChild.classList.add('tek'); grupYuz(d.querySelector('.yuz')); if (g.okunmamis && !g.sessiz) d.classList.add('yen'); return d;
    };
    const ek = [...s.filter(x => bul[x.kisi]), ...gl].sort((a, b) => a.olusturma < b.olusturma ? 1 : -1).map(x => {
      if (x.grup) return grupSatir(x);
      const d = satir(bul[x.kisi], (x.benden ? 'Sen: ' : '') + x.metin + ' · ' + once(x.olusturma), x.okunmamis ? el('span', 'rz', say(x.okunmamis)) : null);
      if (x.okunmamis) d.classList.add('yen'); return d;
    });
    const yazilan = new Set(s.map(x => x.kisi)), kalan = pr.filter(k => ark.has(k.id) && !yazilan.has(k.id));
    if (kalan.length) ek.push(el('h1', 'altb', 'Yazabileceğin kişiler'), ...kalan.map(k => satir(k, 'Birbirinizi takip ediyorsunuz')));
    if (!ek.length) ek.push(el('p', 'bos', 'Henüz mesajın yok. Birbirinizi takip ettiğin kişilerle yazışabilirsin.'));
    if (ark.size) { const b = el('button', 'ygr'), y = el('span', 'yuz'); grupYuz(y); b.append(y, el('b', '', 'Yeni grup')); b.onclick = () => ilerleGit(() => grupSec(null)); ek.unshift(b); }
    kutu.replaceChildren(...ek);
  } catch (e) { if (no === kutuNo) kutu.replaceChildren(el('p', 'bos', 'Mesajlar yüklenemedi. Tekrar dene.')); }
};

// Yazışma
let sohUye = null, sohAd = {}, sohOku = false; // yalnız grupta: üyeler, yazanların profilleri, okundu yazılacak mı
const mTablo = k => k.grup ? 'grup_mesajlari' : 'mesajlar';
const mYolla = (k, o) => sb.from(mTablo(k)).insert({ ...(k.grup ? { grup: k.id } : { alan: k.id }), ...o }).select().single();
const sohKapa = () => { $('h-kapali').textContent = sohK?.grup ? 'Artık bu grupta değilsin.' : 'Yazışmak için birbirinizi takip etmelisiniz.'; $('h-kapali').hidden = false; $('h-form').hidden = true; };
let sohK = null, sohResim = '', sohSaat = 0, mesajlar = [], dahaEski = false, sohNo = 0;
const boyut = () => { if (simdi === 'soh' && window.visualViewport) { $('soh').style.height = visualViewport.height + 'px'; scrollTo(0, 0); } };
window.visualViewport?.addEventListener('resize', () => { const l = $('h-liste'), son = l.scrollHeight - l.scrollTop - l.clientHeight < 80; boyut(); if (son) l.scrollTop = l.scrollHeight; });
function sohKapat() { if (!sohK) return; kayitBitir(true); sesDur(); sohNo++; clearInterval(sohSaat); sohK = sohUye = null; sohAd = {}; mesajlar = []; sohPay = {}; sohFoto = {}; buyukKapat(); $('h-liste').replaceChildren(); }
const saat = t => new Date(t).toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' });
const gun = t => new Date(t).toLocaleDateString('tr', { day: 'numeric', month: 'long', year: 'numeric' });
// Mesajla gelen paylaşımlar: numarası -> { p, kapak }, görülemiyorsa null
let sohPay = {};
// Sohbetteki fotoğraflar: adresleri bir kez alınır, açılamayan boş kutu kalır
let sohFoto = {}, buyukM = null;
const FOTO = 'Fotoğraf';
// Sesli mesaj dinleme: tek oynatıcı, aynı anda bir ses
const sesOyn = new Audio(); let sesCal = null;
const OYNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12.500-7.500z"/></svg>', DURAK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.500h4.200v15H6zM13.800 4.500H18v15h-4.200z"/></svg>';
const dkYaz = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
const sesYer = () => { const b = $('h-liste').querySelector('[data-ses="' + sesCal + '"]'), m = mesajlar.find(x => x.id === sesCal); if (!b || !m) return; b.querySelector('.ct i').style.width = Math.min(100, sesOyn.currentTime / m.ses_sure * 100) + '%'; const d = b.querySelector('.oy'); d.innerHTML = sesOyn.paused ? OYNA : DURAK; d.setAttribute('aria-label', sesOyn.paused ? 'Sesli mesajı dinle' : 'Durdur'); };
function sesDur() { const e = sesCal; sesOyn.pause(); if (e) { sesOyn.currentTime = 0; sesYer(); } sesCal = null; }
sesOyn.ontimeupdate = sesOyn.onplay = sesOyn.onpause = sesYer; sesOyn.onended = sesDur;
const sesCiz = (b, m) => {
  b.classList.add('sm2'); b.dataset.ses = m.id; const oy = el('button', 'oy'), c = el('div', 'ct'), n = el('button'); c.append(el('i')); oy.innerHTML = OYNA; oy.setAttribute('aria-label', 'Sesli mesajı dinle'); n.innerHTML = NOKTA; n.setAttribute('aria-label', 'Mesaj seçenekleri'); n.onclick = () => mesajSor(m);
  oy.onclick = () => {
    if (sesCal === m.id) return sesOyn.paused ? sesOyn.play().catch(() => {}) : sesOyn.pause();
    if (!sohFoto[m.ses]) return not('Ses yükleniyor, biraz sonra tekrar bas'); sesDur(); sesCal = m.id; sesOyn.src = sohFoto[m.ses]; sesOyn.play().catch(e => { if (sesCal === m.id && e.name !== 'AbortError') { sesCal = null; not('Bu ses bu cihazda açılamadı'); } });
  };
  const orta = el('div'); orta.append(c, el('small', '', dkYaz(m.ses_sure))); b.append(oy, orta, n); if (sesCal === m.id) queueMicrotask(sesYer);
};
// Sesli mesaj kaydetme
const SESTUR = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'], EN_SES = 120;
let sesK = null;
const sesVar = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && SESTUR.some(t => MediaRecorder.isTypeSupported(t));
const kayitCiz = () => { const k = sesK; $('h-kayit').hidden = !k; $('h-form').hidden = !!k || !$('h-kapali').hidden; if (!k) return; $('h-kayit').classList.toggle('durdu', !!k.blob); $('k-sure').textContent = dkYaz(k.sure); $('k-not').textContent = k.gidiyor ? 'Gönderiliyor' : k.blob ? 'Kayıt durdu' : 'Kaydediliyor'; $('k-yolla').disabled = !!k.gidiyor || k.sure < 1; };
function kayitBitir(sil) { // sil: kaydı at
  const k = sesK; if (!k) return; clearInterval(k.saat); if (sil) sesK = null;
  if (k.r.state !== 'inactive') k.r.stop(); k.akis2.getTracks().forEach(t => t.stop()); if (sil) kayitCiz();
}
$('h-mik').onclick = async () => {
  if (sesK || !sohK) return; if (!sesVar()) return not('Bu tarayıcı ses kaydedemiyor'); const no = sohNo; $('h-mik').disabled = true; sesDur();
  let a; try { a = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return not(e.name === 'NotAllowedError' ? 'Mikrofon izni kapalı. Tarayıcı ayarlarından Movra için aç' : 'Mikrofon açılamadı'); } finally { $('h-mik').disabled = false; }
  if (no !== sohNo) return a.getTracks().forEach(t => t.stop());
  const tur = SESTUR.find(t => MediaRecorder.isTypeSupported(t)); let r; try { r = new MediaRecorder(a, { mimeType: tur, audioBitsPerSecond: 48000 }); } catch (e) { a.getTracks().forEach(t => t.stop()); return not('Bu tarayıcı ses kaydedemiyor'); }
  const k = sesK = { r, akis2: a, parca: [], bas: Date.now(), sure: 0, blob: null, bitti: null };
  r.ondataavailable = e => { if (e.data.size) k.parca.push(e.data); };
  k.bitti = new Promise(ok => { r.onstop = () => { clearInterval(k.saat); a.getTracks().forEach(t => t.stop()); k.blob = new Blob(k.parca, { type: (r.mimeType || tur).split(';')[0] }); ok(); if (sesK === k) kayitCiz(); }; });
  r.start(1000); k.saat = setInterval(() => { k.sure = Math.min(EN_SES, (Date.now() - k.bas) / 1000); if (k.sure >= EN_SES) kayitBitir(false); kayitCiz(); }, 200); kayitCiz(); $('k-iptal').focus({ preventScroll: true });
};
$('k-iptal').onclick = () => kayitBitir(true);
$('k-yolla').onclick = async () => {
  const k = sesK, kisi = sohK, no = sohNo; if (!k || k.gidiyor || k.sure < 1) return; k.gidiyor = true; kayitBitir(false); kayitCiz(); await k.bitti; if (sesK !== k) return;
  const depo = sb.storage.from('mesaj'), tur = k.blob.type, yol = ben.id + '/' + crypto.randomUUID() + (tur === 'audio/mp4' ? '.m4a' : tur === 'audio/ogg' ? '.ogg' : '.webm'); let kondu = false;
  try {
    if (!k.blob.size) throw new Error('bos'); await dene(depo.upload(yol, k.blob, { contentType: tur, cacheControl: '86400' })); kondu = true; if (sesK !== k) throw new Error('iptal');
    const { data, error } = await mYolla(kisi, { metin: 'Sesli mesaj', ses: yol, ses_sure: Math.max(1, Math.min(EN_SES, Math.round(k.sure))) }); if (error) throw error;
    if (sesK === k) { sesK = null; kayitCiz(); } if (no !== sohNo) return; mesajlar.push(data); sohFoto[yol] = URL.createObjectURL(k.blob); sohCiz(); $('h-liste').scrollTop = $('h-liste').scrollHeight;
  } catch (e) {
    if (kondu) depo.remove([yol]).catch(() => {}); if (sesK !== k) return; k.gidiyor = false;
    if (e.code === '42501') { sesK = null; sohKapa(); } else not('Ses gönderilemedi, tekrar dene'); kayitCiz();
  }
};
const sohFotoAl = async () => {
  const l = mesajlar.map(m => m.foto || m.ses).filter(f => f && !(f in sohFoto)), no = sohNo; if (!l.length) return; l.forEach(f => { sohFoto[f] = ''; });
  try { const a = await imzala('mesaj', l); if (no === sohNo) { Object.assign(sohFoto, a); sohYerinde(); } } catch (e) { if (no === sohNo) l.forEach(f => { delete sohFoto[f]; }); }
};
const buyukAc = m => { if (!sohFoto[m.foto]) return mesajSor(m); buyukM = m; $('buyuk').firstElementChild.src = sohFoto[m.foto]; $('buyuk').hidden = false; $('k-kapat').focus({ preventScroll: true }); };
function buyukKapat() { buyukM = null; $('buyuk').hidden = true; $('buyuk').firstElementChild.removeAttribute('src'); }
$('k-kapat').onclick = buyukKapat; $('k-nokta').onclick = () => mesajSor(buyukM);
$('h-foto').onclick = () => $('h-dosya').click();
$('h-dosya').onchange = e => {
  const d = e.target.files[0], k = sohK, no = sohNo; e.target.value = ''; if (!d) return;
  if (!d.type.startsWith('image/')) return not('Sohbette sadece fotoğraf gönderebilirsin');
  const m = new Image(), u = URL.createObjectURL(d); m.className = 'gon'; m.alt = 'Gönderilecek fotoğraf';
  m.onerror = () => { URL.revokeObjectURL(u); not('Bu fotoğraf açılamadı, başka bir tane dene'); };
  m.onload = () => {
    if (no !== sohNo) return URL.revokeObjectURL(u);
    soru('Bu fotoğrafı gönder', k.grup ? k.ad + ' grubuna gidecek.' : '@' + k.kullanici_adi + ' kişisine gidecek.', [['Gönder', async () => {
      const yol = ben.id + '/' + crypto.randomUUID() + '.jpg', depo = sb.storage.from('mesaj'), b = await jpeg(m, m.naturalWidth, m.naturalHeight, 1600); // konum bilgisi silinir
      await dene(depo.upload(yol, b, { contentType: 'image/jpeg', cacheControl: '86400' }));
      const { data, error } = await mYolla(k, { metin: FOTO, foto: yol });
      if (error) { depo.remove([yol]).catch(() => {}); if (error.code !== '42501') throw error; if (no === sohNo) sohKapa(); return; }
      if (no !== sohNo) return; mesajlar.push(data); sohFoto[yol] = URL.createObjectURL(b); sohCiz(); $('h-liste').scrollTop = $('h-liste').scrollHeight;
    }]]);
    $('soru').firstElementChild.children[3].prepend(m);
  };
  m.src = u;
};
const sohPayAl = async () => {
  const no = sohNo, idler = [...new Set(mesajlar.map(m => m.paylasim).filter(i => i && !(i in sohPay)))];
  if (!idler.length) return;
  try {
    const l = await dene(sb.from('paylasimlar').select(SECIM).in('id', idler)), k = await imzala('paylasim', l.map(p => p.kapak).filter(Boolean));
    if (no !== sohNo) return;
    idler.forEach(i => { sohPay[i] = null; }); l.forEach(p => { sohPay[p.id] = { p, kapak: k[p.kapak] }; });
    const kutu = $('h-liste'), alttan = kutu.scrollHeight - kutu.scrollTop; sohCiz(); kutu.scrollTop = kutu.scrollHeight - alttan;
  } catch (e) {}
};
const TEPKI = { '❤️': 'Kalp', '😂': 'Gülme', '😮': 'Şaşırma', '😢': 'Üzülme', '👍': 'Beğenme', '🔥': 'Ateş' };
// Birebir mesajda iki sütun, grupta kişi başına bir kayıt
const tepkim = (m, a) => m.grup ? m.grup_tepkileri?.find(x => x.kisi === ben.id)?.tepki ?? null : m[a] ?? null;
const tepkiKoy = (m, a, t) => { if (m.grup) m.grup_tepkileri = [...(m.grup_tepkileri || []).filter(x => x.kisi !== ben.id), ...t ? [{ kisi: ben.id, tepki: t }] : []]; else m[a] = t; };
const tepkiIz = m => (m.grup_tepkileri || []).map(x => x.kisi + x.tepki).sort().join();
const mesajSor = m => {
  mesajSec(m); if ($('h-form').hidden) return; // artık yazışamıyorlarsa tepki de verilemez
  const a = m.gonderen === ben.id ? 'tepki_g' : 'tepki_a', d = el('div', 'tpk'), simdiki = tepkim(m, a);
  d.append(...Object.entries(TEPKI).map(([t, ad]) => {
    const b = el('button', simdiki === t ? 'ok' : '', t); b.setAttribute('aria-label', ad); b.setAttribute('aria-pressed', simdiki === t);
    b.onclick = async () => {
      const eski = tepkim(m, a), yeniT = eski === t ? null : t; $('soru').hidden = true; tepkiKoy(m, a, yeniT); sohYerinde();
      const { error } = await sb.rpc(m.grup ? 'grup_tepki' : 'mesaj_tepki', { p_mesaj: m.id, p_tepki: yeniT }); if (error) { tepkiKoy(m, a, eski); if (sohK) sohYerinde(); not('Tepki kaydedilemedi, tekrar dene'); }
    };
    return b;
  }));
  $('soru').firstElementChild.children[3].prepend(d);
  if (m.grup && m.grup_tepkileri?.length) d.after(el('p', 'tpkim', m.grup_tepkileri.map(x => (x.kisi === ben.id ? 'Sen' : '@' + (sohAd[x.kisi]?.kullanici_adi || 'ayrılan üye')) + ' ' + x.tepki).join('   ')));
};
// Yazışmayı kaydırma yerini bozmadan yeniden çizer
const sohYerinde = () => { const l = $('h-liste'), altta = l.scrollHeight - l.scrollTop - l.clientHeight < 80, y = l.scrollTop; sohCiz(); l.scrollTop = altta ? l.scrollHeight : y; };
const mesajSec = m => soru(m.gonderen === ben.id ? 'Mesajın' : 'Mesaj', m.metin.length > 120 ? m.metin.slice(0, 120) + '…' : m.metin, [
  ...m.foto || m.ses ? [] : [['Kopyala', async () => { try { await navigator.clipboard.writeText(m.metin); not('Mesaj kopyalandı'); } catch (e) { not('Kopyalanamadı'); } }]],
  m.gonderen === ben.id
    ? [m.grup ? 'Herkesten sil' : 'İkimizden de sil', async () => { await dene(sb.from(m.grup ? 'grup_mesajlari' : 'mesajlar').delete().eq('id', m.id)); if (m.foto || m.ses) { sb.storage.from('mesaj').remove([m.foto || m.ses]).catch(() => {}); buyukKapat(); if (sesCal === m.id) sesDur(); } mesajlar = mesajlar.filter(x => x.id !== m.id); if (sohK) sohCiz(); }, 1]
    : ['Şikayet et', () => sikayetSor(m.grup ? 'grup_mesaj' : 'mesaj', m.id)]
]);
const sohCiz = () => {
  const kutu = $('h-liste'), ek = [el('p', 'bilgi2', sohK.grup ? 'Yazdıklarını gruptaki herkes görür, seni takip etmeyenler de. Uçtan uca şifreli değildir, Movra yöneticisi teknik olarak erişebilir.' : 'Mesajları diğer üyeler göremez. Uçtan uca şifreli değildir, Movra yöneticisi teknik olarak erişebilir.')];
  if (dahaEski) { const b = el('button', 'l', 'Daha eski mesajlar'); b.onclick = async () => { b.disabled = true; await sohYukle(mesajlar[0].olusturma); }; ek.push(b); }
  let g = '', oncekiY = ''; const sonBenim = mesajlar.filter(m => m.gonderen === ben.id).at(-1);
  for (const m of mesajlar) {
    const x = gun(m.olusturma); if (x !== g) { ek.push(el('p', 'gun', g = x)); oncekiY = ''; }
    if (m.grup && m.gonderen !== oncekiY && m.gonderen !== ben.id) { const a = sohAd[m.gonderen], b = el('button', 'mad', a ? '@' + a.kullanici_adi : '…'); if (a) b.onclick = () => ilerleGit(() => profilAc(a)); ek.push(b); } oncekiY = m.gonderen;
    const benim = m.gonderen === ben.id ? ' b2' : '', g2 = m.paylasim && sohPay[m.paylasim];
    if (m.paylasim && g2 !== null) {
      const t = el('button', 'mt' + benim + (g2?.p.tur === 'video' ? ' vd' : '')); t.setAttribute('aria-label', 'Paylaşımı aç');
      if (g2?.kapak) { const i = new Image(); i.alt = ''; i.src = g2.kapak; t.append(i); }
      if (g2) { t.append(el('span', '', '@' + g2.p.profiller.kullanici_adi)); t.onclick = () => ilerleGit(() => akisListe([g2.p], 0)); }
      ek.push(t);
    }
    if (m.hikaye) ek.push(el('p', 'hyn' + benim, benim ? 'Hikayesine yanıt verdin' : 'Hikayene yanıt verdi'));
    const b = el(m.ses ? 'div' : 'button', 'me' + benim, m.ses ? '' : m.paylasim && g2 === null ? 'Bu paylaşım sana açık değil' : m.foto ? '' : m.metin);
    if (m.foto) { const f = sohFoto[m.foto] ? new Image() : el('span', 'bk'); b.classList.add('mf'); b.setAttribute('aria-label', 'Fotoğrafı büyüt, ' + saat(m.olusturma)); if (sohFoto[m.foto]) { f.alt = ''; f.src = sohFoto[m.foto]; } b.append(f); }
    if (m.ses) sesCiz(b, m);
    b.append(el('small', '', saat(m.olusturma))); if (m.ses) ek.push(b); else b.onclick = () => m.foto ? buyukAc(m) : mesajSor(m); if (!m.ses) ek.push(b);
    const tl = m.grup ? (m.grup_tepkileri || []).map(x => x.tepki) : [m.tepki_g, m.tepki_a].filter(Boolean), tp = [...new Set(tl)].join('') + (m.grup && tl.length > 1 ? ' ' + tl.length : ''); if (tp) { b.classList.add('tpl'); b.append(el('span', 'tp', tp)); }
    if (m === sonBenim && m.okundu) ek.push(el('p', 'gor', 'Görüldü'));
  }
  if (!mesajlar.length) ek.push(el('p', 'gun', 'İlk mesajı sen yaz.'));
  kutu.replaceChildren(...ek); sohPayAl(); sohFotoAl(); sohAdAl();
};
// Gruptaki yazanların adları; ayrılmış kişilerin profili ayrıca alınır
const sohAdAl = async () => {
  const no = sohNo, l = [...new Set(mesajlar.filter(m => m.grup && !(m.gonderen in sohAd)).map(m => m.gonderen))]; if (!l.length || !sohUye) return; l.forEach(i => { sohAd[i] = null; });
  const { data } = await sb.from('profiller').select('*').in('id', l); if (no !== sohNo || !data?.length) return; data.forEach(p => { sohAd[p.id] = p; }); sohYerinde();
};
const uyeAl = async k => dene(sb.from('grup_uyeleri').select('kisi, yonetici, katilma, profiller!grup_uyeleri_kisi_fkey(*)').eq('grup', k.id).order('katilma').order('kisi'));
const sohUyeAl = async () => {
  const k = sohK, no = sohNo, l = await uyeAl(k); if (no !== sohNo) return; sohUye = l.filter(u => u.profiller); sohUye.forEach(u => { sohAd[u.kisi] = u.profiller; });
  const var_ = l.some(u => u.kisi === ben.id); if (!var_) { sohUye = null; kayitBitir(true); sohKapa(); } sonYaz(); if (mesajlar.length) sohYerinde();
};
const sohSorgu = (k, alanlar = '*') => k.grup ? sb.from('grup_mesajlari').select('*, grup_tepkileri!grup_tepkileri_mesaj_fkey(kisi, tepki)').eq('grup', k.id) : sb.from('mesajlar').select(alanlar).or('and(gonderen.eq.' + k.id + ',alan.eq.' + ben.id + '),and(gonderen.eq.' + ben.id + ',alan.eq.' + k.id + ')');
const okudum = async k => { if (k.grup) { if (sohOku && !document.hidden) { sohOku = false; await sb.rpc('grup_okudum', { p_grup: k.id }); noktaBak(); } return; } if (!document.hidden && mesajlar.some(m => m.alan === ben.id && !m.okundu)) { mesajlar.forEach(m => { m.okundu = true; }); await sb.from('mesajlar').update({ okundu: true }).eq('alan', ben.id).eq('gonderen', k.id).eq('okundu', false); noktaBak(); } };
// onceki verilirse daha eskileri başa ekler, verilmezse son mesajları baştan alır
const sohYukle = async onceki => {
  const k = sohK, no = sohNo, kutu = $('h-liste');
  try {
    let q = sohSorgu(k).order('olusturma', { ascending: false }).limit(50); if (onceki) q = q.lt('olusturma', onceki);
    const l = (await dene(q)).reverse(); if (no !== sohNo) return;
    const alttan = kutu.scrollHeight - kutu.scrollTop; dahaEski = l.length === 50;
    mesajlar = onceki ? [...l, ...mesajlar] : l; sohCiz(); kutu.scrollTop = onceki ? kutu.scrollHeight - alttan : kutu.scrollHeight; if (!onceki) sohOku = true; okudum(k);
  } catch (e) { if (no === sohNo) not('Mesajlar yüklenemedi, tekrar dene'); }
};
// Yazışma açıkken yeni mesaj var mı diye bakar
let bakiyor = false;
// Grupta son 30 mesaj karşılaştırılır: yeniler eklenir, başkasının sildiği mesaj kalkar
const grupBak = async (k, no) => {
  const l = (await dene(sohSorgu(k).order('olusturma', { ascending: false }).limit(30))).reverse(); if (no !== sohNo) return;
  const var_ = new Set(mesajlar.map(m => m.id)), yeniL = l.filter(m => !var_.has(m.id)), gelenI = new Set(l.map(m => m.id));
  if (l.length === 30 && yeniL.length === 30) return sohYukle(); // uzun aradan sonra arada boşluk kalmasın
  const bas = l.length === 30 ? l[0].olusturma : '', kalan = mesajlar.filter(m => m.gonderen === ben.id || m.olusturma < bas || gelenI.has(m.id));
  if (!l.length && mesajlar.length || yeniL.some(m => !(m.gonderen in sohAd))) await sohUyeAl(); if (no !== sohNo) return;
  if (yeniL.length || kalan.length !== mesajlar.length) {
    const kutu = $('h-liste'), altta = kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 80, durur = new Set(kalan.map(m => m.id)), silinen = new Set([...var_].filter(i => !durur.has(i))); if (silinen.has(sesCal)) sesDur();
    mesajlar = [...mesajlar.filter(m => !silinen.has(m.id)), ...yeniL.filter(m => !mesajlar.some(x => x.id === m.id))].sort((a, b) => a.olusturma < b.olusturma ? -1 : 1);
    sohYerinde(); if (yeniL.some(m => m.gonderen !== ben.id)) { sohOku = true; if (!altta) not('Yeni mesaj geldi'); }
  }
  let degisti = false; const taze = new Map(l.map(m => [m.id, m]));
  for (const m of mesajlar) { const t = taze.get(m.id); if (t && tepkiIz(t) !== tepkiIz(m)) { m.grup_tepkileri = t.grup_tepkileri; degisti = true; } } if (degisti) sohYerinde();
  okudum(k);
};
const sohBak = async () => {
  if (!sohK || document.hidden || bakiyor) return;
  const k = sohK, no = sohNo, son = mesajlar.filter(m => m.gonderen === k.id).at(-1)?.olusturma; bakiyor = true;
  try {
    if (k.grup) return await grupBak(k, no);
    let q = sb.from('mesajlar').select('*').eq('gonderen', k.id).eq('alan', ben.id).order('olusturma').limit(50); if (son) q = q.gt('olusturma', son);
    const l = (await dene(q)).filter(m => !mesajlar.some(x => x.id === m.id));
    if (no === sohNo && l.length) { const kutu = $('h-liste'), altta = kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 80; mesajlar = [...mesajlar, ...l].sort((a, b) => a.olusturma < b.olusturma ? -1 : 1); sohCiz(); if (altta) kutu.scrollTop = kutu.scrollHeight; else not('Yeni mesaj geldi'); okudum(k); }
    // Görüldü bilgisi ve tepkiler
    const d = await dene(sohSorgu(k, 'id, okundu, tepki_g, tepki_a').order('olusturma', { ascending: false }).limit(30)); if (no !== sohNo) return;
    let degisti = false; const bul = new Map(mesajlar.map(m => [m.id, m]));
    for (const x of d) { const m = bul.get(x.id); if (!m) continue; for (const a of ['tepki_g', 'tepki_a', ...(m.gonderen === ben.id ? ['okundu'] : [])]) if ((m[a] ?? null) !== (x[a] ?? null)) { m[a] = x[a]; degisti = true; } }
    if (degisti) sohYerinde();
  } catch (e) {} finally { bakiyor = false; }
};
const metinBoy = () => { const m = $('h-metin'); m.style.height = 'auto'; m.style.height = Math.min(120, m.scrollHeight) + 'px'; $('h-yolla').disabled = !m.value.trim(); $('h-mik').hidden = !!m.value.trim() || !sesVar(); $('h-yolla').hidden = !$('h-mik').hidden; };
async function sohbetAc(k, resim) {
  sohKapat(); sohK = k; sohResim = resim || ''; const no = ++sohNo;
  const yz = $('h-kisi').firstElementChild; yz.classList.remove('gy'); if (k.grup) grupYuz(yz); else yuzCiz(yz, sohResim, k.kullanici_adi); $('h-kisi').querySelector('b').textContent = k.grup ? k.ad : '@' + k.kullanici_adi;
  $('h-metin').value = ''; $('h-kapali').hidden = true; $('h-form').hidden = false; $('h-liste').replaceChildren(el('p', 'gun', 'Yükleniyor…'));
  git('soh'); sonYaz(); sonAl().catch(() => {}); boyut(); metinBoy(); sohYukle(); sohSaat = setInterval(sohBak, 4000);
  if (k.grup) return sohUyeAl().catch(() => {});
  try { const a = await arkadasAl(); if (no === sohNo && !a.has(k.id)) sohKapa(); else if (no === sohNo) { $('h-kapali').hidden = a.has(k.id); $('h-form').hidden = !a.has(k.id); } } catch (e) {}
}
document.addEventListener('visibilitychange', sohBak);
$('h-geri').onclick = () => geriGit(); $('h-kisi').onclick = () => { const k = sohK, x = sohResim; ilerleGit(() => k.grup ? grupBilgi(k) : profilAc(k, x)); };
$('h-metin').oninput = metinBoy;
$('h-metin').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('h-form').requestSubmit(); } };
$('h-form').onsubmit = async e => {
  e.preventDefault(); const metin = $('h-metin').value.trim(), k = sohK, no = sohNo; if (!metin || $('h-yolla').disabled) return;
  $('h-yolla').disabled = true;
  try {
    const m = await dene(mYolla(k, { metin })); if (no !== sohNo) return;
    mesajlar.push(m); if ($('h-metin').value.trim() === metin) $('h-metin').value = ''; sohCiz(); $('h-liste').scrollTop = $('h-liste').scrollHeight; $('h-metin').focus();
  } catch (x) { if (x.code === '42501') { if (no === sohNo) sohKapa(); } else not('Mesaj gönderilemedi, tekrar dene'); }
  metinBoy();
};
// Grup kurma, kişi ekleme ve grup bilgisi aynı ekranda çizilir
let grpAcan = null, grpNo = 0;
const GRUPH = { arkadas_degil: 'Seçtiğin kişilerden biriyle artık birbirinizi takip etmiyorsunuz', ayrilmis: 'Seçtiğin kişilerden biri bu gruptan kendisi ayrılmış, tekrar eklenemez', grup_dolu: 'Bir grupta en fazla 30 kişi olabilir', cok_grup: 'En fazla 20 grup kurabilirsin', izin_yok: 'Bunu sadece grubun yöneticisi yapabilir' };
const grupHata = e => not(GRUPH[e.message] || cevir(e));
const grpEkran = (baslik, acan) => { grpAcan = acan; $('gr-bas').textContent = baslik; $('gr-ok').hidden = true; $('gr-ic').replaceChildren(el('p', 'bos', 'Yükleniyor…')); git('grp'); return ++grpNo; };
$('gr-geri').onclick = () => geriGit();
// g boşsa yeni grup, doluysa o gruba kişi ekleme
const grupSec = async g => {
  const no = grpEkran(g ? 'Kişi ekle' : 'Yeni grup', () => grupSec(g)), secili = new Set(), ok = $('gr-ok'); ok.textContent = g ? 'Ekle' : 'Kur';
  try {
    const [ark, uye] = await Promise.all([arkadasAl(), g ? uyeAl(g) : []]), ic = new Set(uye.map(u => u.kisi)), ids = [...ark].filter(i => !ic.has(i));
    const l = ids.length ? await dene(sb.from('profiller').select('*').in('id', ids).order('kullanici_adi')) : [], rs = await imzala('profil', l.map(k => k.resim).filter(Boolean)); if (no !== grpNo) return;
    if (!l.length) return $('gr-ic').replaceChildren(el('p', 'bos', g ? 'Ekleyebileceğin başka kimse yok. Sadece birbirinizi takip ettiğin kişileri ekleyebilirsin.' : 'Gruba sadece birbirinizi takip ettiğin kişileri ekleyebilirsin.'));
    const ad = document.createElement('input'), tazele = () => { ok.disabled = !secili.size || !g && !ad.value.trim(); }; ad.maxLength = 40; ad.autocomplete = 'off'; ad.placeholder = 'Grubun adı'; ad.setAttribute('aria-label', 'Grubun adı'); ad.oninput = tazele;
    const en = 30 - (g ? ic.size : 1), satirlar = l.map(k => {
      const t = el('span', 'tik'), d = kisiSatir(k, rs[k.resim], '', t, () => { if (!secili.delete(k.id)) { if (secili.size >= en) return not(GRUPH.grup_dolu); secili.add(k.id); } const v = secili.has(k.id); b.setAttribute('aria-pressed', v); t.textContent = v ? '✓' : ''; d.classList.toggle('secl', v); tazele(); }), b = d.firstChild; b.setAttribute('aria-pressed', false); t.onclick = b.onclick; return d;
    });
    const ust = el('div', 'grk'); if (!g) ust.append(ad); ust.append(el('p', '', g ? 'Yeni gelenler önceki mesajları görmez.' : 'Gruptaki herkes birbirinin yazdıklarını görür, birbirini takip etmese de.'));
    $('gr-ic').replaceChildren(ust, ...satirlar); ok.hidden = false; tazele();
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        if (g) { await dene(sb.rpc('grup_ekle', { p_grup: g.id, p_kisiler: [...secili] })); if (no === grpNo && simdi === 'grp') { not('Gruba eklendi'); geriGit(); } return; }
        const isim = ad.value.trim(), id = await dene(sb.rpc('grup_kur', { p_ad: isim, p_kisiler: [...secili] })); if (no === grpNo && simdi === 'grp') sohbetAc({ grup: true, id, ad: isim });
      } catch (e) { grupHata(e); tazele(); }
    };
  } catch (e) { if (no === grpNo) $('gr-ic').replaceChildren(el('p', 'bos', 'Kişiler yüklenemedi. Geri dönüp tekrar dene.')); }
};
const grupAdSor = (g, bitince) => {
  const i = document.createElement('input'); i.maxLength = 40; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Grubun adı'); i.value = g.ad;
  soru('Grubun adını değiştir', '', [['Kaydet', async () => { const ad = i.value.trim(); if (!ad) { not('Gruba bir ad yaz'); return true; } try { await dene(sb.rpc('grup_adla', { p_grup: g.id, p_ad: ad })); } catch (e) { grupHata(e); return true; } g.ad = ad; bitince(); }]]);
  i.onkeydown = e => { if (e.key === 'Enter') $('soru').querySelector('.b.ana')?.click(); }; $('soru').firstElementChild.children[3].prepend(i); i.focus();
};
const grupBilgi = async g => {
  const no = grpEkran('Grup', () => grupBilgi(g));
  try {
    const [uye, hepsi] = await Promise.all([uyeAl(g), grupAl()]), bu = hepsi.find(x => x.id === g.id), rs = await imzala('profil', uye.map(u => u.profiller?.resim).filter(Boolean)); if (no !== grpNo) return;
    if (!bu) return $('gr-ic').replaceChildren(el('p', 'bos', 'Artık bu grupta değilsin.'));
    g.ad = bu.ad; const ust = el('div', 'grb'), y = el('span', 'yuz'), yon = bu.yonetici; grupYuz(y); ust.append(y, el('h1', '', g.ad), el('p', '', bu.kisi_sayisi + ' kişi'));
    const as = (yazi, is, kir) => { const b = el('button', 'as' + (kir ? ' kir' : ''), ''); b.append(el('span', '', yazi)); b.onclick = is; return b; };
    const s = el('label', 'as ackapa'), i = document.createElement('input'), sy = el('span', '', 'Sessize al'); i.type = 'checkbox'; i.checked = bu.sessiz; sy.append(el('small', '', 'Bu gruptan telefonuna bildirim gelmez')); s.append(sy, i);
    i.onchange = async () => { i.disabled = true; try { await dene(sb.rpc('grup_sessiz', { p_grup: g.id, p_sessiz: i.checked })); noktaBak(); } catch (e) { i.checked = !i.checked; grupHata(e); } i.disabled = false; };
    const kart = el('div', 'ak'); kart.append(s, ...yon ? [as('Adını değiştir', () => grupAdSor(g, () => grupBilgi(g))), as('Kişi ekle', () => ilerleGit(() => grupSec(g)))] : []);
    const cik = el('div', 'ak'); cik.append(as('Gruptan ayrıl', () => soru('Gruptan ayrılıyor musun?', 'Gönderdiğin mesajlar grupta kalır. Ayrılırsan bu gruba tekrar eklenemezsin.', [['Ayrıl', async () => { await dene(sb.rpc('grup_cikar', { p_grup: g.id, p_kisi: ben.id })); gecmis = []; not('Gruptan ayrıldın'); bilAc('m'); }, 1]]), 1));
    const satir = u => {
      const k = u.profiller, x = yon && u.kisi !== ben.id ? el('button', 'ku s', 'Çıkar') : null;
      if (x) x.onclick = () => soru('@' + k.kullanici_adi + ' gruptan çıkarılsın mı?', 'Grubu ve mesajlarını artık göremez. İstersen sonra yeniden ekleyebilirsin.', [['Çıkar', async () => { await dene(sb.rpc('grup_cikar', { p_grup: g.id, p_kisi: u.kisi })); grupBilgi(g); }, 1]]);
      return kisiSatir(k, rs[k.resim], [u.kisi === ben.id && 'Sen', u.yonetici && 'Yönetici'].filter(Boolean).join(' · '), x);
    };
    $('gr-ic').replaceChildren(ust, kart, el('h1', 'altb', 'Gruptakiler'), ...uye.filter(u => u.profiller).map(satir), cik);
  } catch (e) { if (no === grpNo) $('gr-ic').replaceChildren(el('p', 'bos', 'Grup yüklenemedi. Geri dönüp tekrar dene.')); }
};
// Profildeki Mesaj butonu
$('p-mesaj').onclick = async e => {
  const k = kim, x = kimResim; e.target.disabled = true;
  try { const a = await arkadasAl(); if (kim === k && simdi === 'ev') { if (a.has(k.id)) ilerleGit(() => sohbetAc(k, x)); else not('Mesajlaşmak için birbirinizi takip etmelisiniz'); } } catch (y) { not(cevir(y)); }
  e.target.disabled = false;
};

// İstatistikler: bütün paylaşımların (p yok) ya da tek paylaşımın günlük sayıları
let istaP = null, istaGun = 7, istaTur = 'i', istaNo = 0;
const OLCU = { i: 'İzlenme', b: 'Beğeni', y: 'Yorum', k: 'Kaydetme', t: 'Yeni takipçi' };
const gunYaz = g => new Date(g + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
const istaAc = async p => {
  istaP = p; const no = ++istaNo; if (p && istaTur === 't') istaTur = 'i';
  $('i-ad').hidden = !p; $('i-ad').textContent = p ? p.aciklama || 'Açıklama yok' : '';
  $('i-gun').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.gun === istaGun));
  $('i-not').textContent = ''; $('i-grafik').hidden = true; $('i-liste').replaceChildren(); $('i-kutu').replaceChildren(el('p', 'bos', 'Yükleniyor…')); $('i-kutu').firstChild.style.gridColumn = '1/-1'; git('ista');
  try {
    const [v, l] = await Promise.all([dene(sb.rpc('istatistik', { p_gun: istaGun, p_paylasim: p ? p.id : null })),
      p ? [] : dene(sb.from('paylasimlar').select(SECIM).eq('sahip', ben.id).is('planli', null).order('izlenme', { ascending: false }).order('olusturma', { ascending: false }).limit(10))]);
    const kp = await imzala('paylasim', l.map(x => x.kapak).filter(Boolean)); if (no !== istaNo) return;
    istaCiz(v);
    if (l.length) $('i-liste').replaceChildren(el('h2', '', 'En çok izlenenler'), ...l.map(x => {
      const b = el('button', 'ip'), m = kp[x.kapak] ? new Image() : el('span', 'bk'), d = el('div'); if (kp[x.kapak]) { m.alt = ''; m.src = kp[x.kapak]; }
      d.append(el('b', '', x.aciklama || 'Açıklama yok'), el('small', '', say(x.izlenme || 0) + ' izlenme · ' + say(x.begeni || 0) + ' beğeni · ' + say(x.yorum || 0) + ' yorum')); b.append(m, d); b.onclick = () => ilerleGit(() => istaAc(x)); return b;
    }));
  } catch (e) { if (no === istaNo) { const x = el('p', 'bos', 'İstatistikler yüklenemedi, tekrar dene.'); x.style.gridColumn = '1/-1'; $('i-kutu').replaceChildren(x); } }
};
const istaCiz = v => {
  const turler = Object.keys(OLCU).filter(t => t !== 't' || !istaP), topla = t => v.gunler.reduce((a, g) => a + g[t], 0);
  $('i-kutu').classList.toggle('dort', turler.length === 4);
  $('i-kutu').replaceChildren(...turler.map(t => {
    const n = topla(t), fark = n - v.onceki[t], b = el('button'); b.setAttribute('aria-pressed', t === istaTur);
    b.append(el('span', '', OLCU[t]), el('b', '', say(n)), el('small', '', fark ? (fark > 0 ? '▲ ' : '▼ ') + say(Math.abs(fark)) : 'değişmedi')); b.title = 'Önceki ' + istaGun + ' güne göre';
    b.onclick = () => { istaTur = t; istaCiz(v); }; return b;
  }));
  $('i-not').textContent = 'Oklar önceki ' + istaGun + ' güne göre değişimi gösterir.';
  const l = v.gunler, enCok = Math.max(1, ...l.map(g => g[istaTur])), c = $('i-cubuk'), [bas, deg] = $('i-grafik').querySelector('figcaption').children;
  let secili = -1;
  const sec2 = n => { secili = n; c.classList.toggle('sec', n >= 0); [...c.children].forEach((x, i) => x.classList.toggle('ok', i === n)); bas.textContent = n < 0 ? 'Günlük ' + OLCU[istaTur].toLocaleLowerCase('tr') : gunYaz(l[n].g); deg.textContent = n < 0 ? 'en çok ' + say(Math.max(...l.map(g => g[istaTur]))) : say(l[n][istaTur]); };
  c.replaceChildren(...l.map(g => { const i = el('i'); i.style.setProperty('--y', g[istaTur] ? Math.max(3, g[istaTur] / enCok * 100) + '%' : '0px'); return i; }));
  c.setAttribute('aria-label', OLCU[istaTur] + ', son ' + istaGun + ' gün, toplam ' + topla(istaTur) + '. Günler tabloda.');
  const yer = e => { const q = c.getBoundingClientRect(); sec2(Math.min(l.length - 1, Math.max(0, Math.floor((e.clientX - q.left) / q.width * l.length)))); };
  c.onpointerdown = c.onpointermove = yer; c.onpointerleave = e => { if (e.pointerType === 'mouse') sec2(-1); }; c.onblur = () => sec2(-1);
  c.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); sec2(Math.min(l.length - 1, Math.max(0, secili < 0 ? l.length - 1 : secili + (e.key === 'ArrowLeft' ? -1 : 1)))); } };
  $('i-alt').children[0].textContent = gunYaz(l[0].g); $('i-alt').children[1].textContent = 'Bugün';
  const satir = (a, b, tag) => { const r = el('tr'); r.append(el(tag, '', a), el(tag, '', b)); return r; };
  $('i-grafik').querySelector('table').replaceChildren(satir('Gün', OLCU[istaTur], 'th'), ...[...l].reverse().map(g => satir(gunYaz(g.g), String(g[istaTur]), 'td')));
  sec2(-1); $('i-grafik').hidden = false;
};
$('i-gun').onclick = e => { const g = +e.target.dataset.gun; if (g && g !== istaGun) { istaGun = g; istaAc(istaP); } };
$('i-geri').onclick = () => geriGit(); $('p-ista').onclick = () => ilerleGit(() => istaAc(null));

// Hikayeler: takip edilenlerin son 24 saatte ekledikleri. hikGrup: [{ k, resim, l: [{ h, adres }] }]
let hikGrup = [], hikBakti = new Set(), hikNo = 0, hikayeMi = false, hikAcik = null;
const GUN = 86400000, hikDepo = () => sb.storage.from('hikaye');
const hikYeni = g => g.k.id !== ben.id && g.l.some(x => !hikBakti.has(x.h.id));
const hikYukle = async () => {
  const no = ++hikNo, id = ben.id;
  try {
    const l = (await dene(sb.from('hikayeler').select('*, profiller!hikayeler_sahip_fkey(*)').gt('olusturma', new Date(Date.now() - GUN).toISOString()).order('olusturma').limit(200))).filter(h => h.profiller);
    const [a, r, b] = await Promise.all([imzala('hikaye', l.map(h => h.yol)), imzala('profil', [...new Set(l.map(h => h.profiller.resim).filter(Boolean))]),
      l.length ? sb.from('hikaye_bakanlar').select('hikaye').eq('kisi', id).in('hikaye', l.map(h => h.id)) : { data: [] }]);
    if (no !== hikNo || ben?.id !== id) return;
    (b.data || []).forEach(x => hikBakti.add(x.hikaye)); const m = new Map();
    for (const h of l) { if (!a[h.yol]) continue; if (!m.has(h.sahip)) m.set(h.sahip, { k: h.profiller, resim: h.sahip === id ? benResim : r[h.profiller.resim] || '', l: [] }); m.get(h.sahip).l.push({ h, adres: a[h.yol] }); }
    hikGrup = [...m.values()].sort((x, y) => (y.k.id === id) - (x.k.id === id) || hikYeni(y) - hikYeni(x) || (x.l.at(-1).h.olusturma < y.l.at(-1).h.olusturma ? 1 : -1));
  } catch (e) { return; }
  hikCiz(); hikHalka(); if (hikGrup.some(g => g.k.id !== id)) arkadasAl().then(x => { hikArk = x; }, () => {});
};
const hikCiz = () => {
  const benim = hikGrup.find(g => g.k.id === ben.id);
  const dug = (g, k, resim, yazi) => { const b = el('button'), f = el('span', 'yuz' + (g ? ' halka' + (g === benim || !hikYeni(g) ? ' bakti' : '') : '')); yuzCiz(f, resim, k.kullanici_adi); b.append(f, el('span', '', yazi)); if (g) b.onclick = () => hikAc(g); return b; };
  const bana = dug(benim, ben, benResim, benim ? 'Hikayen' : 'Hikaye ekle'); if (!benim) { bana.querySelector('.yuz').append(el('i', '', '+')); bana.onclick = () => $('m-ekle').click(); }
  $('b-hik').replaceChildren(bana, ...hikGrup.filter(g => g !== benim).map(g => dug(g, g.k, g.resim, g.k.kullanici_adi)));
};
const hikHalka = () => { const g = kim && hikGrup.find(x => x.k.id === kim.id), f = $('p-yuz'); f.classList.toggle('halka', !!g); f.classList.toggle('bakti', !!g && !hikYeni(g)); f.onclick = g ? () => hikAc(g) : null; };
// Süresi dolan hikayelerimi ve dosyalarını siler
const hikEskiSil = async () => {
  try { const { data } = await sb.from('hikayeler').select('id, yol').eq('sahip', ben.id).lt('olusturma', new Date(Date.now() - GUN).toISOString()).limit(50); if (data?.length) { await dene(hikDepo().remove(data.map(h => h.yol))); await sb.from('hikayeler').delete().in('id', data.map(h => h.id)); } } catch (e) {}
};

// Hikaye izleme: sağa dokun ileri, sola dokun geri, basılı tut durdur
const hikVid = document.createElement('video'); hikVid.playsInline = true; hikVid.setAttribute('playsinline', '');
const hikOynat = () => hikVid.play().catch(e => { if (e.name === 'NotAllowedError' && !hikVid.muted) { hikVid.muted = true; hikOynat(); } });
function hikKapat() { if (!hikAcik) return; cancelAnimationFrame(hikAcik.kare); hikAcik = null; hikVid.pause(); hikVid.removeAttribute('src'); hikVid.load(); $('hk-ic').replaceChildren(); $('hik').hidden = true; $('hik').classList.remove('tut'); if (ben) { hikCiz(); hikHalka(); } akisDurum(); }
let hikArk = new Set(); // yanıt yazabileceğim kişiler
$('hk-yaz').onfocus = () => hikDurdur(true);
$('hk-yaz').onblur = () => setTimeout(() => { if ($('soru').hidden && !document.hidden) hikDurdur(false); hikKlavye(); }, 60);
$('hk-yaz').oninput = () => { $('hk-yolla').disabled = !$('hk-yaz').value.trim(); };
const hikKlavye = () => { const v = window.visualViewport; $('hk-form').style.bottom = v && hikAcik && document.activeElement === $('hk-yaz') ? Math.max(0, innerHeight - v.height - v.offsetTop) + 'px' : ''; };
window.visualViewport?.addEventListener('resize', hikKlavye); window.visualViewport?.addEventListener('scroll', hikKlavye);
$('hk-form').onsubmit = async e => {
  e.preventDefault(); const y = $('hk-yaz'), metin = y.value.trim(), a = hikAcik; if (!metin || !a || $('hk-yolla').disabled) return;
  const { h } = a.g.l[a.i]; $('hk-yolla').disabled = true;
  const { error } = await sb.from('mesajlar').insert({ alan: h.sahip, metin, hikaye: h.id });
  if (error) { $('hk-yolla').disabled = false; return not(error.code === '42501' ? 'Bu hikayeye artık yanıt verilemiyor' : 'Yanıt gönderilemedi, tekrar dene'); }
  if (hikAcik === a) { y.value = ''; y.blur(); } not('Yanıtın gönderildi');
};
const hikAc = g => { const i = g.l.findIndex(x => !hikBakti.has(x.h.id)); hikAcik = { g, i: g.k.id === ben.id || i < 0 ? 0 : i, sure: 0, son: 0, dur: false, kare: 0, hazir: false }; oyn.pause(); $('hik').hidden = false; hikGoster(); $('hk-kapat').focus({ preventScroll: true }); hikAcik.kare = requestAnimationFrame(hikSay); };
const hikGoster = () => {
  const a = hikAcik, { h, adres } = a.g.l[a.i], benim = h.sahip === ben.id, ic = $('hk-ic'); a.sure = 0; a.hazir = false; hikVid.pause();
  yuzCiz($('hk-kisi').children[0], a.g.resim, a.g.k.kullanici_adi); $('hk-kisi').children[1].textContent = a.g.k.kullanici_adi; $('hk-kisi').children[2].textContent = once(h.olusturma);
  $('hk-cizgi').replaceChildren(...a.g.l.map((_, n) => { const x = el('i'), b = el('b'); if (n < a.i) b.style.width = '100%'; x.append(b); return x; }));
  const bozuk = () => { if (hikAcik === a && a.g.l[a.i]?.h === h) { ic.replaceChildren(el('p', 'bos', 'Bu hikaye açılamadı')); a.hazir = true; } };
  if (h.tur === 'video') { hikVid.muted = sessiz; hikVid.onerror = bozuk; hikVid.onplaying = () => { a.hazir = true; }; hikVid.src = adres; ic.replaceChildren(hikVid); if (!a.dur) hikOynat(); }
  else { const m = new Image(); m.alt = 'Hikaye'; m.draggable = false; m.onload = () => { if (a.g.l[a.i]?.h === h) a.hazir = true; }; m.onerror = bozuk; m.src = adres; ic.replaceChildren(m); }
  $('hk-yaz').value = ''; $('hk-yolla').disabled = true; $('hk-yaz').placeholder = '@' + a.g.k.kullanici_adi + ' kişisine yanıt ver'; $('hk-form').hidden = benim || !hikArk.has(h.sahip);
  $('hk-bakan').hidden = !benim; if (benim) { $('hk-bakan').textContent = 'Kim baktı?'; sb.from('hikaye_bakanlar').select('*', { count: 'exact', head: true }).eq('hikaye', h.id).then(({ count }) => { if (hikAcik === a && a.g.l[a.i]?.h === h && count != null) $('hk-bakan').textContent = count + ' kişi baktı'; }, () => {}); }
  else if (!hikBakti.has(h.id)) { hikBakti.add(h.id); sb.from('hikaye_bakanlar').insert({ hikaye: h.id }).then(() => {}, () => {}); }
};
const hikSay = t => {
  const a = hikAcik; if (!a) return; const { h } = a.g.l[a.i], gecen = Math.min(100, t - (a.son || t)); a.son = t;
  if (!a.dur && $('soru').hidden && !document.hidden && a.hazir) a.sure += gecen;
  const oran = h.tur === 'video' && hikVid.duration > 0 ? hikVid.currentTime / hikVid.duration : a.sure / 5000, c = $('hk-cizgi').children[a.i]; if (c) c.firstChild.style.width = Math.min(1, oran) * 100 + '%';
  if (h.tur === 'video' && hikVid.duration > 0 ? hikVid.ended : a.sure >= 5000) hikGit(1);
  if (hikAcik === a) a.kare = requestAnimationFrame(hikSay);
};
const hikGit = d => {
  const a = hikAcik; if (!a) return; const i = a.i + d;
  if (a.g.l[i]) { a.i = i; return hikGoster(); }
  const y = hikGrup[hikGrup.indexOf(a.g) + d]; if (d < 0 && !y) return hikGoster(); if (!y || (d > 0 && a.g.k.id === ben.id)) return hikKapat();
  a.g = y; a.i = d > 0 ? Math.max(0, y.l.findIndex(x => !hikBakti.has(x.h.id))) : y.l.length - 1; hikGoster();
};
const hikDurdur = x => { const a = hikAcik; if (!x && document.activeElement === $('hk-yaz')) return; if (!a || a.dur === x) return; a.dur = x; if (a.g.l[a.i].h.tur === 'video') { if (x) hikVid.pause(); else hikOynat(); } };
for (const [id, d] of [['hk-geri', -1], ['hk-ileri', 1]]) {
  const b = $(id); let bas = 0, saat2 = 0;
  b.oncontextmenu = e => e.preventDefault();
  b.onpointerdown = () => { bas = Date.now(); hikDurdur(true); clearTimeout(saat2); saat2 = setTimeout(() => $('hik').classList.add('tut'), 250); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => { clearTimeout(saat2); $('hik').classList.remove('tut'); hikDurdur(false); };
  b.onclick = () => { const uzun = bas && Date.now() - bas > 350; bas = 0; if (!uzun) hikGit(d); };
}
function hikTus(e) { if (e.target === $('hk-yaz')) { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'Escape') { if (!$('soru').hidden) $('soru').querySelector('.bos2').click(); else hikKapat(); } else if ($('soru').hidden && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); hikGit(e.key === 'ArrowLeft' ? -1 : 1); } }
$('hk-kapat').onclick = hikKapat;
$('hk-kisi').onclick = () => { const { k, resim } = hikAcik.g; hikKapat(); if (!(simdi === 'ev' && kim.id === k.id)) ilerleGit(() => profilAc(k, resim)); };
// Soru penceresi açıkken hikaye durur, kapanınca sürer
new MutationObserver(() => { if (hikAcik) hikDurdur(!$('soru').hidden); }).observe($('soru'), { attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('visibilitychange', () => { if (hikAcik && $('soru').hidden) hikDurdur(document.hidden); });
$('hk-nokta').onclick = () => {
  const { g, i } = hikAcik, { h } = g.l[i];
  soru('@' + g.k.kullanici_adi, '', h.sahip === ben.id ? [['Hikayeyi sil', async () => {
    await dene(sb.from('hikayeler').delete().eq('id', h.id)); hikDepo().remove([h.yol]).catch(() => {}); not('Hikayen silindi');
    g.l = g.l.filter(x => x.h !== h); if (!g.l.length) { hikGrup = hikGrup.filter(x => x !== g); return hikKapat(); }
    if (hikAcik) { hikAcik.i = Math.min(i, g.l.length - 1); hikGoster(); }
  }, 1]] : [['Hikayeyi şikayet et', () => sikayetSor('hikaye', h.id)]]);
};
$('hk-bakan').onclick = async () => {
  const { h } = hikAcik.g.l[hikAcik.i]; hikDurdur(true);
  try {
    const l = (await dene(sb.from('hikaye_bakanlar').select('kisi, profiller!hikaye_bakanlar_kisi_fkey(*)').eq('hikaye', h.id).order('olusturma', { ascending: false }).limit(200))).filter(x => x.profiller);
    if (hikAcik) soru(l.length ? 'Hikayene bakanlar' : 'Henüz kimse bakmadı', l.map(x => '@' + x.profiller.kullanici_adi).join(', '), [], 'Kapat');
  } catch (e) { hikDurdur(false); not(cevir(e)); }
};
$('n-hikaye').onclick = () => { if (!$('n-anket').hidden) return yeniHata('Anket hikayeye eklenemez. Anketi kaldır ya da normal paylaş'); if (!$('n-plan').hidden) return yeniHata('Hikaye planlanamaz. Planlamayı kaldır ya da normal paylaş'); hikayeMi = true; $('yeni').requestSubmit(); setTimeout(() => { hikayeMi = false; }); };
// Seçilen video ya da fotoğrafları hikayeye yükler, her fotoğraf ayrı hikaye olur
async function hikayeYukle() {
  hikayeMi = false; const y = yeni, bu = yukleme = { bitti: false }, adet = y.ml.length, konan = [], tid = taslakAcik; let olan = 0;
  const kontrol = () => { if (bu.bitti) throw new Error('iptal'); }; bu.iptal = () => { bu.bitti = true; };
  $('n-taslak').hidden = $('n-hikaye').hidden = true; $('oniz').lastElementChild.disabled = true;
  try {
    ilerle(0);
    for (let n = 0; n < adet; n++) {
      const m = y.ml[n], tur = y.vid ? y.d.type : 'image/jpeg', dosya = y.vid ? y.d : await jpeg(m, m.naturalWidth, m.naturalHeight, 1920), yol = ben.id + '/' + crypto.randomUUID() + '.' + (UZANTI[tur] || 'jpg');
      kontrol(); konan[0] = yol; await parcali(dosya, yol, tur, n, adet, 'hikaye'); kontrol();
      const { error } = await sb.from('hikayeler').insert({ tur: y.vid ? 'video' : 'foto', yol });
      if (error) { if (error.code === '42501') { not('Aynı anda en fazla 20 hikayen olabilir'); } throw error; }
      konan.length = 0; olan++;
    }
    if (tid) taslakSil(tid).catch(() => {});
  } catch (e) {
    if (konan.length) hikDepo().remove(konan);
    if (bu.bitti) return;
    $('cubuk').hidden = true; $('oniz').lastElementChild.disabled = false; $('n-taslak').hidden = $('n-hikaye').hidden = !yeni;
    if (olan) not(olan + ' tanesi hikayene eklendi, kalanı eklenemedi'); throw e;
  } finally { if (yukleme === bu) yukleme = null; }
  birak(); gecmis = []; not('Hikayene eklendi'); bilAc('b');
}

// Telefon bildirimleri
const telVar = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const kayit = telVar ? navigator.serviceWorker.register('sw.js').catch(() => null) : Promise.resolve(null);
if (telVar) navigator.serviceWorker.addEventListener('message', e => { if (ben && /^[bm]$/.test(e.data?.ac)) { gecmis = []; bilAc(e.data.ac); } });
const abone = async () => (await kayit)?.pushManager.getSubscription() ?? null;
const telKaydet = a => { const j = a.toJSON(); return dene(sb.rpc('bildirim_ac', { p_adres: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })); };
const telYaz = async () => {
  const a = await abone().catch(() => null), acik = !!a && Notification.permission === 'granted', red = telVar && Notification.permission === 'denied';
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) && !telVar;
  $('b-ac').hidden = !telVar || acik || red;
  $('d-tel').textContent = acik ? 'Bu cihazda açık' : red ? 'Bu cihazda izin kapalı. Telefonunun ayarlarından Movra için bildirimlere izin ver.' : telVar ? 'Bu cihazda kapalı' : iphone ? 'iPhone\'da bildirim almak için Movra\'yı ana ekrana ekle ve oradan aç.' : 'Bu tarayıcı bildirimleri desteklemiyor.';
  $('d-telkisa').textContent = acik ? 'Açık' : 'Kapalı'; $('d-telac').hidden = !telVar || red; $('d-telac').textContent = acik ? 'Kapat' : 'Aç';
};
// İzin penceresi yalnızca butona basınca açılabildiği için önce izin istenir
const telAc = async () => {
  if (await Notification.requestPermission() !== 'granted') return not('Bildirim izni verilmedi');
  const k = await kayit; if (!k) throw new Error('kayit');
  await navigator.serviceWorker.ready;
  const c = await fetch(PROJE + '/functions/v1/bildirim', { headers: { apikey: ANAHTAR } }); if (!c.ok) throw new Error('anahtar');
  const { anahtar } = await c.json(), ham = Uint8Array.from(atob(anahtar.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt());
  const secenek = { userVisibleOnly: true, applicationServerKey: ham };
  let a; try { a = await k.pushManager.subscribe(secenek); } catch (e) { if (e.name !== 'InvalidStateError') throw e; await (await abone())?.unsubscribe(); a = await k.pushManager.subscribe(secenek); }
  try { await telKaydet(a); } catch (e) { await a.unsubscribe(); throw e; }
  not('Bildirimler açıldı');
};
const telKapat = async () => {
  const a = await abone(); if (!a) return;
  await Promise.all([sb.rpc('bildirim_kapat', { p_adres: a.endpoint }), a.unsubscribe()]);
};
const telDugme = async b => {
  b.disabled = true;
  try { if (b.textContent === 'Kapat') { await telKapat(); not('Bildirimler kapatıldı'); } else await telAc(); } catch (e) { not('Bildirimler açılamadı, tekrar dene'); }
  b.disabled = false; telYaz();
};
$('d-telac').onclick = e => telDugme(e.target); $('b-ac').lastElementChild.onclick = e => telDugme(e.target);
// Girişte bu cihazın kaydı giriş yapan kişiye bağlanır
const telTazele = async () => { try { const a = await abone(); if (a && Notification.permission === 'granted') await telKaydet(a); } catch (e) {} };

// Bilgisayarda ok tuşları videolar arasında geçer, boşluk durdurur
addEventListener('keydown', e => {
  if (simdi !== 'akis' || !$('yor').hidden || !$('gon').hidden || !$('soru').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); sira[aktif + d]?.kutu.scrollIntoView({ behavior: 'smooth' }); }
  else if (/^Arrow(Left|Right)$/.test(e.key)) sira[aktif]?.kutu.querySelector(e.key === 'ArrowLeft' ? '.yn.g:not([hidden])' : '.yn.i:not([hidden])')?.click();
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); sira[aktif]?.kutu.querySelector('.tap').click(); }
});

// Hesap silme
$('d-sil').onclick = () => { $('x-ad').value = ''; alanHata($('x-ad'), ''); $('hsil').querySelector('.hata').textContent = ''; git('hsil'); };
$('x-vaz').onclick = () => ayarAc();
// Bu cihazda duran ayarlar
const AYAR = 'movra-ayar'; let A = {};
try { A = JSON.parse(localStorage.getItem(AYAR)) || {}; } catch (e) {}
if (!Array.isArray(A.kelime)) A.kelime = []; A.kelime = A.kelime.filter(x => typeof x === 'string' && x);
const ayarUygula = () => { document.documentElement.classList.toggle('hafif', !!A.hafif); oyn.loop = !A.gec; };
const ayarSakla = () => { try { localStorage.setItem(AYAR, JSON.stringify(A)); } catch (e) { not('Bu cihaza kaydedilemedi'); } ayarUygula(); };
ayarUygula(); sessiz = !!A.sessiz;
oyn.onended = () => { const y = sira[aktif + 1]; if (y && simdi === 'akis' && !hikAcik && $('yor').hidden && $('gon').hidden && $('soru').hidden) akis.scrollTo({ top: y.kutu.offsetTop, behavior: A.hafif ? 'auto' : 'smooth' }); else oynat(); };
const yasakli = (...l) => A.kelime.length > 0 && l.some(m => { const k = (m || '').toLocaleLowerCase('tr'); return A.kelime.some(x => k.includes(x)); });
const ayarCiz = () => {
  $('d-gizli').checked = !!ben.gizli; $('d-begeni').checked = !!ben.begeni_acik; $('d-hafif').checked = !!A.hafif; cevAl(); $('d-surum').textContent = SURUM; $('d-kelsay').textContent = A.kelime.length || '';
};
const cevAl = async () => { const x = $('d-cevrim'), id = ben.id; x.disabled = true; const { data, error } = await sb.from('cevrimici').select('goster').eq('kisi', id).maybeSingle(); if (ben?.id !== id) return; x.checked = data ? data.goster : true; x.disabled = !!error; };
$('d-cevrim').onchange = async e => { const x = e.target, y = x.checked; x.disabled = true; try { await dene(sb.rpc('cevrimici_goster', { p_goster: y })); if (!y) sonGor = new Map(); not(y ? 'Çevrimiçi olduğun görünecek' : 'Çevrimiçi olduğun artık görünmüyor'); } catch (h) { x.checked = !y; not(cevir(h)); } x.disabled = false; };
const ayarAc = () => { git('ayar'); ayarCiz(); telYaz(); };
$('p-ayar').onclick = ayarAc;
$('d-ista').onclick = () => ilerleGit(() => istaAc(null));
$('d-hafif').onchange = e => { A.hafif = e.target.checked; ayarSakla(); };
$('d-begeni').onchange = async e => { const x = e.target, y = x.checked; x.disabled = true; try { ben = await dene(sb.from('profiller').update({ begeni_acik: y }).eq('id', ben.id).select().single()); if (kim?.id === ben.id) kim = ben; not(y ? 'Beğendiklerini artık herkes görebilir' : 'Beğendiklerin gizlendi'); } catch (h) { x.checked = !y; not(cevir(h)); } x.disabled = false; };
const cihazAdi = u => {
  u = u || ''; const c = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android telefon' : /Windows/.test(u) ? 'Windows bilgisayar' : /Macintosh/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux bilgisayar' : 'Bilinmeyen cihaz';
  const t = /CriOS|Chrome/.test(u) && !/Edg|OPR|SamsungBrowser/.test(u) ? 'Chrome' : /Edg/.test(u) ? 'Edge' : /OPR/.test(u) ? 'Opera' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : ''; return c + (t ? ', ' + t : '');
};
const NOTLAR = [
  ['34', ['Grup mesajlarına tepki', 'Paylaşımı gruba gönderme']],
  ['33', ['Grup sohbeti']],
  ['32', ['Sesli mesaj']],
  ['31', ['Çalma listeleri', 'Profile en fazla 3 paylaşım sabitleme']],
  ['30', ['Paylaşımı ileri tarihe planlama', 'Profile bağlantı ekleme']],
  ['29', ['Çevrimiçi görünme', 'Hikayelere mesajla yanıt verme']],
  ['28', ['Ayarlar baştan düzenlendi', 'Açık oturumlar, ilgilenmediklerin, gizlenecek kelimeler, izleme ayarları, hafif mod ve sorun bildirme eklendi']],
  ['27', ['Videoya kapak yazısı', 'Son aramalar']], ['26', ['Sohbette fotoğraf gönderme', 'Hangi bildirimin telefona geleceğini seçme']], ['25', ['Yazılı paylaşım', 'Anket']], ['24', ['İstatistikler']], ['23', ['Hikayeler']],
  ['22', ['Mesajlara tepki', 'Görüldü işareti']], ['21', ['Gizli hesap ve takip istekleri', 'Yorumları kapatma', 'İlgilenmiyorum']], ['20', ['Birden fazla fotoğraf', 'Yorum sabitleme', 'Taslaklar']], ['19', ['Kaydetme', 'İzlenme sayısı', '2x hız', 'Kapak seçme']]
];
const bekle2 = id => $(id).replaceChildren(el('p', 'bos', 'Yükleniyor…')), olmadi2 = id => $(id).replaceChildren(el('p', 'bos', 'Yüklenemedi, tekrar dene.'));
const kelCiz = () => $('r-kell').replaceChildren(...A.kelime.length ? A.kelime.map(k => { const d = el('div', 'eng'), b = el('button', 'l', 'Kaldır'); b.onclick = () => { A.kelime = A.kelime.filter(x => x !== k); ayarSakla(); kelCiz(); engelTaze = true; }; d.append(el('span', '', k), b); return d; }) : [el('p', 'bos', 'Henüz kelime eklemedin.')]);
$('r-kelf').onsubmit = e => {
  e.preventDefault(); const k = $('r-kel').value.trim().toLocaleLowerCase('tr').replace(/^#/, ''); if (k.length < 2) return not('En az 2 harf yaz');
  if (!A.kelime.includes(k)) { if (A.kelime.length >= 50) return not('En fazla 50 kelime ekleyebilirsin'); A.kelime.unshift(k); ayarSakla(); engelTaze = true; } $('r-kel').value = ''; kelCiz();
};
const PANEL = {
  hesap: ['Hesap bilgileri', async () => {
    const s = (await sb.auth.getSession()).data.session, y = s?.user?.app_metadata?.providers || [], sat = (a, b) => { const d = el('div'); d.append(el('dt', '', a), el('dd', '', b)); return d; };
    $('r-hesap').replaceChildren(sat('Kullanıcı adı', '@' + ben.kullanici_adi), sat('E-posta', s?.user?.email || 'Yok'), sat('Giriş yöntemi', y.map(x => x === 'google' ? 'Google' : x === 'email' ? 'E-posta ve şifre' : x).join(', ') || 'Bilinmiyor'), sat('Üyelik tarihi', ben.olusturma ? new Date(ben.olusturma).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Bilinmiyor'));
  }],
  oturum: ['Açık oturumlar', async () => {
    bekle2('r-oturum'); let l; try { l = await dene(sb.rpc('oturumlarim')); } catch (e) { return olmadi2('r-oturum'); }
    $('r-oturum').replaceChildren(...l.map(o => {
      const d = el('div', 'as'), y = el('span', '', cihazAdi(o.cihaz)); y.append(el('small', '', o.bu ? 'Bu cihaz' : 'Son kullanım: ' + (once(o.son) === 'şimdi' ? 'şimdi' : once(o.son) + ' önce'))); d.append(y);
      if (!o.bu) { const b = el('button', 'l', 'Kapat'); b.onclick = () => soru('Bu oturum kapatılsın mı?', cihazAdi(o.cihaz), [['Kapat', async () => { await dene(sb.rpc('oturum_kapat', { p_id: o.id })); not('Oturum kapatıldı'); PANEL.oturum[1](); }, 1]]); d.append(b); } return d;
    }));
  }],
  engel: ['Engellediklerin', () => engelListe()],
  ilgi: ['İlgilenmediklerin', async () => {
    bekle2('r-ilgi');
    try {
      const l = (await dene(sb.from('ilgisizler').select('paylasimlar!ilgisizler_paylasim_fkey(' + SECIM + ')').eq('kisi', ben.id).order('olusturma', { ascending: false }).limit(100))).map(x => x.paylasimlar).filter(p => p?.profiller), kp = await imzala('paylasim', l.map(p => p.kapak).filter(Boolean));
      if (!l.length) return $('r-ilgi').replaceChildren(el('p', 'bos', 'Henüz bir şey yok. Bir paylaşımda üç nokta > İlgilenmiyorum dediklerin burada çıkar.'));
      $('r-ilgi').replaceChildren(...l.map(p => {
        const d = el('div', 'ip'), m = kp[p.kapak] ? new Image() : el('span', 'bk'), y = el('div'), b = el('button', 'l', 'Geri al'); if (kp[p.kapak]) { m.alt = ''; m.src = kp[p.kapak]; } y.append(el('b', '', p.aciklama || 'Açıklama yok'), el('small', '', '@' + p.profiller.kullanici_adi));
        b.onclick = async () => { b.disabled = true; try { await dene(sb.from('ilgisizler').delete().eq('paylasim', p.id).eq('kisi', ben.id)); ilgisiz = ilgisiz.filter(x => x !== p.id); engelTaze = true; not('Keşfet\'te yeniden çıkabilir'); PANEL.ilgi[1](); } catch (e) { b.disabled = false; not(cevir(e)); } };
        d.append(m, y, b); return d;
      }));
    } catch (e) { olmadi2('r-ilgi'); }
  }],
  gizlilik: ['Gizlilik bilgisi', () => {}], bildirim: ['Bildirimler', () => { telYaz(); telTurler(); }], kelime: ['Gizlenen kelimeler', () => { $('r-kel').value = ''; kelCiz(); }],
  izleme: ['İzleme', () => { $('r-sessiz').checked = !!A.sessiz; $('r-gec').checked = !!A.gec; }],
  sorun: ['Sorun bildir', () => { $('r-sorun').value = ''; $('r-yolla').disabled = true; }],
  surum: ['Sürüm notları', () => $('r-surum').replaceChildren(...NOTLAR.flatMap(([n, l]) => { const u = el('ul'); u.append(...l.map(x => el('li', '', x))); return [el('h3', '', 'Sürüm ' + n), u]; }))]
};
document.querySelectorAll('[data-panel]').forEach(b => { b.onclick = () => { const p = b.dataset.panel; $('r-bas').textContent = PANEL[p][0]; document.querySelectorAll('#ayr2>[data-p]').forEach(x => { x.hidden = x.dataset.p !== p; }); ayarYer = scrollY; git('ayr2'); PANEL[p][1](); }; });
let ayarYer = 0;
$('r-geri').onclick = () => { ayarAc(); scrollTo(0, ayarYer); };
$('r-sessiz').onchange = e => { A.sessiz = sessiz = e.target.checked; ayarSakla(); sesYaz(); }; $('r-gec').onchange = e => { A.gec = e.target.checked; ayarSakla(); };
$('r-sorun').oninput = () => { $('r-yolla').disabled = $('r-sorun').value.trim().length < 5; };
$('r-yolla').onclick = async e => {
  e.target.disabled = true;
  try { await dene(sb.rpc('sorun_bildir', { p_metin: $('r-sorun').value.trim(), p_surum: SURUM, p_cihaz: cihazAdi(navigator.userAgent) })); not('Gönderildi, teşekkürler'); ayarAc(); }
  catch (x) { e.target.disabled = false; not(x.message === 'cok_fazla' ? 'Bugün çok fazla bildirim gönderdin, yarın tekrar dene' : cevir(x)); }
};
// Bir kovadaki kendi dosyalarının hepsini siler
const dosyalariSil = async kova => {
  const depo = sb.storage.from(kova);
  for (let tur = 0; tur < 50; tur++) {
    const l = await dene(depo.list(ben.id, { limit: 100 }));
    if (!l.length) return;
    const silinen = await dene(depo.remove(l.map(x => ben.id + '/' + x.name)));
    if (!silinen.length) throw new Error('dosya');
  }
};

let yenileme = false;
// Oturum açıkken nereye gidileceğine karar verir
const oturum = async kisi => {
  if (yenileme) return git('yenisifre');
  try {
    let p = await dene(sb.from('profiller').select('*').eq('id', kisi.id).maybeSingle());
    if (!p) {
      const { kod, ad } = kisi.user_metadata || {};
      if (!kod || !ad) return git('tamamla');
      const { error } = await sb.rpc('uyelik_tamamla', { p_kod: kod, p_ad: ad });
      if (error) {
        $('o-kod').value = kod; $('o-ad').value = ad; git('tamamla');
        if (!uyelikHata('o', error.message)) $('tamamla').querySelector('.hata').textContent = cevir(error);
        return;
      }
      p = await dene(sb.from('profiller').select('*').eq('id', kisi.id).single());
    }
    ben = kim = p; benResim = '';
    gecmis = []; const istenen = bekleyenPay();
    const ac = gelenAc; gelenAc = null; if (/^[bm]$/.test(ac)) history.replaceState(null, '', ADRES);
    if (istenen?.[0] === '@') { akisYukle(true); git('akis'); kisiAc(istenen.slice(1)); } else if (istenen) baglantiAc(istenen); else if (/^[bm]$/.test(ac)) { akisYukle(true); bilAc(ac); } else { akisYukle(true); git('akis'); }
    noktaBak(); telTazele();
    takipTazele().catch(() => {}); ilgisizAl(); hikEskiSil(); buradaBak();
    if (p.resim) resimAl(p.resim).then(u => { if (ben?.resim === p.resim) { benResim = u; if (kim === ben) evCiz(); } }).catch(() => {});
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
  async duz() {
    const hamB = $('d-bag').value.trim(), bagU = hamB ? bagAyir(hamB.replace(/^http:/i, 'https:')) : null;
    if (hamB && !bagU) { $('duz').querySelector('.hata').textContent = 'Bağlantı doğru görünmüyor. Örneğin youtube.com/@kanalın gibi yaz'; $('d-bag').focus(); return; }
    const depo = sb.storage.from('profil'), eski = ben.resim, degis = { kullanici_adi: adYap($('d-ad').value), tanitim: $('d-tanit').value.trim(), begeni_acik: $('d-acik').checked, baglanti: bagU ? bagU.href : null };
    const secilen = yeniResim;
    if (secilen === '') degis.resim = null;
    if (secilen) {
      degis.resim = ben.id + '/' + crypto.randomUUID() + '.jpg';
      await dene(depo.upload(degis.resim, secilen, { contentType: 'image/jpeg' }));
    }
    const { data, error } = await sb.from('profiller').update(degis).eq('id', ben.id).select().single();
    if (error) {
      if (secilen) depo.remove([degis.resim]);
      if (error.code === '23505') return uyelikHata('d', 'ad_alinmis');
      throw error;
    }
    if (secilen !== null && eski) depo.remove([eski]);
    ben = kim = data;
    if (secilen !== null) benResim = secilen ? URL.createObjectURL(secilen) : '';
    evCiz(); git('ev'); payYukle(); engelTaze = true;
  },
  async pduz() {
    const p = duzP, etiketler = etiketAyir($('w-etk').value); if (etiketler.length > 5) return alanHata($('w-etk'), 'En fazla 5 etiket ekleyebilirsin');
    const d = await dene(sb.from('paylasimlar').update({ aciklama: $('w-yazi').value.trim(), etiketler }).eq('id', p.id).select('aciklama, etiketler').single());
    Object.assign(p, d); not('Paylaşımın güncellendi');
    const ana = !liste; geriGit(); if (ana) akisYukle(true);
  },
  async yeni() {
    if (hikayeMi) return hikayeYukle();
    const ank = anketAl(); if (ank === false) return;
    const plan = $('n-plan').hidden ? null : planOku($('n-zaman')); if (typeof plan === 'string') return yeniHata(plan);
    const tid = taslakAcik; etkEkle(); if ($('n-etk').getAttribute('aria-invalid') === 'true') return;
    const y = yeni, kok = ben.id + '/' + crypto.randomUUID(), bu = yukleme = { bitti: false }, konan = [], ekler = [], adet = y.ml.length;
    $('n-taslak').hidden = $('n-hikaye').hidden = true;
    bu.iptal = () => { bu.bitti = true; };
    const kontrol = () => { if (bu.bitti) throw new Error('iptal'); };
    $('oniz').lastElementChild.disabled = true;
    try {
      let dosya = y.d, tur = y.d.type, kapak = y.vid ? await kapakSon(y.kapak, $('n-kyazi').value.trim()).catch(() => y.kapak) : y.kapak;
      if (y.vid) { if (kapak === undefined) kapak = await kapakAl(y.m); } else {
        const w = y.m.naturalWidth, h = y.m.naturalHeight; // fotoğraf küçültülür, konum bilgisi silinir
        dosya = await jpeg(y.m, w, h, 1920); kapak = await jpeg(y.m, w, h, 640); tur = 'image/jpeg';
      }
      kontrol(); ilerle(0);
      const yol = kok + '.' + (UZANTI[tur] || 'jpg'), kyol = kapak ? kok + '-kapak.jpg' : null;
      konan.push(yol); await parcali(dosya, yol, tur, 0, adet); kontrol();
      for (let n = 1; n < adet; n++) {
        const m = y.ml[n], e = kok + '-' + (n + 1) + '.jpg', b = await jpeg(m, m.naturalWidth, m.naturalHeight, 1920); kontrol();
        konan.push(e); await parcali(b, e, 'image/jpeg', n, adet); ekler.push(e); kontrol();
      }
      if (kapak) { konan.push(kyol); await dene(depoP().upload(kyol, kapak, { contentType: 'image/jpeg', cacheControl: '86400' })); kontrol(); }
      await dene(sb.from('paylasimlar').insert({ tur: y.vid ? 'video' : 'foto', yol, kapak: kyol, aciklama: $('n-yazi').value.trim(), etiketler, ...(ekler.length ? { ekler } : {}), ...(ank || {}), ...(plan ? { planli: plan.toISOString() } : {}) }));
      if (tid) taslakSil(tid).catch(() => {});
    } catch (e) {
      if (konan.length) depoP().remove(konan);
      if (bu.bitti) return;
      $('cubuk').hidden = true; $('oniz').lastElementChild.disabled = false; $('n-taslak').hidden = $('n-hikaye').hidden = !yeni;
      const pm = plan && planHata(e); if (pm) return yeniHata(pm); throw e;
    } finally { if (yukleme === bu) yukleme = null; }
    birak(); gecmis = []; if (plan) { not('Planlandı: ' + planTarih(plan)); return profilAc(ben); } akisSek('k'); await akisYukle(true); git('akis');
  },
  async hsil() {
    if (adYap($('x-ad').value).replace(/^@/, '') !== ben.kullanici_adi) return alanHata($('x-ad'), 'Kullanıcı adın bu değil');
    await dosyalariSil('paylasim'); await dosyalariSil('profil'); await dosyalariSil('hikaye'); await dosyalariSil('mesaj');
    await taslaklar().then(l => Promise.all(l.map(t => taslakSil(t.id)))).catch(() => {});
    gecYaz([]);
    await dene(sb.rpc('hesabimi_sil')); await telKapat().catch(() => {});
    await sb.auth.signOut({ scope: 'local' });
    sonuc('Hesabın silindi', 'Movra\'daki bütün bilgilerin kaldırıldı.');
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

document.querySelectorAll('form:not(#y-form):not(#h-form):not(#r-kelf):not(#hk-form)').forEach(f => f.onsubmit = async e => {
  e.preventDefault();
  const kotu = [...f.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=range]):not(.an):not(.sb)')].filter(i => !bak(i));
  if (kotu.length) return kotu[0].focus();
  const b = f.querySelector('button.b:not([type=button])'), h = f.querySelector('.hata'), yazi = b.textContent;
  h.textContent = ''; b.disabled = true; b.textContent = 'Bekle…';
  try { await GONDER[f.id](); } catch (x) { h.textContent = cevir(x); }
  b.disabled = f.id === 'yeni' && !yeni; b.textContent = yazi;
});
document.querySelectorAll('form:not(#y-form):not(#h-form):not(#r-kelf):not(#hk-form) input:not([type=range]):not(.an):not(.sb)').forEach(i => i.oninput = () => { if (i.getAttribute('aria-invalid') === 'true') bak(i); });
document.querySelectorAll('[data-gkutu]').forEach(k => k.hidden = !GOOGLE_ACIK);
document.onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.git) git(b.dataset.git);
  if ('duzenle' in b.dataset) duzAc();
  if ('cik' in b.dataset) { b.disabled = true; telKapat().catch(() => {}).then(() => sb.auth.signOut({ scope: 'local' })).finally(() => { b.disabled = false; }); }
  if ('google' in b.dataset) sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: ADRES } });
  if ('goster' in b.dataset) {
    const i = b.previousElementSibling, a = i.type === 'password';
    i.type = a ? 'text' : 'password'; b.textContent = a ? 'Gizle' : 'Göster';
  }
};

// E-posta bağlantısı eskimişse ya da Google girişi yarım kaldıysa adreste hata bilgisi gelir
const gelen = new URLSearchParams(location.hash.slice(1) || location.search);
const eski = gelen.get('error_code') || gelen.get('error');
if (eski) history.replaceState(null, '', ADRES);

// Açılış uzarsa kişi boş ekranda kalmasın
setTimeout(() => {
  if (simdi !== 'bekle') return;
  const b = document.createElement('button'); b.className = 'b'; b.textContent = 'Yeniden dene'; b.onclick = () => location.reload();
  $('bekle').firstElementChild.textContent = 'Açılması uzun sürdü. İnternetini kontrol et, açık olan diğer Movra sekmelerini kapat ve yeniden dene.';
  $('bekle').append(b);
}, 10000);

// Bağlantıdaki paylaşım girişten sonra açılmak üzere saklanır
const PAYLAS = 'movra-paylasim';
const gelenHedef = UUID.test(gelenPay) ? gelenPay : AD.test(gelenKisi) ? '@' + gelenKisi : null;
if (gelenHedef) {
  try { localStorage.setItem(PAYLAS, JSON.stringify([gelenHedef, Date.now()])); } catch (e) {}
  history.replaceState(null, '', ADRES + location.hash);
}
function bekleyenPay() {
  let p = bekleyenPay.bitti ? null : gelenHedef;
  try { const [id, t] = JSON.parse(localStorage.getItem(PAYLAS)) || []; if ((UUID.test(id) || id?.[0] === '@' && AD.test(id.slice(1))) && Date.now() - t < 86400000) p = id; localStorage.removeItem(PAYLAS); } catch (e) {}
  bekleyenPay.bitti = true; return p;
}

let acik = '';
sb.auth.onAuthStateChange((olay, s) => {
  if (olay === 'PASSWORD_RECOVERY') { yenileme = true; acik = s.user.id; return git('yenisifre'); }
  if (!s) {
    acik = ''; yenileme = false; yorKapat(); $('soru').hidden = true; ben = kim = null; benResim = ''; akisTemizle(); yukleme?.iptal(); birak(); gecmis = []; liste = null; akisSek('k'); takipte = new Set(); istekte = new Set(); ilgisiz = []; hikGrup = []; sonGor = new Map(); buradaSon = 0; hikKapat(); $('b-hik').replaceChildren(); payNo++; araNo++; $('izgara').replaceChildren(); $('a-sonuc').replaceChildren(); kutuNo++; $('b-liste').replaceChildren(); yeniB = yeniM = 0; noktaYaz(); $('p-bos').textContent = 'Yükleniyor…';
    return eski && olay === 'INITIAL_SESSION'
      ? !eski.startsWith('otp') ? sonuc('Giriş tamamlanamadı', 'Google ile giriş yarıda kaldı ya da izin verilmedi. Tekrar deneyebilirsin.')
      : sonuc('Bağlantı geçersiz', 'Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Hesabını doğruladıysan giriş yapabilirsin.')
      : git('giris');
  }
  if (acik === s.user.id) return;
  acik = s.user.id;
  setTimeout(() => oturum(s.user)); // bu olayın içinden doğrudan Supabase çağrısı yapılmaz
});
}

// Movra giriş ve üyelik. Buradaki anahtar herkese açık türdendir; verileri Supabase'deki izin kuralları korur.
{
// Tarayıcı sayfanın eski halini hatırlıyorsa yenisi farklı adresle çağrılır. index.html ile birlikte artırılır.
const SURUM = '7';
if (document.querySelector('meta[name=surum]')?.content !== SURUM && !location.search.includes('s=' + SURUM))
  location.replace(location.pathname + '?s=' + SURUM + location.hash);

const PROJE = 'https://pezhjdiajhvkztptvjqk.supabase.co';
const ANAHTAR = 'sb_publishable_BKi_mzH78y3us8s-x2Bjhg_u6gyTvjn';
const GOOGLE_ACIK = true;
const ADRES = location.origin + location.pathname;

const $ = i => document.getElementById(i);
const EKRAN = ['bekle', 'giris', 'kayit', 'tamamla', 'unuttum', 'yenisifre', 'akis', 'ev', 'duz', 'yeni', 'izle', 'sonuc'];
const menu = document.querySelector('nav');
let simdi = 'bekle';
const git = e => {
  simdi = e; EKRAN.forEach(x => $(x).hidden = x !== e);
  $('ust').hidden = ['akis', 'ev', 'duz', 'yeni', 'izle'].includes(e);
  menu.hidden = !['akis', 'ev'].includes(e);
  document.body.classList.toggle('menu', !menu.hidden); document.body.classList.toggle('akista', e === 'akis');
  $('m-ana').toggleAttribute('aria-current', e === 'akis'); $('m-ben').toggleAttribute('aria-current', e === 'ev' && kim === ben);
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
const evCiz = () => {
  const o = kim === ben;
  yuzCiz($('p-yuz'), o ? benResim : kimResim, kim.kullanici_adi);
  $('p-ad').textContent = '@' + kim.kullanici_adi;
  $('p-tanit').textContent = kim.tanitim || (o ? 'Henüz tanıtım yazısı eklemedin' : '');
  $('p-geri').hidden = o; $('p-marka').hidden = $('p-cik').hidden = $('p-duzenle').hidden = !o;
};
// Bir kişinin profilini açar
const profilAc = (p, resim) => {
  kim = p.id === ben.id ? ben : p; kimResim = resim || '';
  paylar = []; $('izgara').replaceChildren(); $('p-bos').hidden = false; $('p-bos').textContent = 'Yükleniyor…';
  evCiz(); git('ev'); payYukle();
};
$('p-geri').onclick = () => git('akis');
$('m-ben').onclick = () => profilAc(ben);
$('m-ana').onclick = () => { if (simdi === 'akis') akisYukle(true); else git('akis'); };
const secCiz = adres => {
  yuzCiz($('d-yuz'), adres, ben.kullanici_adi);
  $('rsec').textContent = adres ? 'Değiştir' : 'Resim seç'; $('rsil').hidden = !adres;
};
const duzAc = () => {
  yeniResim = null; $('d-ad').value = ben.kullanici_adi; $('d-tanit').value = ben.tanitim;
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
let paylar = [], kapaklar = {}, yeni = null, etiketler = [], yukleme = null, acikPay = null;

const payYukle = async () => {
  const bu = kim;
  try {
    const l = await dene(sb.from('paylasimlar').select('*').eq('sahip', bu.id).order('olusturma', { ascending: false }).limit(60));
    const k = l.map(p => p.kapak).filter(Boolean);
    const u = k.length ? await dene(depoP().createSignedUrls(k, 86400)) : [];
    if (kim !== bu) return;
    paylar = l; kapaklar = Object.fromEntries(u.filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
    payCiz();
  } catch (e) { if (kim !== bu) return; $('p-bos').hidden = false; $('p-bos').textContent = 'Paylaşımlar yüklenemedi. Sayfayı yenileyip tekrar dene.'; }
};
const payCiz = () => {
  $('izgara').replaceChildren(...paylar.map(p => {
    const b = document.createElement('button');
    b.className = 'iz' + (p.tur === 'video' ? ' vd' : ''); b.setAttribute('aria-label', p.aciklama || 'Paylaşımı aç');
    if (kapaklar[p.kapak]) { const m = new Image(); m.alt = ''; m.loading = 'lazy'; m.src = kapaklar[p.kapak]; b.append(m); }
    b.onclick = () => izle(p);
    return b;
  }));
  $('p-bos').hidden = paylar.length > 0; $('p-bos').textContent = kim === ben ? 'Henüz paylaşımın yok. İlkini eklemek için + butonuna bas.' : 'Henüz paylaşımı yok.';
};

const izle = async p => {
  acikPay = p; $('i-kutu').textContent = 'Yükleniyor…';
  $('i-ad').textContent = '@' + kim.kullanici_adi; $('i-sil').hidden = kim !== ben; $('i-yazi').textContent = p.aciklama; $('i-etk').textContent = p.etiketler.map(e => '#' + e).join('  ');
  git('izle');
  try {
    const { signedUrl } = await dene(depoP().createSignedUrl(p.yol, 86400));
    if (acikPay !== p) return;
    const m = document.createElement(p.tur === 'video' ? 'video' : 'img');
    if (p.tur === 'video') { m.controls = m.loop = m.playsInline = true; if (kapaklar[p.kapak]) m.poster = kapaklar[p.kapak]; } else m.alt = p.aciklama;
    m.onerror = () => { $('i-kutu').textContent = 'Bu dosya bu cihazda açılamadı'; };
    m.src = signedUrl; $('i-kutu').replaceChildren(m);
    if (p.tur === 'video') m.play().catch(() => {});
  } catch (e) { $('i-kutu').textContent = cevir(e); }
};
const izleKapat = () => { acikPay = null; $('i-kutu').querySelector('video')?.pause(); $('i-kutu').replaceChildren(); $('sor').hidden = true; git('ev'); };
$('i-geri').onclick = izleKapat;
$('i-sil').onclick = () => { $('sor').querySelector('.hata').textContent = ''; $('sor').hidden = false; $('s-hayir').focus(); };
$('s-hayir').onclick = () => { $('sor').hidden = true; };
$('s-evet').onclick = async () => {
  const p = acikPay, b = $('s-evet'); b.disabled = true;
  try {
    await dene(sb.from('paylasimlar').delete().eq('id', p.id));
    depoP().remove([p.yol, p.kapak].filter(Boolean));
    paylar = paylar.filter(x => x !== p); payCiz(); izleKapat(); akisCikar(p.id);
  } catch (e) { $('sor').querySelector('.hata').textContent = cevir(e); }
  b.disabled = false;
};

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
  $('sec').hidden = !!yeni; $('oniz').hidden = !yeni; $('n-gonder').disabled = !yeni;
  if (!yeni) $('oniz').replaceChildren();
};
const birak = () => { if (yeni) URL.revokeObjectURL(yeni.adres); yeni = null; yeniCiz(); };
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
let donus = 'akis';
$('m-ekle').onclick = () => { donus = simdi; birak(); etiketler = []; etkCiz(); $('n-yazi').value = $('n-etk').value = ''; alanHata($('n-etk'), ''); yeniHata(''); $('cubuk').hidden = true; git('yeni'); };
$('n-vazgec').onclick = () => { yukleme?.iptal(); birak(); git(donus); };
$('sec').onclick = () => $('n-dosya').click();
$('n-dosya').onchange = e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  const vid = d.type.startsWith('video/'); yeniHata('');
  if (!vid && !d.type.startsWith('image/')) return yeniHata('Sadece video ya da fotoğraf seçebilirsin');
  if (vid && !UZANTI[d.type]) return yeniHata('Bu video türü desteklenmiyor. MP4 ya da MOV dene');
  if (vid && d.size > SINIR) return yeniHata('Bu video ' + Math.ceil(d.size / 1048576) + ' MB, en fazla 50 MB olabilir. Daha kısa bir video seç ya da kırp');
  birak();
  const bu = yeni = { d, vid, adres: URL.createObjectURL(d) }, m = document.createElement(vid ? 'video' : 'img'), b = document.createElement('button');
  m.onerror = () => { if (yeni === bu) { birak(); yeniHata('Bu dosya açılamadı, başka bir tane dene'); } };
  if (vid) { m.muted = m.playsInline = true; m.preload = 'auto'; m.onloadeddata = async () => { m.onloadeddata = null; bu.kapak = await kapakAl(m); }; }
  b.type = 'button'; b.textContent = 'Değiştir'; b.onclick = () => $('n-dosya').click();
  m.src = bu.adres; bu.m = m; $('oniz').replaceChildren(m, b); yeniCiz(); if (vid) m.load();
};
const ilerle = y => { $('cubuk').hidden = false; $('cubuk').firstElementChild.style.width = y + '%'; $('cubuk').setAttribute('aria-valuenow', y); $('n-gonder').textContent = 'Yükleniyor %' + y; };
// Büyük dosyayı parça parça yükler, bağlantı koparsa kaldığı yerden sürer
const parcali = async (dosya, yol, tur) => {
  const { session } = await dene(sb.auth.getSession());
  return new Promise((ok, no) => {
    const u = new tus.Upload(dosya, {
      endpoint: PROJE + '/storage/v1/upload/resumable', chunkSize: 6 * 1024 * 1024, retryDelays: [0, 2000, 5000, 10000],
      headers: { authorization: 'Bearer ' + session.access_token, apikey: ANAHTAR }, uploadDataDuringCreation: true, storeFingerprintForResuming: false,
      metadata: { bucketName: 'paylasim', objectName: yol, contentType: tur, cacheControl: '86400' },
      onProgress: (a, b) => ilerle(Math.floor(a / b * 100)), onSuccess: ok, onError: e => no(e)
    });
    yukleme.iptal = () => { yukleme.bitti = true; u.abort(true).catch(() => {}); no(new Error('iptal')); };
    if (yukleme.bitti) no(new Error('iptal')); else u.start();
  });
};

// Ana akış
const akis = $('akis');
let sira = [], aktif = -1, akisNo = 0, dahaVar = false, yukleniyor = false, sessiz = false;
// Tek bir oynatıcı videodan videoya taşınır: iPhone ses iznini böyle hatırlar, yalnızca bakılan video indirilir
const oyn = document.createElement('video');
oyn.loop = oyn.playsInline = true; oyn.setAttribute('playsinline', '');
const doldur = (m, w, h) => m.classList.toggle('dolu', w / h < .7);
oyn.onloadedmetadata = () => doldur(oyn, oyn.videoWidth, oyn.videoHeight);
oyn.ontimeupdate = () => { const i = oyn.parentNode?.querySelector('.sure i'); if (i && oyn.duration) i.style.width = oyn.currentTime / oyn.duration * 100 + '%'; };
const sesYaz = () => akis.querySelectorAll('.ses').forEach(b => { b.lastElementChild.textContent = sessiz ? 'Sessiz' : 'Sesli'; b.setAttribute('aria-label', sessiz ? 'Sesi aç' : 'Sesi kapat'); b.style.opacity = sessiz ? .7 : 1; });
const oynat = () => {
  oyn.muted = sessiz;
  oyn.play().catch(e => { if (e.name === 'NotAllowedError' && !sessiz) { sessiz = true; sesYaz(); oynat(); } else if (e.name === 'NotAllowedError') oyn.parentNode?.classList.add('dur'); });
};
// Akış görünmüyorsa video durur, dönünce sürer
function akisDurum() {
  if (simdi !== 'akis' || document.hidden) return oyn.pause();
  const s = sira[aktif]; if (!s) return;
  akis.scrollTop = s.kutu.offsetTop;
  if (s.p.tur === 'video' && !s.kutu.classList.contains('dur')) oynat();
}
document.addEventListener('visibilitychange', akisDurum);
const sec = n => {
  if (n === aktif || !sira[n]) return;
  sira[aktif]?.kutu.classList.remove('dur');
  aktif = n; const { p, kutu, adres } = sira[n];
  oyn.pause();
  if (p.tur === 'video' && adres) {
    kutu.insertBefore(oyn, kutu.querySelector('.tap')); oyn.src = adres;
    oyn.onerror = () => { if (oyn.parentNode === kutu) kutu.querySelector('.bilgi p').textContent = 'Bu video bu cihazda açılamadı'; };
    if (simdi === 'akis') oynat();
  } else {
    oyn.remove(); oyn.removeAttribute('src'); oyn.load();
    const m = kutu.querySelector('img.tam'); if (m && !m.src && adres) m.src = adres;
  }
  if (n >= sira.length - 3) akisYukle(false);
};
const goz = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting && simdi === 'akis') sec(sira.findIndex(s => s.kutu === x.target)); }), { root: akis, threshold: .6 });
const el = (tur, sinif, yazi) => { const x = document.createElement(tur); if (sinif) x.className = sinif; if (yazi) x.textContent = yazi; return x; };
const kart = (p, kapak, adres, resim) => {
  const kutu = el('section', 'v'), k = p.profiller;
  const ekleResim = (sinif, src) => { const m = new Image(); m.className = sinif; m.alt = ''; m.onload = () => doldur(m, m.naturalWidth, m.naturalHeight); if (src) m.src = src; kutu.append(m); };
  if (kapak) ekleResim('', kapak);
  if (p.tur === 'foto') ekleResim('tam', '');
  const tap = el('button', 'tap'); tap.setAttribute('aria-label', p.tur === 'video' ? 'Durdur veya oynat' : 'Fotoğraf');
  if (p.tur === 'video') tap.onclick = () => { if (kutu.classList.toggle('dur')) oyn.pause(); else oynat(); }; else tap.disabled = true;
  const bilgi = el('div', 'bilgi'), ad = el('button', '', '@' + k.kullanici_adi); bilgi.append(ad, el('p', '', p.aciklama));
  if (p.etiketler.length) bilgi.append(el('p', 'e', p.etiketler.map(e => '#' + e).join('  ')));
  const yan = el('div', 'yan'), y = el('button', 'yuz'); y.setAttribute('aria-label', k.kullanici_adi + ' profili'); yuzCiz(y, resim, k.kullanici_adi); yan.append(y);
  ad.onclick = y.onclick = () => profilAc(k, resim);
  kutu.append(tap, bilgi, yan);
  if (p.tur === 'video') {
    const b = el('button', 'ses'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9zM16 8c2.500 2 2.500 6 0 8l1.300 1.500c4-3 4-8 0-11z"/></svg><span></span>';
    b.onclick = () => { sessiz = !sessiz; oyn.muted = sessiz; sesYaz(); if (!kutu.classList.contains('dur')) oynat(); };
    yan.append(b); const s = el('div', 'sure'); s.append(el('i')); kutu.append(s);
  }
  return { p, kutu, adres };
};
const akisYazi = m => { akis.querySelector('#a-bos')?.remove(); if (m) { const x = el('p', '', m); x.id = 'a-bos'; akis.append(x); } };
function akisTemizle() { akisNo++; goz.disconnect(); oyn.pause(); oyn.remove(); oyn.removeAttribute('src'); oyn.load(); sira = []; aktif = -1; dahaVar = false; yukleniyor = false; akis.replaceChildren(); }
const imzala = async (kova, yollar) => {
  if (!yollar.length) return {};
  const l = await dene(sb.storage.from(kova).createSignedUrls(yollar, 86400));
  return Object.fromEntries(l.filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
};
async function akisYukle(bastan) {
  if (!ben || !bastan && (yukleniyor || !dahaVar)) return;
  if (bastan) { akisTemizle(); akisYazi('Yükleniyor…'); }
  const no = akisNo; yukleniyor = true;
  try {
    let q = sb.from('paylasimlar').select('*, profiller(*)').order('olusturma', { ascending: false }).limit(10);
    if (!bastan) q = q.lt('olusturma', sira[sira.length - 1].p.olusturma);
    const l = await dene(q);
    const [a, r] = await Promise.all([
      imzala('paylasim', l.flatMap(p => [p.yol, p.kapak]).filter(Boolean)),
      imzala('profil', [...new Set(l.map(p => p.profiller.resim).filter(Boolean))])
    ]);
    if (no !== akisNo) return;
    akisYazi(''); dahaVar = l.length === 10;
    for (const p of l) { const s = kart(p, a[p.kapak], a[p.yol], r[p.profiller.resim]); sira.push(s); akis.append(s.kutu); goz.observe(s.kutu); }
    sesYaz();
    if (!sira.length) akisYazi('Henüz paylaşım yok. İlkini eklemek için + butonuna bas.');
    else if (bastan) { akis.scrollTop = 0; sec(0); }
  } catch (e) { if (no === akisNo && !sira.length) akisYazi('Akış yüklenemedi. Ana sayfaya basıp tekrar dene.'); }
  if (no === akisNo) yukleniyor = false;
}
function akisCikar(id) {
  const i = sira.findIndex(s => s.p.id === id); if (i < 0) return;
  const [s] = sira.splice(i, 1); goz.unobserve(s.kutu);
  if (i === aktif) { oyn.pause(); oyn.remove(); aktif = -1; s.kutu.remove(); sec(Math.min(i, sira.length - 1)); } else { s.kutu.remove(); if (i < aktif) aktif--; }
  if (!sira.length) akisYazi('Henüz paylaşım yok. İlkini eklemek için + butonuna bas.');
}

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
    akisYukle(true); git('akis');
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
    const depo = sb.storage.from('profil'), eski = ben.resim, degis = { kullanici_adi: adYap($('d-ad').value), tanitim: $('d-tanit').value.trim() };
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
    evCiz(); git('ev'); akisYukle(true);
  },
  async yeni() {
    etkEkle(); if ($('n-etk').getAttribute('aria-invalid') === 'true') return;
    const y = yeni, kok = ben.id + '/' + crypto.randomUUID(), bu = yukleme = { bitti: false }, konan = [];
    bu.iptal = () => { bu.bitti = true; };
    const kontrol = () => { if (bu.bitti) throw new Error('iptal'); };
    $('oniz').lastElementChild.disabled = true;
    try {
      let dosya = y.d, tur = y.d.type, kapak = y.kapak;
      if (y.vid) { if (kapak === undefined) kapak = await kapakAl(y.m); } else {
        const w = y.m.naturalWidth, h = y.m.naturalHeight; // fotoğraf küçültülür, konum bilgisi silinir
        dosya = await jpeg(y.m, w, h, 1920); kapak = await jpeg(y.m, w, h, 640); tur = 'image/jpeg';
      }
      kontrol(); ilerle(0);
      const yol = kok + '.' + (UZANTI[tur] || 'jpg'), kyol = kapak ? kok + '-kapak.jpg' : null;
      konan.push(yol); await parcali(dosya, yol, tur); kontrol();
      if (kapak) { konan.push(kyol); await dene(depoP().upload(kyol, kapak, { contentType: 'image/jpeg', cacheControl: '86400' })); kontrol(); }
      await dene(sb.from('paylasimlar').insert({ tur: y.vid ? 'video' : 'foto', yol, kapak: kyol, aciklama: $('n-yazi').value.trim(), etiketler }));
    } catch (e) {
      if (konan.length) depoP().remove(konan);
      if (bu.bitti) return;
      $('cubuk').hidden = true; $('oniz').lastElementChild.disabled = false;
      throw e;
    } finally { if (yukleme === bu) yukleme = null; }
    birak(); await akisYukle(true); git('akis');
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
  const kotu = [...f.querySelectorAll('input:not([type=file])')].filter(i => !bak(i));
  if (kotu.length) return kotu[0].focus();
  const b = f.querySelector('button.b:not([type=button])'), h = f.querySelector('.hata'), yazi = b.textContent;
  h.textContent = ''; b.disabled = true; b.textContent = 'Bekle…';
  try { await GONDER[f.id](); } catch (x) { h.textContent = cevir(x); }
  b.disabled = f.id === 'yeni' && !yeni; b.textContent = yazi;
});
document.querySelectorAll('input').forEach(i => i.oninput = () => { if (i.getAttribute('aria-invalid') === 'true') bak(i); });
document.querySelectorAll('[data-gkutu]').forEach(k => k.hidden = !GOOGLE_ACIK);
document.onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.git) git(b.dataset.git);
  if ('duzenle' in b.dataset) duzAc();
  if ('cik' in b.dataset) sb.auth.signOut({ scope: 'local' });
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

let acik = '';
sb.auth.onAuthStateChange((olay, s) => {
  if (olay === 'PASSWORD_RECOVERY') { yenileme = true; acik = s.user.id; return git('yenisifre'); }
  if (!s) {
    acik = ''; yenileme = false; ben = kim = null; benResim = ''; akisTemizle(); yukleme?.iptal(); birak(); paylar = []; acikPay = null; $('izgara').replaceChildren(); $('i-kutu').replaceChildren(); $('sor').hidden = true; $('p-bos').textContent = 'Yükleniyor…';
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

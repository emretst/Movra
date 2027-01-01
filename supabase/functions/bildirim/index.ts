// Movra: telefona bildirim gönderir. Şifre ya da anahtar yazmak gerekmez, kendisi üretip saklar.
import webpush from "npm:web-push@3.6.7";
import postgres from "npm:postgres@3.4.7";

const db = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const SITE = "https://emretst.github.io/Movra/";
const CORS = {
  "Access-Control-Allow-Origin": "https://emretst.github.io",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
};
const YAZI: Record<string, string> = {
  takip: "seni takip etmeye başladı",
  paylasim: "yeni bir paylaşım yaptı",
  begeni: "paylaşımını beğendi",
  yorum: "paylaşımına yorum yaptı",
  yanit: "yorumuna yanıt verdi",
  yorum_begeni: "yorumunu beğendi",
  bahset: "senden bahsetti",
  istek: "seni takip etmek istiyor",
  kabul: "takip isteğini kabul etti",
};
const cevap = (veri: unknown, durum = 200) =>
  new Response(JSON.stringify(veri), { status: durum, headers: { ...CORS, "Content-Type": "application/json" } });

// Bildirim anahtarları ilk kullanımda bir kez üretilir
async function anahtarlar(): Promise<{ publicKey: string; privateKey: string }> {
  const oku = () => db`select deger from private.ayarlar where ad = 'vapid'`;
  let s = await oku();
  if (!s.length) {
    await db`insert into private.ayarlar values ('vapid', ${JSON.stringify(webpush.generateVAPIDKeys())}) on conflict do nothing`;
    s = await oku();
  }
  return JSON.parse(s[0].deger);
}

Deno.serve(async (istek) => {
  if (istek.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (istek.method === "GET") return cevap({ anahtar: (await anahtarlar()).publicKey });

    // Göndermeyi yalnızca veritabanı isteyebilir
    const [c] = await db`select deger from private.ayarlar where ad = 'cagri'`;
    if (!c || istek.headers.get("x-cagri") !== c.deger) return cevap({ hata: "izin yok" }, 401);

    const { tablo, id } = await istek.json();
    const [b] = tablo === "mesajlar"
      ? await db`select m.alan as kime, 'mesaj' as tur, p.kullanici_adi as ad, m.gonderen as kimden
          from public.mesajlar m join public.profiller p on p.id = m.gonderen where m.id = ${id}`
      : tablo === "grup_mesajlari"
      ? await db`select m.grup as kime, 'grup' as tur, p.kullanici_adi as ad, m.gonderen as kimden, g.ad as grup
          from public.grup_mesajlari m join public.profiller p on p.id = m.gonderen
          join public.gruplar g on g.id = m.grup where m.id = ${id}`
      : await db`select b.kime, b.tur, p.kullanici_adi as ad, b.kimden
          from public.bildirimler b join public.profiller p on p.id = b.kimden where b.id = ${id}`;
    if (!b) return cevap({ gonderilen: 0 });

    const grup = b.tur === "grup", mesaj = grup || b.tur === "mesaj";
    const veri = JSON.stringify({
      baslik: "Movra",
      yazi: "@" + b.ad + " " + (grup ? b.grup + " grubuna yazdı" : mesaj ? "sana mesaj gönderdi" : YAZI[b.tur] ?? "sana bir bildirim gönderdi"),
      ac: mesaj ? "m" : "b",
      etiket: b.tur + "-" + (grup ? b.kime : b.kimden),
    });
    const v = await anahtarlar();
    // Grupta: yazan, sessize alan, mesaj bildirimini kapatan ve yazanla arasında engel olan kişilere gitmez
    const cihazlar = grup
      ? await db`select c.adres, c.p256dh, c.auth from private.cihazlar c
          join public.grup_uyeleri u on u.kisi = c.kisi and u.grup = ${b.kime}
          where u.kisi <> ${b.kimden} and not u.sessiz
            and not exists (select 1 from public.bildirim_ayar a where a.kisi = u.kisi and 'mesaj' = any (a.kapali))
            and not exists (select 1 from public.engeller e
              where (e.engelleyen, e.engellenen) in ((u.kisi, ${b.kimden}::uuid), (${b.kimden}::uuid, u.kisi)))`
      : await db`select adres, p256dh, auth from private.cihazlar where kisi = ${b.kime}`;
    const sonuc = await Promise.all(cihazlar.map(async (x) => {
      try {
        const g = webpush.generateRequestDetails({ endpoint: x.adres, keys: { p256dh: x.p256dh, auth: x.auth } }, veri, {
          TTL: 86400, urgency: "high", vapidDetails: { subject: SITE, publicKey: v.publicKey, privateKey: v.privateKey },
        });
        const { "Content-Length": _, ...basliklar } = g.headers as Record<string, string>;
        const r = await fetch(g.endpoint, { method: "POST", headers: basliklar, body: new Uint8Array(g.body!), signal: AbortSignal.timeout(8000) });
        await r.body?.cancel();
        // Bildirimi kapatılmış ya da silinmiş telefon listeden çıkar
        if (r.status === 404 || r.status === 410) await db`delete from private.cihazlar where adres = ${x.adres}`;
        if (!r.ok) console.error("bildirim servisi", r.status);
        return r.ok;
      } catch (e) {
        console.error("gonderilemedi", String(e));
        return false;
      }
    }));
    return cevap({ gonderilen: sonuc.filter(Boolean).length });
  } catch (e) {
    console.error(String(e));
    return cevap({ hata: "olmadi" }, 500);
  }
});

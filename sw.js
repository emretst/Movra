// Movra kapalıyken gelen bildirimleri gösterir. Sayfaları saklamaz.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let v = {};
  try { v = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(v.baslik || 'Movra', {
    body: v.yazi || 'Yeni bir bildirimin var', icon: 'simge/m-192.png', tag: v.etiket, lang: 'tr', data: { ac: v.ac === 'm' ? 'm' : 'b' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ac = e.notification.data?.ac || 'b';
  e.waitUntil((async () => {
    const [acik] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (acik) { acik.postMessage({ ac }); try { return await acik.focus(); } catch (x) {} }
    return self.clients.openWindow('./?ac=' + ac);
  })());
});

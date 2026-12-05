// Zamerko: работа без интернет. Смени CACHE при всяко обновление.
const CACHE = 'zamerko-v0.6.0';
const FILES = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const fresh = req => fetch(req, { cache: 'no-store' });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const isPage = req.mode === 'navigate' || req.url.endsWith('/') || req.url.endsWith('index.html');
  if (isPage) {
    // Страницата: първо от мрежата (до 4 с), за да идват обновленията веднага; без връзка от кеша
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await Promise.race([fresh(req), new Promise((_, rej) => setTimeout(rej, 4000))]);
        if (r.ok) { c.put('./index.html', r.clone()); return r; }
      } catch (err) {}
      return (await c.match('./index.html')) || (await c.match(req, { ignoreSearch: true })) || Response.error();
    })());
    return;
  }
  // Иконите и останалото: от кеша, обновява се на заден план
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fresh(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || Response.error();
  }));
});

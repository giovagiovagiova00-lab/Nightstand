/* Lets Nightstand open without a connection. */
const SHELL = 'nightstand-shell-v3';
const COVERS = 'nightstand-covers';   // filled by the app itself
const FILES = ['./', 'config.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('nightstand-') && k !== SHELL && k !== COVERS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  // The page and its settings: newest version when online, saved one when not (or when the network is slow).
  const config = url.origin === location.origin && url.pathname.endsWith('/config.js');
  if (req.mode === 'navigate' || config) {
    e.respondWith((async () => {
      const key = config ? 'config.js' : './';
      const shell = await caches.open(SHELL);
      const saved = await shell.match(key);
      const fresh = fetch(req.url, { cache: 'no-cache' }).then(r => { if (r.ok) shell.put(key, r.clone()); return r; });
      if (!saved) return fresh;
      fresh.catch(() => {});
      const slow = new Promise(ok => setTimeout(ok, 2500, saved));
      return Promise.race([fresh.then(r => (r.ok ? r : saved)), slow]).catch(() => saved);
    })());
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  if (req.destination === 'image') {
    e.respondWith(caches.open(COVERS).then(c => c.match(req.url)).then(r => r || fetch(req)));
  }
});

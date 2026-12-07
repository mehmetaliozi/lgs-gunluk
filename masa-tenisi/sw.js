/* Masa Tenisi service worker
   - Oyun dosyaları önbelleğe alınır: internet yokken de açılır.
   - Önce ağdan dener (güncel sürüm hemen gelir), ağ yoksa önbellekten açar.
   - Supabase istekleri hiç önbelleğe alınmaz (jetonlar her zaman sunucudan). */
const VERSION = 'mt-v1';
const CORE = [
  './', './net.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-180.png', './icons/favicon-48.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mt-') && k !== VERSION && k !== 'mt-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Yazı tipi (Google Fonts): önbellekten, yoksa ağdan alıp sakla
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('mt-fonts').then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith('/masa-tenisi/')) return;

  // Oyun dosyaları: önce ağ (güncel sürüm), ağ yoksa önbellek
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(r => {
      if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req.mode === 'navigate' ? './' : req, copy)); }
      return r;
    }).catch(() => caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : undefined)))
  );
});

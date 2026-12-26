/* 芽斗士：萤野狂潮 · v3.0.0 PWA service worker
   只预缓存运行时资源；README 与 screenshots 不进入离线包。 */
const VERSION = '3.13.0';
const CACHE = 'budbound-v' + VERSION;
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css?v=' + VERSION, './css/mobile.css?v=' + VERSION,
  './js/data.js?v=' + VERSION, './js/audio.js?v=' + VERSION,
  './js/game.js?v=' + VERSION, './js/render.js?v=' + VERSION,
  './js/ui.js?v=' + VERSION, './js/mobile.js?v=' + VERSION,
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.indexOf('budbound-') === 0 && k !== CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put('./index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

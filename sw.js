// Service Worker: Network-first, Fallback auf Cache → App startet auch offline (mit den zuletzt geladenen Kursen).
const CACHE = 'marktpuls-v9';
const NEVER_CACHE = ['api.coingecko.com', 'api.alternative.me', 'api.binance.com', 'api.exchange.coinbase.com', 'api.twelvedata.com'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (NEVER_CACHE.includes(url.hostname)) return;

  e.respondWith(
    // Eigene Dateien immer beim Server prüfen: Sonst mischt der Browser nach einem Update alte und neue Module.
    fetch(url.origin === location.origin ? new Request(request.url, { cache: 'no-cache' }) : request)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request)),
  );
});

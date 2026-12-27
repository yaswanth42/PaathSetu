/* PaataSethu Service Worker v4 — App Shell + Pre-cached JS/CSS + Offline Fallback */
const CACHE_NAME = 'paatasethu-shell-v4';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/paathasetu-icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      try {
        const htmlRes = await cache.match('/index.html');
        if (htmlRes) {
          const html = await htmlRes.text();
          const assets = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);
          if (assets.length > 0) {
            await cache.addAll(assets);
          }
        }
      } catch {
        // ignore asset precache errors on constrained networks
      }
    }).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache API calls or non-GET requests (IndexedDB manages offline lesson data)
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }

  // SPA navigation requests: network-first, fall back to cached app shell so offline refresh works
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // Same-origin static assets (JS/CSS/SVG/manifest): cache-first (ignore Vary/search for crossorigin module scripts)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached =
          (await cache.match(request, { ignoreVary: true, ignoreSearch: true })) ||
          (await cache.match(url.pathname, { ignoreVary: true, ignoreSearch: true }));
        if (cached) {
          fetch(request)
            .then((res) => {
              if (res && res.status === 200) cache.put(url.pathname, res.clone());
            })
            .catch(() => {});
          return cached;
        }
        const res = await fetch(request);
        if (res && res.status === 200) {
          cache.put(url.pathname, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // Fonts (e.g., Noto Sans Telugu): cache opportunistically for offline readability
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((cached) => {
        return (
          cached ||
          fetch(request)
            .then((res) => {
              if (res && res.status === 200) {
                const clone = res.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
              }
              return res;
            })
            .catch(() =>
              url.hostname.includes('fonts.googleapis.com')
                ? new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } })
                : Response.error()
            )
        );
      })
    );
  }
});

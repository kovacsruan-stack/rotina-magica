const CACHE_NAME = 'rotina-magica-shell-v3';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/lumi.svg'];
const STATIC_PREFIXES = ['/assets/', '/icons/', '/images/'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('rotina-magica-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API, authentication, family data, session or billing responses.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('/', response.clone())).catch(() => {}));
      return response;
    }).catch(async () => (await caches.match('/')) || Response.error()));
    return;
  }

  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) || url.pathname === '/manifest.webmanifest') {
    // Network-first keeps remotely deployed UI/assets fresh; cached copies are only fallback.
    event.respondWith(fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone())).catch(() => {}));
      return response;
    }).catch(async () => (await caches.match(request)) || Response.error()));
  }
});

const CACHE_NAME = 'rotina-magica-shell-v2';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/lumi.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('rotina-magica-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API responses, account data, session state or billing responses.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    const responsePromise = fetch(request).then(
      (response) => {
        const cacheWrite = response.ok
          ? caches.open(CACHE_NAME).then((cache) => cache.put('/', response.clone())).catch(() => {})
          : Promise.resolve();
        return { response, cacheWrite };
      },
      async () => ({ response: (await caches.match('/')) || Response.error(), cacheWrite: Promise.resolve() })
    );

    // Register lifecycle work synchronously; clone the response before returning it to the browser.
    event.respondWith(responsePromise.then(({ response }) => response));
    event.waitUntil(responsePromise.then(({ cacheWrite }) => cacheWrite).catch(() => {}));
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    const responsePromise = caches.match(request).then((cached) => {
      if (cached) return { response: cached, cacheWrite: Promise.resolve() };
      return fetch(request).then((response) => {
        const cacheWrite = response.ok && response.type === 'basic'
          ? caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone())).catch(() => {})
          : Promise.resolve();
        return { response, cacheWrite };
      });
    });

    event.respondWith(responsePromise.then(({ response }) => response));
    event.waitUntil(responsePromise.then(({ cacheWrite }) => cacheWrite).catch(() => {}));
  }
});

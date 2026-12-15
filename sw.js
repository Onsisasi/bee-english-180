const CACHE = 'bee-english-180-v4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key !== CACHE).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

async function cacheResponse(request, response) {
  if (!response || (!response.ok && response.type !== 'opaque')) return response;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  } catch (_) {
    // Cross-origin or storage errors should not block the live response.
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  // Navigation uses network first so a newly committed GitHub version appears quickly.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => cacheResponse(request, response))
        .catch(async () => (await caches.match(request)) || caches.match('./index.html'))
    );
    return;
  }

  // Photographs and icons use cache first, then the network. A failed image is
  // allowed to fail so the HTML can show its clear offline fallback message.
  if (request.destination === 'image') {
    event.respondWith(
      caches.match(request).then(cached => cached ||
        fetch(request).then(response => cacheResponse(request, response))
      )
    );
    return;
  }

  // App resources use stale-while-revalidate for fast repeat loading.
  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request)
        .then(response => cacheResponse(request, response))
        .catch(() => cached);
      return cached || network;
    })
  );
});

// Keeps card pictures in the browser once they have loaded, so a card seen
// once shows again without the network. Only image requests are touched;
// everything else goes to the network as usual.
const CACHE = 'card-pictures-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image') return;
  if (new URL(request.url).origin === self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const kept = await cache.match(request.url);
      if (kept) return kept;
      const response = await fetch(request);
      // The picture hosts send no CORS headers, so responses are opaque
      // (status 0); they are kept too, as an <img> can still show them.
      if (response.ok || response.type === 'opaque') await cache.put(request.url, response.clone());
      return response;
    }),
  );
});

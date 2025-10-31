const CACHE_NAME = 'privydocs-cache-v1';
const ASSETS = [
  '../index.html',
  './index.js',
  './components/app-root.js'
];

/*

Optional enhancement (for local dev)

For local testing where paths may vary, you can add a check:
const BASE_URL = self.location.pathname.replace('service-worker.js', '');
const ASSETS = [
  `${BASE_URL}../index.html`,
  `${BASE_URL}index.js`,
  `${BASE_URL}components/app-root.js`
];


*/

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(res => res || fetch(event.request))
  );
});

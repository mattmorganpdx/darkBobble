// Template: `precache.mjs` fills in the two constants and writes the result to dist/sw.js.
const VERSION = '__VERSION__';
/** @type {[url: string, integrity: string][]} */
const FILES = __FILES__;

// Cache storage is shared by every site on the origin, and github.io hosts other games beside this one.
const PREFIX = 'ashen-vigil-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(activate());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(respond(request));
  }
});

async function precache() {
  const cache = await caches.open(CACHE);
  // The integrity check fails the install if a CDN still serves files from another deploy;
  // the browser then tries again at the next update check instead of keeping a mixed build.
  await cache.addAll(FILES.map(([url, integrity]) => new Request(url, { integrity, cache: 'reload' })));
}

async function activate() {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
  await self.clients.claim();
}

async function respond(request) {
  const { origin, pathname } = new URL(request.url);
  const isRoot = origin + pathname === self.registration.scope;
  const cache = await caches.open(CACHE);
  const hit = await cache.match(isRoot ? 'index.html' : request, { ignoreSearch: true, ignoreVary: true });
  return hit ?? fetch(request);
}

/*
 * Keeps a copy of the site so it opens without a connection. The build fills in
 * the two values below. A new version waits until every open tab is closed, so a
 * duel never has its files swapped underneath it.
 */
const VERSION = '__VERSION__';
const FILES = __FILES__;
// Other sites can share this address, so only ever touch our own copies.
const OURS = `mm ${self.registration.scope} `;
const CACHE = OURS + VERSION;
const HOME = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(OURS) && k !== CACHE).map((k) => caches.delete(k)))));
});

const kept = (what) => caches.open(CACHE).then((c) => c.match(what, { ignoreVary: true }));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(HOME)) return;
  if (e.request.mode === 'navigate') {
    // The page itself comes from the network when there is one, so updates arrive.
    if (url.pathname === HOME || url.pathname === `${HOME}index.html`) e.respondWith(fetch(e.request).catch(async () => (await kept('index.html')) ?? Response.error()));
    return;
  }
  // Everything else has its version in its name, so the copy is always right.
  e.respondWith(kept(e.request).then((r) => r ?? fetch(e.request)));
});

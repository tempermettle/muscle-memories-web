/*
 * The older app used to live at this address and kept an offline copy of itself.
 * This takes that worker's place, clears its copies and removes itself. Like any
 * update, it waits until every tab with the older app in it is closed.
 * The app's own worker, in classic/, has a different scope and isn't touched.
 */
const OURS = `mm ${self.registration.scope} `;

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(OURS)).map((k) => caches.delete(k))))
    .then(() => self.registration.unregister()));
});

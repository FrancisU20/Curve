// Kill-switch: replaces the old Flutter service worker on user devices.
// When the Flutter SW checks for updates it fetches this file, installs it,
// and the activate handler below wipes every cache and unregisters itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => clients.claim())
      .then(() => self.registration.unregister())
  );
});

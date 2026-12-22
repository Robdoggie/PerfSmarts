const CACHE = 'perfsmarts-v31';
const PREFIX = 'perfsmarts-';
const ASSETS = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];

// Save the app's files, one by one (a missing file can't stop the install).
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.all(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))
    )
  );
  self.skipWaiting();
});

// Remove only THIS app's older saved copies. Never touch other apps on this site.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function save(req, res) {
  if (res && res.status === 200) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
}

function saved(req) {
  return caches.open(CACHE).then(c => c.match(req)).then(r => r || caches.match(req));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || /\.(html|json)$/.test(url.pathname);
  if (isPage) {
    // Pages and manifests: newest version when online, saved copy when offline.
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(res => save(req, res))
        .catch(() => saved(req).then(r => r || caches.match('./index.html')))
    );
  } else {
    // Images and other files: saved copy first, then the network.
    e.respondWith(
      saved(req).then(r => r || fetch(req).then(res => save(req, res)))
    );
  }
});

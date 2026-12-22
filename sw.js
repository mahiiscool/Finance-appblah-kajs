const CACHE = 'money-v72';
const ASSETS = ['./', 'index.html', 'styles.css', 'core.js', 'vault.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'changelog.json'];
// The newest files come from the internet first. A connection that never answers must not keep the app from opening, so after
// this long the copy saved on the phone is used, and the rest of the files come from there too so versions do not mix.
const WAIT = 3000, STAY = 30000;
let savedUntil = 0;

self.addEventListener('install', (e) => {
  // reload skips the browser's own cache, so a new version never saves an old file.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const pinnedCdn = url.origin === 'https://cdn.jsdelivr.net' || url.origin === 'https://tessdata.projectnaptha.com';
  if (!sameOrigin && !pinnedCdn) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit && (pinnedCdn || Date.now() < savedUntil)) return hit;
      const net = fetch(req, sameOrigin ? { cache: 'no-cache' } : undefined).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
      if (!hit) return net;
      return Promise.race([net, new Promise((ok) => setTimeout(() => ok(null), WAIT))]).then((res) => {
        if (res) return res;
        savedUntil = Date.now() + STAY; return hit;
      });
    })
  );
});

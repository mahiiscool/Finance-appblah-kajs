const CACHE = 'money-v73';
const ASSETS = ['./', 'index.html', 'styles.css', 'core.js', 'vault.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'changelog.json'];
// These carry the version in them, so a copy with an old one is never saved. node tests/set-version.mjs writes it in all of them.
const MARKED = ['index.html', 'styles.css', 'core.js', 'app.js', 'changelog.json'];
// Every version is saved whole when it is installed, and the app only ever opens from that copy. So it opens right away, with or
// without internet, and files from two versions never mix. A new version comes in through this file: change CACHE every time.

self.addEventListener('install', (e) => {
  // reload skips the browser's own cache, so a new version never saves an old file.
  // Right after an update goes up, the server can still hand out an old file. Then nothing is installed and the next check tries again.
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })));
    for (const f of MARKED) {
      const r = await c.match(f);
      if (!(await r.text()).includes(f === 'changelog.json' ? '"v": ' + CACHE.slice(7) + ',' : CACHE)) { await caches.delete(CACHE); throw new Error('Old ' + f); }
    }
    await self.skipWaiting();
  })());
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
    caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: sameOrigin }).then((hit) => {
      if (hit) return hit;
      // Not saved, like the screenshot reader the first time, or a phone that cleared the saved copy.
      return fetch(req, sameOrigin ? { cache: 'no-cache' } : undefined).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); e.waitUntil(c.put(req, copy)); }
        return res;
      }).catch(async (err) => { const x = req.mode === 'navigate' && await c.match('index.html'); if (x) return x; throw err; });
    }))
  );
});

// Network first (always the newest build when online), cached copy when offline.
const CACHE = 'robot-mecanum-3d';
const EXTRA = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];

/** Stores the page with the exact files it names, and drops files of older builds. */
async function refresh() {
  const cache = await caches.open(CACHE);
  const page = await fetch('./', { cache: 'no-cache' });
  if (!page.ok) throw new Error(`HTTP ${page.status}`);
  const files = [...(await page.clone().text()).matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll([...files, ...EXTRA]);
  await cache.put('./', page);
  const keep = new Set(files.map((f) => new URL(f, location.href).href));
  for (const req of await cache.keys()) if (req.url.includes('/assets/') && !keep.has(req.url)) await cache.delete(req);
}

self.addEventListener('install', (e) => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const home = request.mode === 'navigate' && url.pathname === new URL('./', location.href).pathname;
  e.respondWith(
    fetch(request)
      .then((res) => {
        if (home) e.waitUntil(refresh().catch(() => {}));
        return res;
      })
      .catch(async () => (await caches.match(home ? './' : request)) ?? Response.error())
  );
});

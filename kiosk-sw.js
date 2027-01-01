// Minimal app-shell service worker for the kiosk PWA.
//
// App-shell caching only — every kiosk screen needs a live Supabase call
// anyway (stock, coupons, finalizing a sale), so there is no offline
// sale-recording mode here. This only makes kiosk.html itself and its own
// static assets load instantly on reopen/install, same as any installed app.
//
// 2026-11-01: kiosk.html was cache-first with a CACHE_NAME that never
// changes between deploys, so an installed device's cached copy was never
// invalidated by a new deploy -- staff could be running JS from whenever
// they first opened the app, silently, with no way to tell (found when
// Shalini's app was missing menu items that had shipped weeks earlier).
// kiosk.html is now network-first (falls back to cache only when the
// network fetch fails, e.g. briefly offline) so every open picks up the
// live file when online; manifest/icons stay cache-first since they're
// static and the instant-load benefit still applies there. CACHE_NAME is
// also bumped so every device's stale v1 entry is dropped by the existing
// activate-handler cleanup below.
//
// 2026-12-29 (v3): the shell now lists every same-origin file kiosk.html needs
// to start. Files that can change along with kiosk.html are network-first too,
// so an open kiosk never mixes a new page with an old script.
//
// 2026-12-29 (v4): the log-in moved to staff.html + staff.js, which are part of
// the shell. Files are asked for afresh (not from the browser's 10-minute copy)
// and kept under their plain address, so one stored copy exists per file and a
// link's details, such as a reset code, are never stored.
//
// 2026-12-30 (v5): brown, beige and gold; tokens.css and manifest.json changed, the list of files did not.
//
// 2027-01-01 (v6): new-stock.js joined the list.
const CACHE_NAME = 'meensha-kiosk-shell-v6';
const NETWORK_FIRST_ASSETS = ['kiosk.html', 'staff.html', 'staff.js', 'tokens.css', 'upi.js', 'approve.js', 'new-stock.js', 'saree/pages.js'];
const SHELL_ASSETS = [
  'kiosk.html',
  'staff.html',
  'staff.js',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'tokens.css',
  'upi.js',
  'approve.js',
  'new-stock.js',
  'saree/pages.js',
  'badge_176.webp',
  'jsqr.js',
  'qrcode.js',
  'vendor/tiptap-notes.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS.map((path) => new Request(path, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

// Same-origin app-shell assets only; everything else (Supabase REST/RPC/Edge
// Function calls, Google Fonts, product photos) goes straight to the network
// — never intercepted, never cached stale.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const match = SHELL_ASSETS.find((path) => url.pathname.endsWith('/' + path) || url.pathname === '/' + path);
  if (!match) return;

  if (NETWORK_FIRST_ASSETS.includes(match)) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open(CACHE_NAME).then((cache) => cache.put(url.origin + url.pathname, copy));
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      });
    })
  );
});

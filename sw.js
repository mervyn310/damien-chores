// ─────────────────────────────────────────────────────────────
// OFFLINE HELPER ("service worker"): keeps a copy of the app's own files
// on the phone, so the app opens even without internet.
//
// - With internet: always fetches the newest files (so updates arrive
//   straight away), and refreshes the saved copy.
// - Slow or no internet: uses the saved copy (after at most 4 seconds).
// - The family's data is NOT handled here: that is src/sync.js
//   (saved copy on the phone + the Google Sheet).
//
// If you add a new file to the app, add it to FILES below.
// ─────────────────────────────────────────────────────────────

const CACHE = 'damien-chores-app-v1';
const WAIT_FOR_NETWORK_MS = 4000;

const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'src/app.js',
  'src/model.js',
  'src/settings.js',
  'src/sync.js',
  'src/logic/calculate.js',
  'src/logic/clean.js',
  'src/logic/dates.js',
  'src/storage/local.js',
  'src/storage/sheet.js',
  'src/screens/today.js',
  'src/screens/week.js',
  'src/screens/balance.js',
  'src/screens/dad.js',
  'src/ui/format.js',
  'src/ui/icons.js',
  'src/ui/theme.js',
  'src/ui/faceid.js',
];

// First time: save all the app's files.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) =>
    // One by one, so one missing file doesn't stop the rest.
    Promise.all(FILES.map((f) => cache.add(new Request(f, { cache: 'no-cache' })).catch(() => {})))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The Google Sheet: never from the saved copy (sync.js handles offline).
  if (url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) return;

  // Fonts: they never change, so the saved copy first.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req));
    return;
  }

  // The app's own files: newest from the internet, saved copy if offline.
  if (url.origin === self.location.origin) event.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  // Pages are saved under their address without the #part.
  const key = req.mode === 'navigate' ? new URL(req.url).pathname : req;

  const fromNetwork = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) cache.put(key, res.clone());
    return res;
  });

  fromNetwork.catch(() => {}); // (no internet is handled below)
  const timeout = new Promise((resolve) => setTimeout(resolve, WAIT_FOR_NETWORK_MS, null));
  try {
    const res = await Promise.race([fromNetwork, timeout]);
    if (res) return res;
  } catch {
    // no internet: use the saved copy below
  }
  const saved = (await cache.match(key, { ignoreSearch: true }))
    || (req.mode === 'navigate' ? await cache.match('index.html') || await cache.match('./') : null);
  if (saved) return saved;
  return fromNetwork; // nothing saved yet: wait for the internet after all
}

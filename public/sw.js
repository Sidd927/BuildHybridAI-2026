// ShieldDocket offline shell. Caches only the app's own static files — never case data
// (cases live in IndexedDB) and never cross-origin responses (Firebase / Gemini calls).
const CACHE_NAME = 'shielddocket-shell-v6';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/fixtures/notice.png',
  '/fixtures/paystub.png',
  '/fixtures/volunteer-letter.png',
  '/fixtures/paystub-oct-1-15.pdf',
];

async function precacheBuiltAssets(cache) {
  const indexRes = await fetch('/index.html', { cache: 'no-store' });
  if (!indexRes.ok) return;
  const html = await indexRes.text();
  const assets = new Set(html.match(/\/assets\/[A-Za-z0-9._-]+\.(?:js|css|mjs)/g) || []);
  // Fonts are referenced from CSS, not index.html — precache latin WOFF2 files so typography works offline
  for (const asset of Array.from(assets)) {
    if (!asset.endsWith('.css')) continue;
    try {
      const cssRes = await fetch(asset, { cache: 'no-store' });
      if (!cssRes.ok) continue;
      const css = await cssRes.text();
      for (const font of css.match(/\/assets\/[A-Za-z0-9._-]*latin-(?!ext)[A-Za-z0-9._-]*\.woff2/g) || []) {
        assets.add(font);
      }
    } catch {
      // Skip fonts if CSS enumeration fails; runtime caching will still pick them up
    }
  }
  // Lazily loaded chunks (PDF.js and its worker) are not in index.html; take them from the build manifest
  try {
    const manifestRes = await fetch('/asset-manifest.json', { cache: 'no-store' });
    if (manifestRes.ok) {
      const manifest = await manifestRes.json();
      for (const entry of Object.values(manifest)) {
        if (entry && typeof entry.file === 'string' && /\.(?:js|mjs|css)$/.test(entry.file)) assets.add(`/${entry.file}`);
        for (const css of (entry && entry.css) || []) assets.add(`/${css}`);
      }
    }
  } catch {
    // Manifest unavailable — lazy chunks will be cached at runtime instead
  }
  if (assets.size > 0) await cache.addAll(Array.from(assets));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(SHELL_ASSETS);
        try {
          await precacheBuiltAssets(cache);
        } catch {
          // Allow SW install to finish even if dynamic asset enumeration fails offline
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigation with cached offline shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('/index.html', { ignoreVary: true }).then((r) => r || Response.error()))
    );
    return;
  }

  // Cache-first for hashed static assets
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((res) => {
          if (res.ok && url.pathname.startsWith('/assets/')) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        })
        .catch(() => Response.error());
    })
  );
});

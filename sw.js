// ═══════════════════════════════════════════════════════════════
//  Jackey Smart 代工厂考察清单 — Service Worker
//  Offline-first cache strategy for iPad PWA
// ═══════════════════════════════════════════════════════════════

const CACHE_NAME = 'jackey-factory-eval-v1';
const APP_SHELL = [
  '.',
  'index.html',
  'manifest.json',
];

// Install: cache the app shell
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching app shell');
      return cache.addAll(APP_SHELL);
    }).then(() => {
      console.log('[SW] Skip waiting');
      return self.skipWaiting();
    })
  );
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[SW] Claiming clients');
      return self.clients.claim();
    })
  );
});

// Fetch: network-first with cache fallback
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  // Skip chrome-extension and non-http(s) requests
  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  event.respondWith(
    (async () => {
      // Try network first
      try {
        const networkResponse = await fetch(event.request);

        // Cache a copy of successful responses (except data: URLs)
        if (networkResponse.ok && !url.protocol.startsWith('data')) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, networkResponse.clone());
        }

        return networkResponse;
      } catch (networkError) {
        // Network failed — serve from cache
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          console.log('[SW] Serving from cache:', event.request.url);
          return cachedResponse;
        }

        // If requesting a navigation (HTML page), return the cached index.html
        if (event.request.mode === 'navigate') {
          const cachedIndex = await caches.match('index.html');
          if (cachedIndex) {
            console.log('[SW] Serving cached index.html for navigation');
            return cachedIndex;
          }
        }

        // Nothing in cache either — re-throw error
        throw networkError;
      }
    })()
  );
});

// Handle messages from the page
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// OptionsPulse Service Worker v2.1 — No external icon dependencies
const CACHE = 'optionspulse-v3';

// Only cache the files we know exist — no icons folder needed
const STATIC = [
  './',
  './index.html',
  './manifest.json',
];

// Install
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(STATIC))
      .then(() => self.skipWaiting())
      .catch(err => {
        console.warn('SW cache error (non-fatal):', err);
        return self.skipWaiting(); // still activate even if cache fails
      })
  );
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch — network first, cache fallback
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Skip non-GET requests
  if (e.request.method !== 'GET') return;

  // Don't cache Angel One API calls — always fresh
  if (url.hostname.includes('angelone') || url.hostname.includes('angelbroking')) {
    e.respondWith(
      fetch(e.request).catch(() => new Response('{"status":false}', {
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  // Cache-first for Google Fonts
  if (url.hostname.includes('fonts.googleapis') || url.hostname.includes('fonts.gstatic')) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
          return res;
        });
      }).catch(() => new Response('', { status: 503 }))
    );
    return;
  }

  // Network first for everything else (app shell)
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(c => c || new Response('Offline', { status: 503 })))
  );
});

// Push notification — uses emoji as icon fallback (no file needed)
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {};
  const title = d.title || '📊 OptionsPulse Signal';
  const options = {
    body: d.body || 'New F&O signal detected',
    // No icon field — avoids 404 error. Browser uses default.
    vibrate: [200, 100, 200],
    data: { url: './' },
    tag: 'op-signal',
    renotify: true,
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data?.url || './'));
});

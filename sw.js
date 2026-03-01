// OptionsPulse Service Worker v2.0
const CACHE = 'optionspulse-v2';
const STATIC = [
  './',
  './index.html',
  './js/angelone.js',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Barlow+Condensed:wght@400;600;700;900&family=Rajdhani:wght@400;500;600;700&display=swap',
];

// Install — cache static assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(STATIC)).then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch — network first, cache fallback
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Don't cache Angel One API calls
  if (url.hostname.includes('angelone') || url.hostname.includes('angelbroking')) {
    e.respondWith(fetch(e.request).catch(() => new Response('{"status":false}', {
      headers: { 'Content-Type': 'application/json' }
    })));
    return;
  }

  // Cache-first for fonts and static assets
  if (url.hostname.includes('fonts.googleapis') || url.hostname.includes('fonts.gstatic')) {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }))
    );
    return;
  }

  // Network first for everything else
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

// Push notification handler
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : { title: 'OptionsPulse', body: 'New signal detected' };
  e.waitUntil(
    self.registration.showNotification(d.title || 'OptionsPulse Signal', {
      body: d.body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-72.png',
      vibrate: [200, 100, 200, 100, 200],
      data: { url: './' },
      tag: 'signal',
      renotify: true,
      actions: [
        { action: 'view', title: '👁 View Signal' },
        { action: 'dismiss', title: 'Dismiss' },
      ]
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action !== 'dismiss') {
    e.waitUntil(clients.openWindow(e.notification.data?.url || './'));
  }
});

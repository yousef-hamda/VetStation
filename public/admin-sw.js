// VetStation admin service worker: instant app start from cache, background refresh, push alerts.
const VERSION = 'vs-admin-v1';
const SHELL = ['/admin', '/admin.css', '/admin.js', '/admin.webmanifest', '/assets/app-icon-192.png', '/assets/vetstation-logo-square.jpeg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

// Stale-while-revalidate for the app shell; the API is always network-only.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = url.pathname === '/admin' || url.pathname === '/admin/' ? '/admin' : url.pathname;
  if (!SHELL.includes(key)) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => {
    const cached = await cache.match(key);
    const network = fetch(event.request).then((response) => { if (response.ok) void cache.put(key, response.clone()); return response; }).catch(() => cached);
    return cached ?? network;
  }));
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'VetStation', body: event.data?.text() ?? '' }; }
  event.waitUntil((async () => {
    await self.registration.showNotification(data.title || 'VetStation', {
      body: data.body || '', tag: data.tag, renotify: true, icon: '/assets/app-icon-192.png', badge: '/assets/app-icon-192.png',
      data: { url: data.url || '/admin' }, lang: 'he', dir: 'auto',
    });
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) client.postMessage({ type: 'vs-refresh' });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/admin', location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).pathname.startsWith('/admin')) { await client.focus(); client.postMessage({ type: 'vs-open', url: target }); return; }
    }
    await self.clients.openWindow(target);
  })());
});

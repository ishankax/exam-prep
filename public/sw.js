// Network-first everywhere so updates show at once; cached copies only when offline.
// Study data (theory, flashcards, saved questions, exam list) is cached for offline reading; it is cleared on sign-out.
// Other API calls are never cached.
const CACHE = 'exam-prep-v19';
const API_CACHE = 'exam-prep-api';
const SHELL = ['/', '/app.js', '/style.css', '/icon.svg', '/manifest.webmanifest', '/icons.js', '/lab.js', '/lab.css', '/lab-x1.js', '/lab-x2.js', '/lab-x1.css', '/lab-x2.css'];
const OFFLINE_API = /^\/api\/(theory|cards|bookmarks|exams|me)$/;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== API_CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isApi = url.pathname.startsWith('/api/');
  if (isApi && !OFFLINE_API.test(url.pathname)) return;
  const cacheName = isApi ? API_CACHE : CACHE;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(cacheName).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || (isApi ? new Response(JSON.stringify({ error: 'You are offline.' }), { status: 503, headers: { 'content-type': 'application/json' } }) : caches.match('/')))));
});

// Web push: the push has no data; read the unread inbox and show the newest items (the session cookie is sent).
self.addEventListener('push', (e) => {
  e.waitUntil(fetch('/api/inbox?unread=1', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : { items: [] })).then(async (d) => {
    const items = (d.items || []).slice(0, 3);
    if (!items.length) return self.registration.showNotification('Eudora Exam Prep', { body: 'You have new updates.', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'exam-prep' });
    for (const it of items) await self.registration.showNotification(it.title, { body: it.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: `n-${it.id}`, data: { url: it.url || '#/inbox', id: it.id } });
  }).catch(() => self.registration.showNotification('Eudora Exam Prep', { body: 'You have new updates.', icon: '/icon-192.png' })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = `/${(e.notification.data && e.notification.data.url) || '#/inbox'}`.replace('//', '/');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
    const w = wins.find((x) => new URL(x.url).origin === location.origin);
    if (w) { w.focus(); return w.navigate(target); }
    return self.clients.openWindow(target);
  }));
});

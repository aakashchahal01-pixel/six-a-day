// Offline copy of the app. A new version waits until the person taps Update or closes the app.
const V = 'app-3.6.0', PICS = 'pics-1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/store.js', 'js/plan.js', 'js/library.js', 'js/io.js', 'js/topup.js', 'js/stats.js', 'js/recap.js', 'js/lookback.js', 'js/mind.js', 'js/mindview.js', 'js/art.js', 'js/mark.js', 'js/review.js', 'js/books.js', 'js/bookview.js', 'js/suggest.js', 'js/discover.js', 'js/explore.js', 'library/paths.json', 'library/books.json', 'library/quiz.json', 'library/library.json', 'library/manifest.json', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('app-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    if (u.searchParams.has('fresh') || u.searchParams.has('v')) return; // library checks always go to the network
    e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })) || fetch(e.request)));
  } else if (e.request.destination === 'image') {
    e.respondWith(caches.open(PICS).then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok || r.type === 'opaque') { c.put(e.request, r.clone()).then(async () => { const k = await c.keys(); if (k.length > 160) await Promise.all(k.slice(0, 40).map(x => c.delete(x))); }).catch(() => {}); } return r;
    }));
  }
});

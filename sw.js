// Offline-Cache für die iPhone-/Web-Version. Version hochzählen, wenn index.html sich ändert.
const P = 'goat-', V = P + '1.4.1';  // P: eigener Präfix je App, damit Apps auf derselben Adresse sich nicht gegenseitig löschen
const CORE = ['./', 'index.html', 'scan-core.js', 'scan.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
// Neue Version wartet, bis die App geschlossen wurde (kein skipWaiting), und lädt am HTTP-Cache vorbei: sonst mischen sich alte index.html und neue scan.js
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(P) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// shortcut: Kartenbilder werden erst beim ersten Anzeigen gespeichert, nicht alle 45 MB vorab
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return res;
  })));
});

// Garde la page pour l'ouvrir sans réseau, et rouvre la messagerie quand on touche une alerte.
const CACHE = 'cadeau-17';
const PAGES = ['./', 'style.css', 'avant.js', 'app.js', 'coffre.js', 'voix.js', 'micro.js', 'plus.js', 'extras.js', 'portraits.js', 'lettres.json', 'icone-192.png', 'scene3d.js', 'emballage.js', 'tissu.js', 'lib/three.module.js', 'sons/musique.m4a', 'sons/ruban.m4a', 'sons/dechire1.m4a', 'sons/dechire2.m4a', 'sons/dechire3.m4a', 'sons/dechire4.m4a', 'sons/tombe.m4a', 'sons/froisse.m4a', 'sons/pose.m4a', 'sons/lettre.m4a', 'sons/deplie.m4a', 'sons/couvercle.m4a', 'sons/ding.m4a'];
// Pas de skipWaiting : une nouvelle version qui prend la main pendant un chargement peut couper un fichier.
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PAGES))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => (l[0] ? l[0].focus() : clients.openWindow('./'))));
});

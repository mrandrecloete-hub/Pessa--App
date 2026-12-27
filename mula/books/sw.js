/* Mula Books: keeps the app on the device so it opens and works without internet.
   Change VERSION and the ?v= numbers with every update so installed apps pick up the new files.
   The books themselves are in the browser's own storage (IndexedDB "mulabooks"), never in this cache. */
var VERSION = 'mbk-2026-12-27a';
var FILES = ['./', 'index.html', 'books.css?v=20261227a', 'engine.js?v=20261227a', 'sample.js?v=20261227a', 'app.js?v=20261227a', 'manifest.json', '../../jspdf.umd.min.js',
  'assets/eagle.jpg', 'assets/icon-32.png', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-512-maskable.png',
  '../fonts/Inter-Regular.ttf', '../fonts/Inter-Bold.ttf', '../fonts/Montserrat-Bold.ttf'];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){
    /* one missing file must not stop the app from installing, so each file is kept on its own */
    return Promise.all(FILES.map(function(f){ return c.add(f).catch(function(){}); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('mbk-') === 0 && k !== VERSION; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
/* newest version from the internet when there is a connection, the kept copy when there is none */
self.addEventListener('fetch', function(e){
  var r = e.request; if(r.method !== 'GET') return;
  var u = new URL(r.url); if(u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(function(res){
    if(res && res.ok){ var copy = res.clone(); caches.open(VERSION).then(function(c){ c.put(r, copy); }); }
    return res;
  }).catch(function(){ return caches.match(r, { ignoreSearch:r.mode === 'navigate' }).then(function(m){ return m || caches.match('index.html'); }); }));
});

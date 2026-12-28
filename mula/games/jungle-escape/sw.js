/* Jungle Escape: keeps the game on the device so it opens and plays without internet.
   Change VERSION with every update so the installed game picks up the new files. */
var VERSION = 'je-2026-12-28b';
var FILES = ['./', 'index.html', 'three.min.js', 'splash.jpg', 'manifest.json', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png'];
self.addEventListener('install', function(e){
  /* each file on its own, so one missing file never stops the game from installing */
  e.waitUntil(caches.open(VERSION).then(function(c){ return Promise.all(FILES.map(function(f){ return c.add(f).catch(function(){}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('je-') === 0 && k !== VERSION; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
/* the newest version from the internet when there is a connection, the kept copy when there is none */
self.addEventListener('fetch', function(e){
  var r = e.request; if(r.method !== 'GET') return;
  var u = new URL(r.url); if(u.origin !== location.origin || u.pathname.indexOf('/mula/games/jungle-escape/') !== 0) return;
  e.respondWith(fetch(r).then(function(res){
    if(res && res.ok){ var copy = res.clone(); caches.open(VERSION).then(function(c){ c.put(r, copy); }); }
    return res;
  }).catch(function(){ return caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(function(m){ return m || caches.match('index.html'); }); }));
});

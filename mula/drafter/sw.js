/* Mula Pride Documents: keeps the app on the device so it opens and makes documents without internet.
   Change VERSION with every update so the installed app picks up the new files. */
var VERSION = 'mpd-2026-12-28a';
var FILES = ['./', 'index.html', 'drafter.css?v=20261227b', 'drafter.js?v=20261228a', 'manifest.json', 'lib/jszip.min.js', '../../jspdf.umd.min.js',
  'assets/eagle.jpg', 'assets/template.docx', 'assets/stamp-date.ttf', 'assets/icon-32.png', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-512-maskable.png',
  '../fonts/Inter-Regular.ttf', '../fonts/Inter-Bold.ttf', '../fonts/Montserrat-Bold.ttf'];
self.addEventListener('install', function(e){
  /* each file on its own, so one missing file never stops the app from installing */
  e.waitUntil(caches.open(VERSION).then(function(c){ return Promise.all(FILES.map(function(f){ return c.add(f).catch(function(){}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('mpd-') === 0 && k !== VERSION; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
/* the newest version from the internet when there is a connection, the kept copy when there is none */
self.addEventListener('fetch', function(e){
  var r = e.request; if(r.method !== 'GET') return;
  var u = new URL(r.url); if(u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(function(res){
    if(res && res.ok){ var copy = res.clone(); caches.open(VERSION).then(function(c){ c.put(r, copy); }); }
    return res;
  }).catch(function(){ return caches.match(r, { ignoreSearch:r.mode === 'navigate' }).then(function(m){ return m || caches.match('index.html'); }); }));
});

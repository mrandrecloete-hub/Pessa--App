// RoyalStay service worker — best-effort offline shell caching.
// Registration is attempted defensively from index.html; on hosts that
// don't allow SW registration for this page (e.g. an embedded preview
// frame), the app simply runs without offline caching.
//
// Bump CACHE whenever the shell changes so old installs pick up new
// deploys immediately instead of serving one version stale.
var CACHE = 'royalstay-shell-v86';
var APPJS = './app.js?v=2026.11.85';
var SHELL = ['./index.html', APPJS, './hero-lodge.webp', './max-ai.webp', './max-ai-s.webp', './blaze-body.webp', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './icon-512-maskable.png', './jspdf.umd.min.js', './lang_af.js', './lang_de.js',
  './fonts/Inter-Regular.ttf', './fonts/Inter-Bold.ttf', './fonts/Inter-Italic.ttf', './fonts/PlayfairDisplay-Bold.ttf',
  './fonts/Montserrat-Bold.ttf', './fonts/Lora-Regular.ttf', './fonts/Lora-Bold.ttf', './fonts/Lora-Italic.ttf', './fonts/PermanentMarker.woff2'];
// The page itself is updated often during testing — always prefer a fresh
// copy over whatever's cached, and only fall back to cache when offline.
// Third party files the app needs for PDFs and fonts. They are fetched once
// (no-cors, so the copies are opaque) and kept, so PDFs and fonts still work
// with no internet after the first online visit.
var EXTERNAL = [
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap'
];
var NETWORK_FIRST = ['index.html', 'manifest.json'];

// The page and its small files must be saved before this version takes over. The big files (fonts, PDF library)
// download quietly afterwards, so a weak mobile connection is never asked for 5 MB at once.
var CORE = ['./index.html', APPJS, './manifest.json', './icon-192.png', './apple-touch-icon.png'];
// the program file: a copy of exactly this version that is already on the device is used, otherwise it is downloaded, and it must really be this version
function keepApp(cache){
  var mark = "APP_VERSION = '" + APPJS.split('v=')[1] + "'";
  var put = function(res){ return res.clone().text().then(function(t){ if(t.indexOf(mark) === -1) throw new Error('other version'); return cache.put(APPJS, res); }); };
  return caches.match(APPJS).then(function(old){ if(!old) throw new Error('none'); return put(old); }).catch(function(){
    return fetch(new Request(APPJS, { cache:'no-cache' })).then(function(res){ if(!res || !res.ok) throw new Error('x'); return put(res); });
  });
}
function keep(cache, u, fresh){
  // a file that cannot be downloaded right now keeps the copy already saved by the previous version
  return fetch(new Request(u, fresh ? { cache:'reload' } : {})).then(function(res){
    if(!res || !res.ok) throw new Error('x');
    return cache.put(u, res);
  }).catch(function(){
    return caches.match(u).then(function(old){ if(old) return cache.put(u, old); });
  });
}

self.addEventListener('install', function(evt){
  self.skipWaiting();
  evt.waitUntil(
    caches.open(CACHE).then(function(cache){
      var rest = SHELL.filter(function(u){ return CORE.indexOf(u) === -1; });
      var later = function(){
        EXTERNAL.forEach(function(u){
          fetch(new Request(u, {mode:'no-cors'})).then(function(res){ return cache.put(u, res); }).catch(function(){});
        });
        return rest.reduce(function(chain, u){ return chain.then(function(){ return keep(cache, u, false); }); }, Promise.resolve());
      };
      return Promise.all(CORE.map(function(u){ return u === APPJS ? keepApp(cache) : keep(cache, u, true); })).then(function(){
        // the page and the code it names must both be saved, else this version does not take over and the working one stays
        return Promise.all([cache.match('./index.html').then(function(r){ return r ? r.text() : ''; }), cache.match(APPJS)]);
      }).then(function(x){
        if(!x[1] || x[0].indexOf(APPJS.slice(2)) === -1) throw new Error('not complete');
        later();
      });
    })
  );
});

self.addEventListener('activate', function(evt){
  evt.waitUntil(
    caches.open(CACHE).then(function(cache){ return cache.match('./index.html'); }).then(function(ok){
      // never delete the older saved copy unless this version has its own page saved
      if(!ok) return null;
      return caches.keys().then(function(keys){
        return Promise.all(keys.filter(function(k){ return k !== CACHE && k.indexOf('royalstay-shell-') === 0; }).map(function(k){ return caches.delete(k); }));
      });
    }).then(function(){ return self.clients.claim(); })
  );
});

function isNetworkFirst(url){
  return NETWORK_FIRST.some(function(name){ return url.indexOf(name) !== -1; }) || url.endsWith('/');
}

self.addEventListener('fetch', function(evt){
  if(evt.request.method !== 'GET') return;
  // an update asks for the file straight from the internet: never answer that with the saved copy
  if(evt.request.cache === 'no-store' || /[?&]u=\d+$/.test(evt.request.url)) return;
  var url = evt.request.url;
  // The sales website lives in /site/ under the same address. It is never part of the app shell, so the page, its pictures and links
  // go straight to the network. (Without this the saved app page was shown in its place and failed to start.)
  if(/\/site\//.test(url)) return;
  // the guests' booking request page is its own page, never the app
  if(/\/book\.html/.test(url)) return;
  // Video files are streamed by the browser itself (range requests), never kept by the shell cache.
  if(/\.(mp4|webm)(\?|$)/i.test(url)) return;
  // the tiny version note is always read straight from the network (never from the saved copy)
  if(/version\.json(\?|$)/i.test(url)) return;

  if(isNetworkFirst(url)){
    // Instant open: when a saved copy exists it is shown immediately (no waiting on a weak
    // mobile connection) while the newest copy downloads quietly for the next open. The app
    // itself checks version.json and offers the update while it is running. The very first
    // visit has nothing saved, so it waits for the network.
    // this version's own saved page first, an older saved copy only when there is none
    evt.respondWith(caches.open(CACHE).then(function(c){ return c.match(evt.request, { ignoreSearch:true }).then(function(m){ return m || (evt.request.mode === 'navigate' ? c.match('./index.html') : null); }); }).then(function(own){ return own || caches.match(evt.request, { ignoreSearch:true }); }).then(function(c0){
      // opening the app address (ending in a slash) uses the saved page too, so it opens with no network
      return c0 || (evt.request.mode === 'navigate' ? caches.match('./index.html') : null);
    }).then(function(cached){
      var fresh = fetch(evt.request, { cache:'no-cache' }).then(function(res){
        // Save it only when it belongs to this version. A newer page names a program file that is not on the device yet: saved on its own it made
        // the next opening wait for that whole download. The browser fetches the newer version complete and then swaps it in (see install).
        if(res && res.ok){
          var copy = res.clone(), page = /index\.html(\?|$)|\/(\?|$)/.test(url), left = page ? res.clone().text().then(function(t){ return t.indexOf(APPJS.slice(2) + '"') !== -1; }) : Promise.resolve(true);
          left.then(function(mine){ if(mine) return caches.open(CACHE).then(function(cache){ return cache.put(evt.request, copy); }); }).catch(function(){});
        }
        return res;
      });
      if(cached){ fresh.catch(function(){}); return cached; }
      return fresh.catch(function(){ return caches.match(evt.request); });
    }));
    return;
  }

  // Static assets (icons etc.): cache-first, refreshed in the background.
  evt.respondWith(
    caches.match(evt.request).then(function(cached){
      if(cached && /\/app\.js\?v=/.test(url)) return cached;   // the name carries the version, so the saved copy is always the right one
      var network = fetch(evt.request).then(function(res){
        if(res && (res.ok || res.type === 'opaque')){
          var copy = res.clone();
          caches.open(CACHE).then(function(cache){ cache.put(evt.request, copy); });
        }
        return res;
      }).catch(function(){ return cached || (/\/app\.js(\?|$)/.test(url) ? caches.match(evt.request, { ignoreSearch:true }) : cached); });
      return cached || network;
    })
  );
});

// Tapping a RoyalStay alert (low stock, till closed) brings the app to the front,
// or opens it if it has been closed since.
self.addEventListener('notificationclick', function(evt){
  evt.notification.close();
  evt.waitUntil(
    self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(list){
      for(var i=0;i<list.length;i++){
        if(list[i].focus) return list[i].focus();
      }
      if(self.clients.openWindow) return self.clients.openWindow('./index.html');
    })
  );
});

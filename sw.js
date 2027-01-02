// Pesa service worker — best-effort offline shell caching.
// Registration is attempted defensively from index.html; on hosts that
// don't allow SW registration for this page (e.g. an embedded preview
// frame), the app simply runs without offline caching.
//
// Bump CACHE whenever the shell changes so old installs pick up new
// deploys immediately instead of serving one version stale.
var CACHE = 'pesa-shell-v688';
var APPJS = './app.js?v=2026.10.654';
var ASSETS = '25e3bc4c24b9'; // set by node tools/assets_v.js
var SHELL = ['./assets/ui-mountains.webp', './assets/ui-pay-hero.webp', './assets/ui-agent-art.webp', './assets/ui-agent-robot.webp', './assets/ui-agent-icon.webp', './assets/ui-bz-face.webp', './assets/ui-sd-ac-sky.webp', './assets/ui-pesa-hero.webp', './assets/ui-feedback.webp', './assets/ui-accountant.webp', './assets/ui-messages.webp', './assets/ui-dashboard.webp', './assets/ui-sell.webp', './assets/ui-stock.webp', './assets/ui-credit.webp', './assets/ui-invoices.webp', './assets/ui-reports.webp', './assets/ui-expenses.webp', './assets/ui-till.webp', './assets/ui-pos.webp', './assets/ui-insights.webp', './assets/ui-bizhub.webp', './assets/ui-setup.webp', './assets/ui-smart.webp', './assets/ui-team.webp', './assets/ui-reconcile.webp', './assets/ui-stocktake.webp', './assets/ui-suppliers.webp', './assets/ui-purchase.webp', './assets/ui-wastage.webp', './assets/ui-branches.webp', './assets/ui-vat.webp', './assets/ui-audit.webp', './assets/ui-install.webp', './assets/ui-compat.webp', './assets/ui-helpsearch.webp', './assets/ui-display.webp', './assets/ui-training.webp', './assets/ui-legal.webp', './assets/ui-about.webp', './assets/ui-pay.webp', './assets/ui-finance.webp', './assets/ui-hr.webp', './assets/ui-soon-1.png', './assets/ui-soon-2.png', './assets/ui-soon-3.png', './assets/ui-soon-4.png', './index.html', APPJS, './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './icon-512-maskable.png', './jspdf.umd.min.js', './lang_af.js', './lang_de.js', './assets/hero.webp', './assets/hero-patch.webp', './assets/hero-plant.webp', './assets/dg2-bulb.webp', './assets/dg2-cart.webp', './assets/dg2-check.webp', './assets/dg2-cube.webp', './assets/dg2-cubes.webp', './assets/dg2-gear.webp', './assets/dg2-pay.webp', './assets/dg2-people.webp', './assets/dg2-rbox.webp', './assets/dg2-rclock.webp', './assets/dg2-rtri.webp', './assets/dg2-ruser.webp', './assets/dg2-shield.webp', './assets/dg2-stock.webp', './assets/dg2-warn.webp', './assets/dg2-warnsh.webp', './assets/st-brain.webp', './assets/st-alerts.webp', './assets/st-reorder.webp', './assets/st-insights.webp', './assets/st-risk.webp', './assets/st-agent.webp', './assets/st-customers.webp', './assets/st-eod.webp', './assets/st-backups.webp', './assets/st-bolt.webp', './assets/st-bulb.webp', './assets/st-logo.webp', './assets/rx-bars.webp', './assets/rx-batch.webp', './assets/rx-card.webp', './assets/rx-cart.webp', './assets/rx-cash.webp', './assets/rx-coins.webp', './assets/rx-credit.webp', './assets/rx-eod.webp', './assets/rx-p.webp', './assets/rx-scales.webp', './assets/rx-tick.webp', './assets/rx-till.webp', './assets/rx-wallet.webp', './assets/sk-art.webp', './assets/sk-box.webp', './assets/sk-cal.webp', './assets/sk-cnt.webp', './assets/sk-coins.webp', './assets/sk-info.webp', './assets/sk-play.webp', './assets/sk-stock.webp', './assets/sk-warn.webp', './assets/sp-bank.webp', './assets/sp-bank2.webp', './assets/sp-cal.webp', './assets/sp-card.webp', './assets/sp-card2.webp', './assets/sp-contact.webp', './assets/sp-hand.webp', './assets/sp-mail.webp', './assets/sp-pct.webp', './assets/sp-phone.webp', './assets/sp-save.webp', './assets/sp-team.webp', './assets/sp-user.webp', './assets/sp-x.webp', './assets/rf-book.webp', './assets/rf-box.webp', './assets/rf-brief.webp', './assets/rf-cap.webp', './assets/rf-chat.webp', './assets/bf-finger.webp', './assets/bf-face.webp', './assets/bf-btn.webp', './assets/bf-shield.webp', './assets/bf-info.webp', './assets/bf-big.webp', './assets/rf-check.webp', './assets/rf-cloud.webp', './assets/rf-dl.webp', './assets/rf-group.webp', './assets/rf-logo.webp', './assets/rf-one.webp', './assets/rf-pdf.webp', './assets/rf-phone.webp', './assets/rf-play.webp', './assets/rf-prod.webp', './assets/rf-shield.webp', './assets/rf-sky.webp', './assets/rf-tag.webp', './assets/rf-target.webp', './assets/rf-uplus.webp', './assets/ae-art.webp', './assets/ae-cal.webp', './assets/ae-cart.webp', './assets/ae-cash.webp', './assets/ae-coins.webp', './assets/ae-doc2.webp', './assets/ae-note.webp', './assets/ae-tag.webp', './assets/ae-wallet.webp', './assets/ae-wallet2.webp', './assets/ex-wallet.webp', './assets/ex-cal.webp', './assets/ex-art.webp', './assets/ex-doc.webp', './assets/ex-plus.webp', './assets/xf-pdf.webp', './assets/xf-docx.webp', './assets/xf-xlsx.webp', './assets/xf-csv.webp', './assets/xf-html.webp', './assets/xf-rtf.webp', './assets/xf-txt.webp', './assets/xf-png.webp', './assets/xf-jpg.webp', './assets/xf-folder.webp', './assets/xp-doc.webp', './assets/xp-pdf.webp', './assets/xp-info.webp', './assets/xp-x.webp', './assets/xp-mail.webp', './assets/xp-dl.webp', './assets/xp-close.webp', './assets/xp-art.webp', './assets/lr-tile.webp', './assets/lr-pdf.webp', './assets/lr-cal.webp', './assets/lr-calw.webp', './assets/lr-bars.webp', './assets/lr-cart.webp', './assets/lr-coins.webp', './assets/lr-bank.webp', './assets/lr-ppl.webp', './assets/lr-warn.webp', './assets/lr-dl.webp', './assets/rp-chart.webp', './assets/rp-doc.webp', './assets/rp-cal.webp', './assets/rp-hist.webp', './assets/rp-warn.webp', './assets/rp-bulb.webp', './assets/rp-arrow.webp', './assets/pos-lock-closed.webp', './assets/pos-lock-open.webp', './assets/pos-lockterm.webp', './assets/rc-badge.webp', './assets/rc-art.webp', './assets/rc-sup.webp', './assets/rc-stock.webp', './assets/rc-cash.webp', './assets/pos-printer.webp', './assets/pos-terminal.webp', './assets/pos-soap.webp', './assets/pos-biltong.webp', './assets/pos-boerewors.webp', './assets/pos-bread.webp', './assets/pos-butter.webp', './assets/pos-chocolate.webp', './assets/pos-cola.webp', './assets/pos-oil.webp', './assets/pos-oil2.webp', './assets/pos-dish.webp', './assets/pos-eggs.webp', './assets/pos-maize.webp', './assets/acct-header-art.webp', './assets/acct-tile-tb.webp', './assets/acct-tile-bs.webp', './assets/acct-tile-pl.webp', './assets/pesa-mark.webp', './assets/acct-tile-fs.webp', './assets/acct-tile-gl.webp', './assets/acct-tile-jr.webp', './assets/hr-clock.webp', './assets/hr-header-art.webp', './assets/hr-ico-card.webp', './assets/hr-ico-gift.webp', './assets/hr-ico-people.webp', './assets/hr-ico-spark.webp', './assets/hr-kpi-emp-l.webp', './assets/hr-kpi-emp-r.webp', './assets/hr-kpi-lv-l.webp', './assets/hr-kpi-lv-r.webp', './assets/hr-kpi-pa-l.webp', './assets/hr-kpi-pa-r.webp', './assets/hr-kpi-sh-l.webp', './assets/hr-kpi-sh-r.webp', './assets/hr-tool-add.webp', './assets/hr-tool-att.webp', './assets/hr-tool-dir.webp', './assets/hr-tool-lv.webp', './assets/hr-tool-pay.webp', './assets/hr-tool-perf.webp', './assets/hr-tool-rep.webp', './assets/hr-tool-set.webp', './assets/acct-header-city.webp', './assets/vat-head.webp', './assets/vat-ico.webp', './assets/cs-title.webp', './assets/cs-cust.webp', './assets/cs-box.webp', './assets/cs-tag.webp', './assets/cs-phone.webp', './assets/cs-mail.webp', './assets/cs-pin.webp', './assets/cs-id.webp', './assets/cs-calc.webp', './assets/cs-hand.webp', './assets/cs-f-user.webp', './assets/cs-f-phone.webp', './assets/cs-f-mail.webp', './assets/cs-f-home.webp', './assets/cs-f-id.webp',
  './fonts/PlusJakartaSans-Regular.ttf', './fonts/PlusJakartaSans-Bold.ttf', './fonts/PlusJakartaSans-Italic.ttf', './fonts/Inter-Regular.ttf', './fonts/Inter-Bold.ttf', './fonts/Inter-Italic.ttf', './fonts/PlayfairDisplay-Bold.ttf',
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
    return cache.put(u, res).then(function(){ return true; });
  }).catch(function(){
    return caches.match(u).then(function(old){ if(old) return cache.put(u, old); });
  });
}

// pictures, fonts and libraries: when a saved version on this phone has exactly the same ones, they are copied across, not downloaded again
var MARK = './__assets-' + ASSETS;
var STATIC = SHELL.filter(function(u){ return CORE.indexOf(u) === -1 && !/lang_\w+\.js$/.test(u); });
function reuse(cache){
  return caches.keys().then(function(names){
    return names.filter(function(n){ return n !== CACHE && n.indexOf('pesa-shell-') === 0; }).reduce(function(found, n){
      return found.then(function(c){ return c || caches.open(n).then(function(o){ return o.match(MARK).then(function(m){ return m ? o : null; }); }); });
    }, Promise.resolve(null));
  }).then(function(old){
    if(!old) return;
    return Promise.all(STATIC.map(function(u){ return old.match(u).then(function(r){ return r && cache.put(u, r); }); }));
  }).catch(function(){});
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
        var all = true;
        return rest.reduce(function(chain, u){
          return chain.then(function(){ return STATIC.indexOf(u) === -1 ? null : cache.match(u); }).then(function(have){
            if(have) return;
            return keep(cache, u, false).then(function(fresh){ if(!fresh && STATIC.indexOf(u) !== -1) all = false; });
          });
        }, Promise.resolve()).then(function(){ if(all) return cache.put(MARK, new Response('ok')); });
      };
      return Promise.all(CORE.map(function(u){ return u === APPJS ? keepApp(cache) : keep(cache, u, true); })).then(function(){
        // the page and the code it names must both be saved, else this version does not take over and the working one stays
        return Promise.all([cache.match('./index.html').then(function(r){ return r ? r.text() : ''; }), cache.match(APPJS)]);
      }).then(function(x){
        if(!x[1] || x[0].indexOf(APPJS.slice(2)) === -1) throw new Error('not complete');
        // copied while this version is still installing, before the older saved copy is cleared
        return reuse(cache).then(function(){
          // the screen pictures must be on the phone before this version takes over
          return Promise.all(SHELL.filter(function(u){ return u.indexOf('./assets/ui-') === 0; }).map(function(u){ return cache.match(u).then(function(have){ return have || keep(cache, u, false); }); }));
        }).then(function(){ later(); });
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
        return Promise.all(keys.filter(function(k){ return k !== CACHE && k.indexOf('pesa-shell-') === 0; }).map(function(k){ return caches.delete(k); }));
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
  // Pesa Hospitality Namibia lives in /hospitality/ under the same address with its own service worker and its own page. Never answer it with this app's saved page.
  if(/\/hospitality\//.test(url)) return;
  // The Mula Pride Technologies CC company website lives in /mula/ with plain pages of its own.
  if(/\/mula\//.test(url)) return;
  // The RoyalStay website lives in /lodge/ with plain pages of its own.
  if(/\/lodge\//.test(url)) return;
  // RoyalStay Hospitality lives in /royalstay/ with its own service worker. Never answer it with this app's saved page.
  if(/\/royalstay\//.test(url)) return;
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

// A phone alert sent by the shop's own Pesa Shop service while Pesa is closed (new online order, big refund, short till).
self.addEventListener('push', function(evt){
  var d = {}; try{ d = evt.data ? evt.data.json() : {}; }catch(e){}
  evt.waitUntil(self.registration.showNotification(String(d.title || 'Pesa').slice(0, 80), { body:String(d.text || 'Open Pesa to see what is new.').slice(0, 200), icon:'./icon-192.png', badge:'./icon-192.png', tag:'pesa-push-' + (d.tag || d.title || ''), renotify:true, data:{ open:d.open === 'chat' ? 'chat' : '' } }));
});

// Tapping a Pesa alert (low stock, till closed) brings the app to the front,
// or opens it if it has been closed since.
self.addEventListener('notificationclick', function(evt){
  evt.notification.close();
  var go = evt.notification.data && evt.notification.data.open;
  evt.waitUntil(
    self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(list){
      for(var i=0;i<list.length;i++){
        if(list[i].focus){ if(go) try{ list[i].postMessage({ pesaOpen:go }); }catch(e){} return list[i].focus(); }
      }
      if(self.clients.openWindow) return self.clients.openWindow('./index.html');
    })
  );
});

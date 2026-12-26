/* PRODPICS: real product pictures for the stock list (owner, 2026-12-20: "I want pesa and blaze to explore images of all products
   that exist in a shop. So when clients load the stock blaze and pesa should automatically apply each picture to its stock.
   Real realistic images").

   Where the pictures come from: Open Food Facts and its sister databases (Open Products Facts, Open Beauty Facts). They are free,
   built by volunteers, and their product photos are shared under Creative Commons Attribution ShareAlike (CC BY-SA). Pictures are not
   copied from shop or supplier websites, because those are usually not free to use. Wikimedia Commons is offered only as a suggestion
   in the picture picker (never put on by itself), with its own licence shown.

   When a picture goes on by itself: the barcode matches exactly, or the product name matches the name and brand in the database closely
   (two or more words the same, and no clash in size such as 500 ml against 2 L). Anything less sure is left for the owner, with a clear
   "No picture" placeholder. Every picture keeps its source, licence and source page (picSrc, picLic, picPage, picMatch, picAt).
   The owner can see, change or remove any picture on the product (Edit product), or pick one of their own. A removed picture is not
   put back by itself (picOff).

   The picture is saved small (at most 240 pixels) on the product, with a plain white background made see through, so it looks like the
   other tile pictures and also shows with no internet. Reads are kept under the databases' limits: about 1 product read every 0.7 s,
   1 name search every 6.5 s. It runs only for the owner or a manager, only online, and can be switched off. */

var PP = { busy:false, stop:false, run:null, lastRead:0, lastSearch:0, timer:0, seenCount:-1, cache:{} };
var PP_DBS = [
  { name:'Open Food Facts', base:'https://world.openfoodfacts.org', page:'https://world.openfoodfacts.org/product/' },
  { name:'Open Products Facts', base:'https://world.openproductsfacts.org', page:'https://world.openproductsfacts.org/product/' },
  { name:'Open Beauty Facts', base:'https://world.openbeautyfacts.org', page:'https://world.openbeautyfacts.org/product/' }
];
var PP_LIC = 'CC BY-SA';
var PP_READ_MS = 700, PP_SEARCH_MS = 6500, PP_RETRY_DAYS = 30, PP_MAX = 240;
var PP_STOP = { the:1, and:1, with:1, of:1, for:1, pack:1, x:1, pk:1, each:1, ea:1, new:1, 'in':1, a:1, an:1, per:1, assorted:1, flavour:1, flavor:1, original:1, plus:1 };

/* ---------- words, sizes and how close a name is (also checked in Node: tests/pics_unit_t.js) ---------- */
function ppSize(s){
  var m = String(s || '').toLowerCase().replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(ml|millilitre|milliliter|cl|l|lt|ltr|litre|liter|g|gr|gram|grams|kg|kgs|kilo)\b/);
  if(!m) return null;
  var n = parseFloat(m[1]), u = m[2];
  if(/^(ml|millilitre|milliliter)$/.test(u)) return { v:n, k:'ml' };
  if(u === 'cl') return { v:n * 10, k:'ml' };
  if(/^(l|lt|ltr|litre|liter)$/.test(u)) return { v:n * 1000, k:'ml' };
  if(/^(g|gr|gram|grams)$/.test(u)) return { v:n, k:'g' };
  return { v:n * 1000, k:'g' };
}
function ppTokens(s){
  var t = String(s || '').toLowerCase().normalize ? String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : String(s || '').toLowerCase();
  t = t.replace(/(\d+(?:[.,]\d+)?)\s*(ml|millilitre|milliliter|cl|l|lt|ltr|litre|liter|g|gr|gram|grams|kg|kgs|kilo)\b/g, ' ').replace(/\b\d+\s*x\b|\bx\s*\d+\b/g, ' ');
  var out = [], seen = {};
  t.split(/[^a-z0-9]+/).forEach(function(w){
    if(!w || PP_STOP[w] || seen[w]) return;
    if(/^\d+$/.test(w)) return;   // a number on its own says little (pack counts, codes)
    if(w.length < 2) return;
    if(w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1);   // rolls and roll, eggs and egg
    if(seen[w]) return;
    seen[w] = 1; out.push(w);
  });
  return out;
}
function ppSizeClash(a, b){ if(!a || !b || a.k !== b.k) return false; var r = a.v > b.v ? a.v / b.v : b.v / a.v; return r > 1.15; }
function ppSizeSame(a, b){ return !!(a && b && a.k === b.k && !ppSizeClash(a, b)); }
/* hit: { name, brands, quantity, countries } */
function ppScore(name, hit){
  var nt = ppTokens(name), ht = ppTokens((hit.brands || '') + ' ' + (hit.name || ''));
  if(!nt.length || !ht.length) return { score:0, hits:0, sure:false };
  var hs = {}; ht.forEach(function(w){ hs[w] = 1; });
  var hits = nt.filter(function(w){ return hs[w]; }).length;
  var score = 0.7 * hits / nt.length + 0.3 * hits / Math.min(ht.length, 8);
  var a = ppSize(name), b = ppSize(hit.quantity || hit.name || '');
  var clash = ppSizeClash(a, b);
  if(ppSizeSame(a, b)) score += 0.08;
  if(clash) score -= 0.3;
  if(/namibia|south-africa|botswana/.test(String(hit.countries || ''))) score += 0.04;
  score = Math.max(0, Math.min(1, score));
  return { score:score, hits:hits, clash:clash, sure:nt.length >= 2 && hits >= 2 && score >= 0.72 && !clash };
}
/* a real shop barcode: 8, 12, 13 or 14 digits and not one of the shop's own in store codes (those start with 2) */
function ppBarcodeOk(b){ b = String(b || '').replace(/\s+/g, ''); if(!/^\d+$/.test(b)) return ''; if([8, 12, 13, 14].indexOf(b.length) < 0) return ''; if(b.length === 13 && b.charAt(0) === '2') return ''; if(/^0+$/.test(b)) return ''; return b; }

/* ---------- talking to the databases ---------- */
function ppWait(key, ms){
  var now = Date.now(), next = Math.max(now, (PP[key] || 0) + ms);
  PP[key] = next;
  return new Promise(function(res){ setTimeout(res, next - now); });
}
function ppGet(url, key, ms){
  return ppWait(key, ms).then(function(){
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(function(){ try{ ctl && ctl.abort(); }catch(e){} }, 15000);
    return fetch(url, { signal:ctl ? ctl.signal : undefined, credentials:'omit' }).then(function(r){ clearTimeout(tm); if(!r.ok) throw new Error('http ' + r.status); return r.json(); }, function(e){ clearTimeout(tm); throw e; });
  });
}
var PP_FIELDS = 'code,product_name,product_name_en,brands,quantity,countries_tags,image_front_url,image_front_small_url,image_url';
function ppHitFrom(db, p){
  var img = p.image_front_url || p.image_url || p.image_front_small_url || '';
  return { db:db, code:String(p.code || ''), name:p.product_name_en || p.product_name || '', brands:Array.isArray(p.brands) ? p.brands.join(', ') : (p.brands || ''), quantity:p.quantity || '',
    countries:Array.isArray(p.countries_tags) ? p.countries_tags.join(' ') : (p.countries_tags || ''), img:img, small:p.image_front_small_url || img, page:db.page + String(p.code || '') };
}
function ppByBarcode(code, dbs){
  dbs = dbs || PP_DBS;
  var i = 0;
  function next(){
    if(i >= dbs.length) return Promise.resolve(null);
    var db = dbs[i++], k = db.name + ':' + code;
    if(PP.cache[k] !== undefined) return PP.cache[k] ? Promise.resolve(PP.cache[k]) : next();
    return ppGet(db.base + '/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + PP_FIELDS, 'lastRead', PP_READ_MS).then(function(j){
      var h = j && j.status === 1 && j.product ? ppHitFrom(db, Object.assign({ code:code }, j.product)) : null;
      PP.cache[k] = h && h.img ? h : null;
      return PP.cache[k] || next();
    }, function(){ return next(); });
  }
  return next();
}
/* name search: Open Food Facts search (search.openfoodfacts.org), then the older search address if that one does not answer */
function ppSearch(q){
  var k = 'q:' + q.toLowerCase();
  if(PP.cache[k]) return Promise.resolve(PP.cache[k]);
  var db = PP_DBS[0];
  return ppGet('https://search.openfoodfacts.org/search?q=' + encodeURIComponent(q) + '&page_size=12&langs=en&fields=' + PP_FIELDS, 'lastSearch', PP_SEARCH_MS).then(function(j){
    var a = (j && (j.hits || j.products)) || []; if(!a.length) throw new Error('none');
    return a.map(function(p){ return ppHitFrom(db, p); });
  }).catch(function(){
    return ppGet(db.base + '/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=12&fields=' + PP_FIELDS, 'lastSearch', PP_SEARCH_MS).then(function(j){
      return ((j && j.products) || []).map(function(p){ return ppHitFrom(db, p); });
    });
  }).then(function(a){ PP.cache[k] = a; return a; }, function(){ return []; });
}
/* the best sure match for a product name, with its picture (a search hit with no picture is read once by its code) */
function ppByName(name){
  var q = ppTokens(name).slice(0, 6).join(' '); if(!q) return Promise.resolve(null);
  return ppSearch(q).then(function(hits){
    var best = null;
    hits.forEach(function(h){ var s = ppScore(name, h); if(s.sure && (!best || s.score > best.s.score)) best = { h:h, s:s }; });
    if(!best) return null;
    if(best.h.img) return best.h;
    return ppByBarcode(best.h.code, [best.h.db]);
  });
}
/* Wikimedia Commons: suggestions for the picker only (never put on by itself); only free licences are offered */
function ppCommons(q){
  var url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=320';
  return ppGet(url, 'lastRead', PP_READ_MS).then(function(j){
    var pages = (j && j.query && j.query.pages) || {}, out = [];
    Object.keys(pages).forEach(function(id){
      var ii = (pages[id].imageinfo || [])[0]; if(!ii || !ii.thumburl) return;
      var md = ii.extmetadata || {}, lic = ((md.LicenseShortName || {}).value || '').trim(), by = String((md.Artist || {}).value || '').replace(/<[^>]*>/g, '').trim().slice(0, 80);
      if(!/^(cc0|cc[ -]by|public domain|pd)/i.test(lic)) return;
      out.push({ db:{ name:'Wikimedia Commons' }, name:String(pages[id].title || '').replace(/^File:/, '').replace(/\.[a-z]+$/i, ''), img:ii.thumburl, small:ii.thumburl, page:ii.descriptionurl, lic:lic, by:by });
    });
    return out;
  }, function(){ return []; });
}

/* ---------- making the small picture ---------- */
function ppLoadImg(url){
  return fetch(url, { credentials:'omit' }).then(function(r){ if(!r.ok) throw new Error('http'); return r.blob(); }).then(function(b){
    return new Promise(function(res, rej){ var u = URL.createObjectURL(b), im = new Image(); im.onload = function(){ res({ im:im, u:u }); }; im.onerror = function(){ URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u; });
  });
}
/* makes a plain white or near white background see through, starting from the edges, and trims the empty space round the product */
function ppCutout(cv){
  var w = cv.width, h = cv.height, cx = cv.getContext('2d'), d = cx.getImageData(0, 0, w, h), a = d.data;
  function wh(i){ return a[i] > 228 && a[i + 1] > 228 && a[i + 2] > 228; }
  var tot = 0, wt = 0, x, y;
  for(x = 0; x < w; x++){ tot += 2; if(wh(x * 4)) wt++; if(wh(((h - 1) * w + x) * 4)) wt++; }
  for(y = 0; y < h; y++){ tot += 2; if(wh(y * w * 4)) wt++; if(wh((y * w + w - 1) * 4)) wt++; }
  if(wt / tot < 0.72) return false;
  var seen = new Uint8Array(w * h), q = new Int32Array(w * h), qh = 0, qt = 0;
  function push(p){ if(!seen[p] && wh(p * 4)){ seen[p] = 1; q[qt++] = p; } }
  for(x = 0; x < w; x++){ push(x); push((h - 1) * w + x); }
  for(y = 0; y < h; y++){ push(y * w); push(y * w + w - 1); }
  while(qh < qt){ var p = q[qh++], px = p % w, py = (p - px) / w; a[p * 4 + 3] = 0; if(px > 0) push(p - 1); if(px < w - 1) push(p + 1); if(py > 0) push(p - w); if(py < h - 1) push(p + w); }
  for(var i = 0; i < w * h; i++){
    if(seen[i]) continue; var ix = i % w, iy = (i - ix) / w, edge = (ix > 0 && seen[i - 1]) || (ix < w - 1 && seen[i + 1]) || (iy > 0 && seen[i - w]) || (iy < h - 1 && seen[i + w]);
    if(edge && a[i * 4] > 205 && a[i * 4 + 1] > 205 && a[i * 4 + 2] > 205) a[i * 4 + 3] = 110;
  }
  cx.putImageData(d, 0, 0);
  var x0 = w, y0 = h, x1 = -1, y1 = -1;
  for(y = 0; y < h; y++) for(x = 0; x < w; x++){ if(a[(y * w + x) * 4 + 3] > 20){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; } }
  return x1 < 0 ? false : { x:x0, y:y0, w:x1 - x0 + 1, h:y1 - y0 + 1 };
}
function ppMakePic(url, own){
  return (own ? Promise.resolve({ im:own, u:'' }) : ppLoadImg(url)).then(function(o){
    var im = o.im, s = Math.min(1, (PP_MAX * 2) / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height));
    var w = Math.max(1, Math.round((im.naturalWidth || im.width) * s)), h = Math.max(1, Math.round((im.naturalHeight || im.height) * s));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h);
    if(o.u) URL.revokeObjectURL(o.u);
    var box = own ? false : ppCutout(cv), src = cv;
    if(box){ var pad = 4, c2 = document.createElement('canvas'); c2.width = box.w + pad * 2; c2.height = box.h + pad * 2; c2.getContext('2d').drawImage(cv, box.x, box.y, box.w, box.h, pad, pad, box.w, box.h); src = c2; }
    var f = Math.min(1, PP_MAX / Math.max(src.width, src.height)), out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(src.width * f)); out.height = Math.max(1, Math.round(src.height * f));
    out.getContext('2d').drawImage(src, 0, 0, out.width, out.height);
    var u = out.toDataURL('image/webp', 0.82);
    if(u.indexOf('data:image/webp') !== 0) u = box ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.8);
    return u;
  });
}

/* ---------- saving ---------- */
function ppSave(p, hit, how){
  return ppMakePic(hit.img).catch(function(){ return /^https:\/\/(images\.open(food|products|beauty)facts\.org|(upload|thumb)\.wikimedia\.org)\//.test(hit.img) ? hit.img : ''; }).then(function(pic){
    if(!pic) return false;
    var data = { pic:pic, picSrc:hit.db.name, picLic:hit.lic || PP_LIC, picPage:hit.page || '', picBy:hit.by || '', picMatch:how, picAt:new Date().toISOString(), picOff:false, picTried:null };
    try{ refs.products.doc(p.id).update(data); }catch(e){ return false; }
    Object.assign(p, data);
    return true;
  });
}
function ppFindOne(p){
  var code = ppBarcodeOk(p.barcode);
  return (code ? ppByBarcode(code) : Promise.resolve(null)).then(function(h){
    if(h) return { h:h, how:'barcode' };
    return ppByName(p.name).then(function(h2){ return h2 ? { h:h2, how:'name' } : null; });
  }).then(function(r){
    if(r) return ppSave(p, r.h, r.how);
    try{ refs.products.doc(p.id).update({ picTried:new Date().toISOString() }); p.picTried = new Date().toISOString(); }catch(e){}
    return false;
  }, function(){ return false; });
}
function ppTodo(all){
  var cut = Date.now() - PP_RETRY_DAYS * 86400000;
  return (State.products || []).filter(function(p){ return !p.demo && !p.pic && !p.picOff && String(p.name || '').trim() && (all || !p.picTried || new Date(p.picTried).getTime() < cut); })
    .sort(function(a, b){ return (ppBarcodeOk(b.barcode) ? 1 : 0) - (ppBarcodeOk(a.barcode) ? 1 : 0); });
}
function ppCan(){ try{ return !!(State.session && isManagerOrOwner()); }catch(e){ return false; } }
function ppAutoOn(){ try{ return localStorage.getItem('pesa_pics_auto') !== 'off'; }catch(e){ return true; } }
function ppOnline(){ return typeof navigator === 'undefined' || navigator.onLine !== false; }
function ppStart(all, manual){
  if(PP.busy || !ppCan() || !ppOnline()) return false;
  var list = ppTodo(all); if(!list.length){ if(manual) ppPaint(); return false; }
  PP.busy = true; PP.stop = false; PP.run = { total:list.length, done:0, found:0, now:'', manual:!!manual, at:Date.now() };
  var i = 0;
  function step(){
    if(PP.stop || i >= list.length || !ppCan()){ ppEnd(); return; }
    var p = list[i++]; PP.run.now = p.name; ppPaint();
    ppFindOne(p).then(function(ok){ PP.run.done++; if(ok) PP.run.found++; ppPaint(); step(); });
  }
  ppPaint(); step();
  return true;
}
function ppEnd(){
  var r = PP.run; PP.busy = false; PP.run = null;
  if(r && (r.manual || r.found)) try{ toast(tr('Pesa found pictures for') + ' ' + r.found + ' ' + tr('of') + ' ' + r.done + ' ' + tr(r.done === 1 ? 'product' : 'products') + '.'); }catch(e){}
  if(r) try{ localStorage.setItem('pesa_pics_last', JSON.stringify({ at:new Date().toISOString(), done:r.done, found:r.found })); }catch(e){}
  ppPaint();
  try{ renderSoon(); }catch(e){}
}
function ppTick(){
  try{
    if(!ppAutoOn() || PP.busy || !ppCan() || !ppOnline()) return;
    var n = (State.products || []).length;
    if(n !== PP.seenCount || !PP.firstDone){ PP.seenCount = n; PP.firstDone = true; ppStart(false, false); }
  }catch(e){}
}

/* ---------- what the owner sees ---------- */
function ppNone(){ return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect x="8" y="14" width="80" height="62" rx="12" fill="rgba(255,255,255,0.10)" stroke="rgba(220,255,236,0.55)" stroke-width="3" stroke-dasharray="7 6"/><circle cx="34" cy="36" r="7" fill="rgba(220,255,236,0.6)"/><path d="M18 66l20-20 14 14 10-9 18 15z" fill="rgba(220,255,236,0.45)"/><text x="48" y="91" font-family="Arial,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="rgba(220,255,236,0.85)">' + esc(tr('No picture')) + '</text></svg>'); }
function ppImgHtml(p, cls){
  if(p && p.pic && !p.picOff) return '<img class="' + cls + ' pp-real" src="' + esc(p.pic) + '" alt="" loading="lazy" draggable="false">';
  return '';
}
if(typeof posPic === 'function'){
  var ppOldPosPic = posPic;
  posPic = function(name, p){
    var real = ppImgHtml(p, 'pc-pic'); if(real) return real;
    var built = p && p.picOff ? '' : ppOldPosPic(name); if(built) return built;
    return p ? '<img class="pc-pic pp-none" src="' + ppNone() + '" alt="' + esc(tr('No picture')) + '" draggable="false">' : '';
  };
}
function ppCredit(p){
  if(!p || !p.pic) return '';
  if(p.picMatch === 'own') return tr('Your own photo');
  var how = p.picMatch === 'barcode' ? tr('matched by barcode') : p.picMatch === 'name' ? tr('matched by name') : tr('chosen by you');
  return esc(tr('From') + ' ' + (p.picSrc || 'Open Food Facts') + (p.picBy ? ', ' + p.picBy : '') + ', ' + (p.picLic || PP_LIC) + ', ' + how) +
    (p.picPage && /^https:\/\//.test(p.picPage) ? ' · <a href="' + esc(p.picPage) + '" target="_blank" rel="noopener noreferrer">' + esc(tr('source')) + '</a>' : '');
}
var PP_CSS = '<style id="ppCss">' +
  '.pp-box{display:flex;gap:12px;align-items:center;margin:0 0 12px;padding:10px;border-radius:16px;border:1px solid rgba(124,240,196,.3);background:rgba(255,255,255,.06);}' +
  '.pp-box .pp-pic{flex:none;width:92px;height:92px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.06);overflow:hidden;}.pp-box .pp-pic img{max-width:88px;max-height:88px;object-fit:contain;}' +
  '.pp-box .pp-txt{flex:1;min-width:0;font-size:12.5px;line-height:1.4;}.pp-box .pp-txt b{display:block;font-size:14px;margin-bottom:2px;}.pp-box .pp-txt a{color:#7CF0C4;}' +
  '.pp-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;}.pp-btns .btn{padding:5px 10px;min-height:0;font-size:12.5px;}' +
  '.pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:0 0 12px;}.pp-grid button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border-radius:12px;border:1px solid rgba(124,240,196,.3);background:rgba(255,255,255,.07);color:inherit;font:inherit;font-size:11px;line-height:1.25;cursor:pointer;}' +
  '.pp-grid button img{width:84px;height:84px;object-fit:contain;background:#fff;border-radius:8px;}.pp-grid button span{max-height:2.6em;overflow:hidden;}' +
  '.pc-pic.pp-none,.stk-pic.pp-none{opacity:.75;filter:none !important;}' +
  '</style>';
function ppCss(){ if(typeof document === 'undefined' || document.getElementById('ppCss')) return; var d = document.createElement('div'); d.innerHTML = PP_CSS; document.head.appendChild(d.firstChild); }

/* the picture row on Edit product: see it, find another, use your own photo, or remove it */
function ppBoxHtml(p){
  var has = p.pic && !p.picOff;
  return '<div class="pp-box" id="ppBox"><div class="pp-pic">' + (has ? '<img src="' + esc(p.pic) + '" alt="">' : '<img src="' + ppNone() + '" alt="">') + '</div>' +
    '<div class="pp-txt"><b>' + esc(tr('Picture')) + '</b>' + (has ? ppCredit(p) : esc(p.picOff ? tr('Removed by you. Pesa will not put one on by itself.') : p.picTried ? tr('Pesa looked and found no sure match yet.') : tr('No picture yet.'))) +
    '<div class="pp-btns"><button class="btn btn-ghost" type="button" id="ppFind">' + esc(tr('Find picture')) + '</button><button class="btn btn-ghost" type="button" id="ppOwn">' + esc(tr('My own photo')) + '</button>' +
    '<button class="btn btn-ghost" type="button" id="ppGoogle">' + esc(tr('Search Google Images')) + '</button>' +
    (has ? '<button class="btn btn-ghost" type="button" id="ppDel">' + esc(tr('Remove')) + '</button>' : '') + '</div></div></div><div id="ppPick"></div>';
}
function ppWireBox(ov, p){
  var box = ov.querySelector('#ppBox'); if(!box) return;
  function redraw(){ var n = ov.querySelector('#ppBox'), pk = ov.querySelector('#ppPick'); if(pk) pk.remove(); if(n){ n.outerHTML = ppBoxHtml(p); ppWireBox(ov, p); } }
  box.querySelector('#ppDel') && box.querySelector('#ppDel').addEventListener('click', function(){
    var d = { pic:'', picSrc:'', picLic:'', picPage:'', picBy:'', picMatch:'', picOff:true };
    refs.products.doc(p.id).update(d); Object.assign(p, d); toast(tr('Picture removed')); redraw();
  });
  box.querySelector('#ppOwn').addEventListener('click', function(){
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', function(){
      var f = inp.files && inp.files[0]; if(!f) return;
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function(){ ppMakePic('', im).then(function(pic){ URL.revokeObjectURL(u); var d = { pic:pic, picSrc:'Own photo', picLic:'', picPage:'', picBy:'', picMatch:'own', picAt:new Date().toISOString(), picOff:false }; refs.products.doc(p.id).update(d); Object.assign(p, d); toast(tr('Picture saved')); redraw(); }); };
      im.onerror = function(){ URL.revokeObjectURL(u); toast(tr('That file is not a picture Pesa can read')); };
      im.src = u;
    });
    inp.click();
  });
  box.querySelector('#ppGoogle').addEventListener('click', function(){
    /* opens Google Images for this product in the browser; the owner chooses and saves a picture, then adds it with My own photo */
    var nm = ((ov.querySelector('#pfName') || {}).value || p.name || '').trim();
    try{ window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(nm), '_blank', 'noopener'); }catch(e){}
    toast(tr('Save the picture you want, then tap My own photo'));
  });
  box.querySelector('#ppFind').addEventListener('click', function(){
    var pk = ov.querySelector('#ppPick'); if(!pk) return;
    if(!ppOnline()){ pk.innerHTML = '<div class="banner" style="display:block;">' + esc(tr('Finding pictures needs the internet.')) + '</div>'; return; }
    pk.innerHTML = '<div class="banner" style="display:block;">' + esc(tr('Looking in Open Food Facts and Wikimedia Commons…')) + '</div>';
    var nm = (ov.querySelector('#pfName') || {}).value || p.name, code = ppBarcodeOk((ov.querySelector('#pfBarcode') || {}).value || p.barcode), q = ppTokens(nm).slice(0, 6).join(' ');
    Promise.all([code ? ppByBarcode(code) : null, q ? ppSearch(q) : [], q ? ppCommons(q) : []]).then(function(r){
      var seen = {}, list = [];
      if(r[0]){ r[0].how = 'barcode'; list.push(r[0]); seen[r[0].img] = 1; }
      (r[1] || []).map(function(h){ h.sc = ppScore(nm, h).score; return h; }).sort(function(a, b){ return b.sc - a.sc; }).forEach(function(h){ if(h.img && !seen[h.img] && list.length < 9){ seen[h.img] = 1; h.how = 'chosen'; list.push(h); } });
      (r[2] || []).slice(0, 4).forEach(function(h){ if(!seen[h.img]){ seen[h.img] = 1; h.how = 'chosen'; list.push(h); } });
      if(!list.length){ pk.innerHTML = '<div class="banner" style="display:block;">' + esc(tr('No pictures found for this name. Try a fuller name with the brand, or use your own photo.')) + '</div>'; return; }
      pk.innerHTML = '<div style="font-size:12.5px;margin:0 0 6px;">' + esc(tr('Tap the right picture. The barcode match, if there is one, is first.')) + '</div><div class="pp-grid">' + list.map(function(h, i){
        return '<button type="button" data-pp="' + i + '"><img src="' + esc(h.small || h.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'"><span>' + esc(((h.brands ? h.brands + ' ' : '') + (h.name || '')).slice(0, 60)) + '</span><span style="opacity:.7">' + esc(h.db.name + (h.lic ? ', ' + h.lic : ', ' + PP_LIC)) + '</span></button>';
      }).join('') + '</div>';
      pk.querySelectorAll('[data-pp]').forEach(function(b){ b.addEventListener('click', function(){
        var h = list[+b.getAttribute('data-pp')]; b.disabled = true;
        ppSave(p, h, h.how).then(function(ok){ if(ok){ toast(tr('Picture saved')); redraw(); } else { b.disabled = false; toast(tr('That picture could not be saved. Try another.')); } });
      }); });
    });
  });
}
if(typeof openProductSheet === 'function'){
  var ppOldProductSheet = openProductSheet;
  openProductSheet = function(product){
    var r = ppOldProductSheet.apply(this, arguments);
    try{
      if(product && product.id){
        ppCss();
        var ovs = document.querySelectorAll('.overlay'), ov = null;
        for(var i = ovs.length - 1; i >= 0; i--){ if(ovs[i].querySelector('#pfName')){ ov = ovs[i]; break; } }
        var head = ov && ov.querySelector('.sheet-head');
        if(head){ var p = (State.products || []).find(function(x){ return x.id === product.id; }) || product; head.insertAdjacentHTML('afterend', ppBoxHtml(p)); ppWireBox(ov, p); }
      }
    }catch(e){}
    return r;
  };
}

/* the Product pictures page: how many have a picture, find now, the switch, and the ones still without */
function ppStats(){
  var all = (State.products || []).filter(function(p){ return !p.demo; }), has = all.filter(function(p){ return p.pic && !p.picOff; }).length;
  var tried = all.filter(function(p){ return !p.pic && !p.picOff && p.picTried; }).length, off = all.filter(function(p){ return p.picOff; }).length;
  var bc = all.filter(function(p){ return p.pic && p.picMatch === 'barcode'; }).length, nm = all.filter(function(p){ return p.pic && p.picMatch === 'name'; }).length;
  return { all:all.length, has:has, tried:tried, off:off, todo:ppTodo(false).length, bc:bc, nm:nm };
}
function ppPaint(){
  try{
    var el = document.getElementById('ppBody'); if(!el) return;
    var s = ppStats(), r = PP.run, last = null; try{ last = JSON.parse(localStorage.getItem('pesa_pics_last') || 'null'); }catch(e){}
    el.innerHTML = '<div class="tillcard">' +
      '<div class="tillrow grand"><span class="l">' + esc(tr('Products with a picture')) + '</span><span class="v num">' + s.has + ' ' + esc(tr('of')) + ' ' + s.all + '</span></div>' +
      '<div class="tillrow"><span class="l">' + esc(tr('Matched by barcode')) + '</span><span class="v num">' + s.bc + '</span></div>' +
      '<div class="tillrow"><span class="l">' + esc(tr('Matched by name and brand')) + '</span><span class="v num">' + s.nm + '</span></div>' +
      '<div class="tillrow"><span class="l">' + esc(tr('Looked for, no sure match')) + '</span><span class="v num">' + s.tried + '</span></div>' +
      '<div class="tillrow"><span class="l">' + esc(tr('Still to look for')) + '</span><span class="v num">' + s.todo + '</span></div>' +
      (s.off ? '<div class="tillrow"><span class="l">' + esc(tr('Removed by you')) + '</span><span class="v num">' + s.off + '</span></div>' : '') + '</div>' +
      (r ? '<div class="banner" style="display:block;">' + esc(tr('Looking now')) + ': ' + r.done + ' ' + esc(tr('of')) + ' ' + r.total + ', ' + r.found + ' ' + esc(tr('found')) + (r.now ? '<br><small>' + esc(r.now) + '</small>' : '') + '</div>' :
        (last ? '<div style="font-size:12.5px;opacity:.85;margin:0 2px 10px;">' + esc(tr('Last look')) + ': ' + esc(fmtDateNice(last.at)) + ', ' + last.found + ' ' + esc(tr('found of')) + ' ' + last.done + '</div>' : ''));
    var b1 = document.getElementById('ppGo'); if(b1){ b1.textContent = r ? tr('Stop') : tr('Find pictures now'); b1.disabled = !r && !s.todo && !s.tried; }
  }catch(e){}
}
function ppOpenSheet(){
  ppCss();
  var html = '<div class="sheet-head"><h2>' + esc(tr('Product pictures')) + '</h2></div>' +
    '<div style="font-size:13px;line-height:1.45;margin:0 2px 10px;">' + esc(tr('Pesa finds real photos of your products in Open Food Facts, a free product database shared under CC BY-SA. A picture goes on by itself only when the barcode matches, or the name and brand match closely. Check any picture and change it on the product.')) + '</div>' +
    '<div id="ppBody"></div>' +
    '<label style="display:flex;gap:10px;align-items:center;margin:4px 2px 12px;font-size:13.5px;"><input type="checkbox" id="ppAuto"' + (ppAutoOn() ? ' checked' : '') + ' style="width:auto;min-height:0;"> ' + esc(tr('Find pictures by itself when stock is added')) + '</label>' +
    '<div class="actions"><button class="btn btn-ghost" id="ppAgain" type="button">' + esc(tr('Look again for the ones not found')) + '</button><button class="btn btn-primary" id="ppGo" type="button">' + esc(tr('Find pictures now')) + '</button></div>' +
    '<div class="section-title">' + esc(tr('Without a picture')) + '</div><div id="ppList"></div>';
  var ov = openSheet(html);
  function list(){
    var a = (State.products || []).filter(function(p){ return !p.demo && !(p.pic && !p.picOff); }).slice(0, 40), el = ov.querySelector('#ppList'); if(!el) return;
    el.innerHTML = a.length ? '<div class="rowlist">' + a.map(function(p){ return '<div class="row" data-ppp="' + esc(p.id) + '"><div class="main"><div class="title">' + esc(p.name) + '</div><div class="sub">' + esc(p.picOff ? tr('Removed by you') : p.picTried ? tr('No sure match found') : tr('Not looked for yet')) + (p.barcode ? ' · ' + esc(p.barcode) : '') + '</div></div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + esc(tr('Every product has a picture')) + '</div></div>';
    el.querySelectorAll('[data-ppp]').forEach(function(r){ r.addEventListener('click', function(){ var p = State.products.find(function(x){ return x.id === r.getAttribute('data-ppp'); }); if(p){ closeModal(); openProductSheet(p); } }); });
  }
  ppPaint(); list();
  ov.querySelector('#ppAuto').addEventListener('change', function(e){ try{ localStorage.setItem('pesa_pics_auto', e.target.checked ? 'on' : 'off'); }catch(x){} if(e.target.checked) ppTick(); });
  ov.querySelector('#ppGo').addEventListener('click', function(){
    if(PP.busy){ PP.stop = true; return; }
    if(!ppOnline()) return toast(tr('Finding pictures needs the internet.'));
    if(!ppStart(false, true)) ppStart(true, true);
  });
  ov.querySelector('#ppAgain').addEventListener('click', function(){ if(!PP.busy){ if(!ppOnline()) return toast(tr('Finding pictures needs the internet.')); ppStart(true, true); } });
}

/* Blaze: "find pictures", "find product pictures", "stop finding pictures" */
var PP_FIND_RE = /^(?:(?:blaze|please|can you|could you)[\s,]+)*(?:find|get|search for|look for|load|add|put on)\s+(?:the\s+|real\s+)?(?:product\s+|stock\s+)?(?:pictures|photos|images|pics)(?:\s+(?:for|of|on)\s+(?:my\s+|the\s+|all\s+(?:my\s+)?)?(?:products|stock|items|stock list))?$/;
function ppParse(raw){
  var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if(!q) return null;
  if(/^(?:stop|pause) (?:finding|looking for|searching for) (?:product )?(?:pictures|photos|images)$/.test(q)){ PP.stop = true; return { text:tr('Stopped. The pictures found so far are kept.') }; }
  if(/^(?:product pictures|pictures of (?:my )?products|which products have no picture)$/.test(q) || PP_FIND_RE.test(q)){
    if(!ppCan()) return { text:tr('Only the owner or a manager can change product pictures.') };
    var s = ppStats(), started = PP_FIND_RE.test(q) && ppOnline() ? (PP.busy || ppStart(false, true) || ppStart(true, true)) : false;
    return { text:(started ? tr('Looking for real photos of your products in Open Food Facts now, about one product every few seconds.') + ' ' : '') + s.has + ' ' + tr('of') + ' ' + s.all + ' ' + tr('products have a picture.') + (ppOnline() ? '' : ' ' + tr('Finding pictures needs the internet.')),
      confirmLabel:'Open product pictures', confirm:function(){ setTimeout(ppOpenSheet, 300); return tr('Opening product pictures.'); } };
  }
  return null;
}
if(typeof agentParse === 'function'){ var ppAp = agentParse; agentParse = function(raw){ var r = null; try{ r = ppParse(raw); }catch(e){ r = null; } return r || ppAp.apply(this, arguments); }; }

if(typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__ppTest){
  document.addEventListener('click', function(e){ var b = e.target && e.target.closest && e.target.closest('#stockPicBtn'); if(b){ e.preventDefault(); ppOpenSheet(); } });
  setTimeout(function(){ ppTick(); PP.timer = setInterval(ppTick, 30000); }, 20000);
  window.addEventListener('online', function(){ setTimeout(ppTick, 3000); });
}

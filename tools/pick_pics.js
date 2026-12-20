/* PICKPIC: product pictures in every product picker (owner, 2026-12-20: "the same stock on the sales and stock add it here, but small,
   every picture next to each item name", about the Choose product from stock list).

   A phone's own drop down list can only show words, so every product drop down (credit sale, invoice and quote lines, stock moves,
   purchase orders and the rest) opens Pesa's own list instead: a search box, then each product with its small picture beside the name,
   price and stock. The drop down itself stays in the page and keeps its value, so everything that reads it or listens for a change works
   as before. The chosen product's small picture also shows inside the closed box.
   Keyboard: Enter, Space or Arrow down opens it; type to search; arrows move; Enter picks; Escape closes.
   Products with no picture show the same No picture placeholder as the stock list. Pictures come from the product (PRODPICS) or the
   tile pictures already in Pesa. */

var PK = { open:null };
function pkProd(id){ if(!id) return null; var a = State.products || []; for(var i = 0; i < a.length; i++){ if(a[i].id === id) return a[i]; } return null; }
function pkThumb(p){
  if(!p) return '';
  if(p.pic && !p.picOff) return p.pic;
  try{ var h = posPic(p.name, p), m = h && h.match(/src="([^"]+)"/); if(m) return m[1].replace(/&amp;/g, '&'); }catch(e){}
  return typeof PP_NONE !== 'undefined' ? PP_NONE : '';
}
function pkIsProductSelect(sel){
  if(!sel || sel.multiple || sel.hasAttribute('data-pk-skip')) return false;
  var o = sel.options, n = 0;
  for(var i = 0; i < o.length && i < 60; i++){ if(o[i].value && pkProd(o[i].value)) { n++; if(n >= 1) return true; } }
  return false;
}
var PK_CSS = '<style id="pkCss">' +
  '.pk-wrap{position:relative;display:block;}.pk-wrap > select.pk-on{padding-left:46px !important;}' +
  '.pk-wrap > .pk-cur{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:30px;height:30px;object-fit:contain;border-radius:6px;pointer-events:none;z-index:1;}' +
  '.pk-pop{position:fixed;z-index:2000;display:flex;flex-direction:column;max-height:min(70vh,460px);border-radius:16px;border:1px solid rgba(124,240,196,.45);background:linear-gradient(180deg,#05331F,#021A10);box-shadow:0 18px 40px rgba(0,0,0,.6);color:#EAFBF3;overflow:hidden;font-family:inherit;}' +
  '.pk-pop .pk-q{margin:8px;min-height:40px;padding:0 12px;border-radius:12px;border:1px solid rgba(124,240,196,.45);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:15px;}' +
  '.pk-pop .pk-q::placeholder{color:rgba(255,255,255,.55);}' +
  '.pk-list{overflow-y:auto;overscroll-behavior:contain;padding:0 6px 8px;}' +
  '.pk-it{display:flex;align-items:center;gap:10px;width:100%;padding:6px 8px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;}' +
  '.pk-it img,.pk-it .pk-ph{flex:none;width:38px;height:38px;object-fit:contain;border-radius:8px;}' +
  '.pk-it .pk-ph{display:grid;place-items:center;background:rgba(255,255,255,.08);font-weight:800;font-size:18px;color:#7CF0C4;}' +
  '.pk-it .pk-t{flex:1;min-width:0;}.pk-it .pk-n{display:block;font-size:14.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.pk-it .pk-d{display:block;font-size:12px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
  '.pk-it.on,.pk-it:hover{background:rgba(43,212,160,.2);}.pk-it.sel .pk-n{color:#7CF0C4;}' +
  '.pk-none{padding:14px;text-align:center;opacity:.75;font-size:13px;}' +
  '</style>';
function pkCss(){ if(document.getElementById('pkCss')) return; var d = document.createElement('div'); d.innerHTML = PK_CSS; document.head.appendChild(d.firstChild); }
function pkCurPic(sel){
  var w = sel.parentNode; if(!w || !w.classList || !w.classList.contains('pk-wrap')) return;
  var img = w.querySelector(':scope > .pk-cur'), p = pkProd(sel.value), src = p ? pkThumb(p) : '';
  if(!src){ if(img) img.remove(); sel.classList.remove('pk-on'); return; }
  if(!img){ img = document.createElement('img'); img.className = 'pk-cur'; img.alt = ''; img.setAttribute('draggable', 'false'); w.appendChild(img); }
  if(img.getAttribute('src') !== src) img.setAttribute('src', src);
  sel.classList.add('pk-on');
}
function pkEnhance(sel){
  if(sel._pk || !pkIsProductSelect(sel)) return;
  sel._pk = 1; pkCss();
  if(!(sel.parentNode && sel.parentNode.classList && sel.parentNode.classList.contains('pk-wrap'))){
    var w = document.createElement('span'); w.className = 'pk-wrap';
    /* a drop down that sits in a row keeps its share of the row */
    if(sel.style.flex){ w.style.flex = sel.style.flex; w.style.minWidth = '0'; }
    if(sel.style.width && !/%/.test(sel.style.width)) w.style.width = sel.style.width;
    sel.parentNode.insertBefore(w, sel); w.appendChild(sel);
    if(sel.style.flex || sel.style.width){ sel.style.width = '100%'; }
  }
  sel.addEventListener('mousedown', function(e){ if(e.button) return; e.preventDefault(); sel.focus(); pkOpen(sel); });
  var ts = null;
  sel.addEventListener('touchstart', function(e){ var t = e.touches && e.touches[0]; ts = t ? { x:t.clientX, y:t.clientY } : null; }, { passive:true });
  sel.addEventListener('touchend', function(e){
    var t = e.changedTouches && e.changedTouches[0]; if(ts && t && (Math.abs(t.clientX - ts.x) > 10 || Math.abs(t.clientY - ts.y) > 10)) return;   // a scroll, not a tap
    e.preventDefault(); if(PK.open && PK.open.sel === sel) return; sel.focus(); pkOpen(sel);
  }, { passive:false });
  sel.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || (e.altKey && e.key === 'ArrowDown') || e.key === 'F4'){ e.preventDefault(); pkOpen(sel); } });
  sel.addEventListener('change', function(){ pkCurPic(sel); });
  pkCurPic(sel);
}
function pkClose(back){
  var o = PK.open; if(!o) return; PK.open = null;
  try{ o.pop.remove(); }catch(e){}
  document.removeEventListener('mousedown', o.out, true); document.removeEventListener('touchstart', o.out, true); window.removeEventListener('resize', o.place); window.removeEventListener('scroll', o.place, true);
  if(back) try{ o.sel.focus(); }catch(e){}
}
function pkOpen(sel){
  if(sel.disabled) return;
  if(PK.open){ var same = PK.open.sel === sel; pkClose(false); if(same) return; }
  var pop = document.createElement('div'); pop.className = 'pk-pop'; pop.setAttribute('role', 'dialog');
  pop.innerHTML = '<input class="pk-q" type="search" placeholder="' + esc(tr('Search products…')) + '" aria-label="' + esc(tr('Search products')) + '" autocomplete="off"><div class="pk-list" role="listbox"></div>';
  document.body.appendChild(pop);
  var q = pop.querySelector('.pk-q'), list = pop.querySelector('.pk-list'), items = [], on = -1;
  function opts(){
    var out = [];
    for(var i = 0; i < sel.options.length; i++){ var op = sel.options[i]; if(op.disabled && !op.value) continue; out.push({ v:op.value, t:op.textContent || '', i:i, p:pkProd(op.value) }); }
    return out;
  }
  function draw(){
    var s = q.value.trim().toLowerCase(), all = opts();
    items = all.filter(function(o){ if(!s) return true; var p = o.p; return o.t.toLowerCase().indexOf(s) > -1 || (p && (String(p.barcode || '').indexOf(s) > -1 || String(p.category || '').toLowerCase().indexOf(s) > -1)); });
    list.innerHTML = items.length ? items.map(function(o, k){
      var p = o.p, name = p ? p.name : o.t, rest = p ? o.t.replace(p.name, '').replace(/^[\s,·:(]+/, '').replace(/\)$/, '') : '', src = p ? pkThumb(p) : '';
      return '<button type="button" class="pk-it' + (o.v === sel.value ? ' sel' : '') + '" role="option" data-k="' + k + '" aria-selected="' + (o.v === sel.value) + '">' +
        (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" draggable="false">' : '<span class="pk-ph">' + (o.v ? '+' : '') + '</span>') +
        '<span class="pk-t"><span class="pk-n">' + esc(name) + '</span>' + (rest ? '<span class="pk-d">' + esc(rest) + '</span>' : '') + '</span></button>';
    }).join('') : '<div class="pk-none">' + esc(tr('No matches')) + '</div>';
    on = Math.max(0, items.findIndex(function(o){ return o.v === sel.value; }));
    mark(false);
  }
  function mark(scroll){ var b = list.querySelectorAll('.pk-it'); b.forEach(function(x, k){ x.classList.toggle('on', k === on); }); if(scroll !== false && b[on]) b[on].scrollIntoView({ block:'nearest' }); }
  function pick(k){
    var o = items[k]; if(!o) return;
    if(sel.value !== o.v){ sel.value = o.v; sel.selectedIndex = o.i; sel.dispatchEvent(new Event('input', { bubbles:true })); sel.dispatchEvent(new Event('change', { bubbles:true })); }
    pkCurPic(sel); pkClose(true);
  }
  function place(){
    var r = sel.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = Math.min(vw - 16, Math.max(r.width, 300));
    var left = Math.min(Math.max(8, r.left), vw - w - 8), below = vh - r.bottom - 10, above = r.top - 10;
    pop.style.width = w + 'px'; pop.style.left = left + 'px';
    if(below >= 260 || below >= above){ pop.style.top = (r.bottom + 4) + 'px'; pop.style.bottom = ''; pop.style.maxHeight = Math.max(200, Math.min(460, below)) + 'px'; }
    else { pop.style.top = ''; pop.style.bottom = (vh - r.top + 4) + 'px'; pop.style.maxHeight = Math.max(200, Math.min(460, above)) + 'px'; }
  }
  list.addEventListener('click', function(e){ var b = e.target.closest('.pk-it'); if(b) pick(+b.getAttribute('data-k')); });
  q.addEventListener('input', draw);
  pop.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); pkClose(true); }
    else if(e.key === 'ArrowDown'){ e.preventDefault(); on = Math.min(items.length - 1, on + 1); mark(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); on = Math.max(0, on - 1); mark(); }
    else if(e.key === 'Enter'){ e.preventDefault(); pick(on); }
    else if(e.key === 'Tab'){ pkClose(false); }
  });
  function out(e){ if(!pop.contains(e.target) && e.target !== sel) pkClose(false); }
  PK.open = { sel:sel, pop:pop, out:out, place:place };
  document.addEventListener('mousedown', out, true); document.addEventListener('touchstart', out, true);
  window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
  draw(); place(); mark();
  /* on a phone the keyboard would cover the list, so the search box takes focus only on a big screen */
  pop.setAttribute('tabindex', '-1');
  if(window.matchMedia && window.matchMedia('(pointer:fine)').matches) q.focus(); else try{ pop.focus({ preventScroll:true }); }catch(e){}
}
function pkScan(root){ try{ (root || document).querySelectorAll('select:not([multiple])').forEach(function(s){ if(!s._pk) pkEnhance(s); else pkCurPic(s); }); }catch(e){} }
if(typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__ppTest){
  var pkT = 0;
  try{ new MutationObserver(function(){ clearTimeout(pkT); pkT = setTimeout(function(){ pkScan(); }, 120); }).observe(document.documentElement, { childList:true, subtree:true }); }catch(e){}
  setInterval(function(){ pkScan(); }, 1500);
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && PK.open){ e.stopPropagation(); pkClose(true); } }, true);
}

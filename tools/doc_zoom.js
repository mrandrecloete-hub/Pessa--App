/* ===== Zoom and move on every document (owner, 2026-12-27) =====
 * Every document shown on screen (the preview before download, print or send, invoices, receipts, quotes,
 * statements, legal pages and report tables) gets a small bar: zoom out, size, zoom in, left, up, down, right.
 * Two fingers pinch, Ctrl and the mouse wheel zoom, a mouse drag moves, and Blaze does it when asked.
 * Screen only: nothing about the document, the PDF or the print changes. */
var DZ_MIN = 0.5, DZ_MAX = 4;
var DZ_SEL = '#pvBody, #stPrev, [data-doczoom], .sheet table';
function dzApply(box, z){
  var v = box._view, t = box._doc, old = box._z || 1;
  z = Math.round(Math.max(DZ_MIN, Math.min(DZ_MAX, z)) * 100) / 100;
  var cx = (v.scrollLeft + v.clientWidth / 2) / old, cy = (v.scrollTop + v.clientHeight / 2) / old;
  if(z === 1){ t.style.zoom = ''; t.style.width = ''; }
  else{
    if(old === 1) box._w = t.getBoundingClientRect().width || v.clientWidth;
    t.style.width = box._w + 'px'; t.style.zoom = String(z);
  }
  box._z = z;
  if(z === 1){ v.scrollLeft = 0; } else { v.scrollLeft = cx * z - v.clientWidth / 2; v.scrollTop = cy * z - v.clientHeight / 2; }
  if(z === 1) dzFitPages(box);
  dzLabel(box);
}
function dzMove(box, dir){
  var v = box._view, sx = Math.max(60, v.clientWidth * 0.4), sy = Math.max(60, v.clientHeight * 0.4);
  if(dir === 'left') v.scrollLeft -= sx; else if(dir === 'right') v.scrollLeft += sx; else if(dir === 'up') v.scrollTop -= sy; else if(dir === 'down') v.scrollTop += sy;
}
/* in the preview the middle button swaps between a page as wide as is easy to read and the whole page */
function dzLabel(box){
  if(!box._fit) return;
  var pv = box._doc && box._doc.id === 'pvBody', z = box._z || 1, t = !pv || z !== 1 ? Math.round(z * 100) + '%' : tr(box._page ? 'Read' : 'Page');
  if(box._fit.textContent !== t) box._fit.textContent = t;
}
function dzAct(box, act, said){
  if(act === 'in') dzApply(box, (box._z || 1) * 1.25);
  else if(act === 'out') dzApply(box, (box._z || 1) / 1.25);
  else if(act === 'fit'){ box._page = said ? true : (box._z || 1) === 1 && !box._page; dzApply(box, 1); box._view.scrollTop = 0; box._view.scrollLeft = 0; }
  else dzMove(box, act);
}
function dzGestures(box){
  var v = box._view, pinch = null, drag = null;
  function gap(e){ var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; }
  v.addEventListener('touchstart', function(e){ if(e.touches.length === 2) pinch = { d:gap(e), z:box._z || 1 }; }, { passive:true });
  v.addEventListener('touchmove', function(e){ if(pinch && e.touches.length === 2){ e.preventDefault(); dzApply(box, pinch.z * gap(e) / pinch.d); } }, { passive:false });
  v.addEventListener('touchend', function(e){ if(e.touches.length < 2) pinch = null; });
  v.addEventListener('wheel', function(e){ if(!e.ctrlKey && !e.metaKey) return; e.preventDefault(); dzApply(box, (box._z || 1) * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive:false });
  v.addEventListener('pointerdown', function(e){
    if(e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button,a,input,select,textarea,label,summary')) return;
    drag = { x:e.clientX, y:e.clientY, l:v.scrollLeft, t:v.scrollTop };
  });
  v.addEventListener('pointermove', function(e){
    if(!drag) return; if(!(e.buttons & 1)){ drag = null; return; }
    v.scrollLeft = drag.l - (e.clientX - drag.x); v.scrollTop = drag.t - (e.clientY - drag.y);
  });
  v.addEventListener('pointerup', function(){ drag = null; });
  v.addEventListener('dragstart', function(e){ e.preventDefault(); });
  v.addEventListener('keydown', function(e){
    if(e.target !== v) return;
    var k = { '+':'in', '=':'in', '-':'out', '0':'fit', ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down' }[e.key];
    if(k){ e.preventDefault(); dzAct(box, k); }
  });
}
function dzWrap(t){
  if(t.closest('.dz-box') || (t.tagName === 'TABLE' && (t.querySelector('input,select,textarea') || t.closest('.pchart,[data-doczoom],#stPrev,#pvBody')))) return;
  var pv = t.id === 'pvBody';
  var box = document.createElement('div'); box.className = 'dz-box';
  box.style.cssText = 'display:flex;flex-direction:column;min-width:0;' + (pv ? 'flex:1;min-height:0;' : '');
  var bar = document.createElement('div'); bar.className = 'dz-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', tr('Zoom and move'));
  bar.style.cssText = 'display:flex;gap:4px;justify-content:center;flex-wrap:nowrap;padding:4px 0 6px;flex:none;';
  [['out', '−', 'Zoom out'], ['fit', '100%', 'Fit to screen'], ['in', '+', 'Zoom in'], ['left', '←', 'Move left'], ['up', '↑', 'Move up'], ['down', '↓', 'Move down'], ['right', '→', 'Move right']].forEach(function(x){
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-dz', x[0]); b.textContent = x[1]; b.title = tr(x[2]); b.setAttribute('aria-label', tr(x[2]));
    b.style.cssText = 'flex:0 1 ' + (x[0] === 'fit' ? '58px' : '38px') + ';min-width:0;height:34px;padding:0;border-radius:9px;border:1px solid #E5B454;background:#06291F;color:#F4FFF9;font:800 ' + (x[0] === 'fit' ? '12px' : '17px') + '/1 system-ui,sans-serif;cursor:pointer;';
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dzAct(box, x[0]); });
    if(x[0] === 'fit') box._fit = b;
    bar.appendChild(b);
  });
  var v = document.createElement('div'); v.className = 'dz-view'; v.tabIndex = 0;
  v.style.cssText = 'overflow:auto;touch-action:pan-x pan-y;overscroll-behavior:contain;' + (pv ? 'flex:1;min-height:0;' : 'max-height:62vh;');
  t.parentNode.insertBefore(box, t); box.appendChild(bar); box.appendChild(v); v.appendChild(t);
  if(pv){ t.style.maxHeight = 'none'; t.style.overflow = 'visible'; t.style.flex = 'none'; t.style.minHeight = '0'; }
  box._view = v; box._doc = t; box._z = 1;
  if(pv){ var head = document.getElementById('pvHead'); if(head){ bar.style.padding = '0'; bar.style.flex = '1 1 280px'; bar.style.justifyContent = 'flex-end'; head.appendChild(bar); } dzLabel(box); }
  dzGestures(box);
}
/* a page opens wide enough to read (up to 860 px); Page shows the whole of it in the window at once */
function dzFitPages(box){
  if(!box || box._z !== 1 || !box._doc || box._doc.id !== 'pvBody') return;
  var h = box._view.clientHeight - 4, w = Math.min(box._view.clientWidth - 12, 860); if(h < 80 || w < 80) return;
  Array.prototype.forEach.call(box._doc.querySelectorAll('img, canvas'), function(el){
    var st = el.style; st.display = 'block'; st.height = 'auto'; st.marginLeft = 'auto'; st.marginRight = 'auto'; st.maxWidth = '100%';
    if(box._page){ st.width = 'auto'; st.maxHeight = h + 'px'; } else { st.width = w + 'px'; st.maxHeight = 'none'; }
  });
}
/* while a preview is open the Blaze bar folds to its typing line, and the preview ends above it */
function dzClearDock(){
  var back = document.getElementById('pvBack'), root = document.documentElement;
  if(root.classList.contains('pv-open') !== !!back) root.classList.toggle('pv-open', !!back);
  if(!back) return;
  if(!document.getElementById('dzCss')){ var css = document.createElement('style'); css.id = 'dzCss'; css.textContent = 'html.pv-open #bzDock .bz-top, html.pv-open #bzDock #bzMsg, html.pv-open #bzAlive{display:none !important;}'; document.head.appendChild(css); }
  var dock = document.getElementById('bzDock'), r = dock && dock.getBoundingClientRect(), h = r && r.height && r.top > window.innerHeight / 3 ? Math.ceil(window.innerHeight - r.top) : 0;
  var pad = (h ? h + 4 : 6) + 'px';
  if(back.style.paddingBottom !== pad) back.style.paddingBottom = pad;
  var box = back.querySelector('.dz-box'); if(box) dzFitPages(box);
}
var _dzWait = 0;
function dzScan(){
  _dzWait = 0;
  try{ document.querySelectorAll(DZ_SEL).forEach(dzWrap); dzClearDock(); }catch(e){}
}
/* the document being looked at: the preview first, then the newest one on screen */
function dzCurrent(){
  var all = Array.prototype.filter.call(document.querySelectorAll('.dz-box'), function(b){ return b.offsetParent !== null || b.closest('#pvBack'); });
  var pv = all.filter(function(b){ return b.closest('#pvBack'); })[0];
  return pv || all[all.length - 1] || null;
}
function dzParse(raw){
  var q = String(raw || '').toLowerCase().replace(/[.!?,]+/g, ' ').replace(/\b(please|blaze|can you|could you|the|this|that|document|invoice|receipt|quote|statement|page|preview|it|a bit|a little|more|again|to)\b/g, ' ').replace(/\s+/g, ' ').trim();
  var act = null, m;
  if(/^(zoom in|zoom closer|enlarge|make bigger|bigger|closer)$/.test(q)) act = 'in';
  else if(/^(zoom out|shrink|make smaller|smaller)$/.test(q)) act = 'out';
  else if(/^(fit|fit screen|reset zoom|zoom reset|normal size|actual size)$/.test(q)) act = 'fit';
  else if((m = q.match(/^(?:move|go|scroll|pan|slide)? ?(left|right|up|down)$/))) act = m[1];
  if(!act) return null;
  var box = dzCurrent();
  if(!box){
    if(!/zoom|enlarge/.test(q)) return null;
    return { text:'Open a document first, then tell me to zoom in, zoom out, or move left, right, up or down.' };
  }
  var say = { 'in':'Zooming in.', out:'Zooming out.', fit:'Fitted to the screen.', left:'Moving left.', right:'Moving right.', up:'Moving up.', down:'Moving down.' };
  dzAct(box, act, true);
  return { text:say[act] };
}
try{ if(typeof agentParse === 'function'){ var dzAP = agentParse; agentParse = function(raw){ var r = null; try{ r = dzParse(raw); }catch(e){ r = null; } return r || dzAP.apply(this, arguments); }; } }catch(e){}
try{
  if(window.MutationObserver && document.body){
    new MutationObserver(function(){ if(!_dzWait) _dzWait = setTimeout(dzScan, 30); }).observe(document.body, { childList:true, subtree:true });
    window.addEventListener('resize', function(){ dzClearDock(); });
    document.addEventListener('load', function(e){ if(e.target && e.target.id === 'pvImg') dzScan(); }, true);
    dzScan();
  }
}catch(e){}

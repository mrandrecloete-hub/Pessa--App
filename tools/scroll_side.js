/* Side scroll slider: a long bar with a handle to drag, on the right edge of whatever window is in front,
   and a second one on the navigation bar (the side menu on a computer, the slide out menu on a phone).
   Shown only when that window has more to scroll. Drag the handle, or tap the bar to jump there.
   Styles are inline so the classic look cannot strip their colours. */
(function(){
  if (navigator.webdriver && !window.__sideScrollForce) return;
  var page = null, nav = null;
  function canScroll(el){
    if (!el || el.scrollHeight - el.clientHeight < 40) return false;
    if (el === document.scrollingElement) return true;
    var o = getComputedStyle(el).overflowY;
    return o === 'auto' || o === 'scroll';
  }
  function find(){
    var w = window.innerWidth, h = window.innerHeight;
    var spots = [[0.5, 0.5], [0.5, 0.75], [0.8, 0.5]];
    for (var i = 0; i < spots.length; i++){
      var el = document.elementFromPoint(w * spots[i][0], h * spots[i][1]);
      while (el && el !== document.body && el !== document.documentElement){
        if (el.clientHeight > h * 0.3 && canScroll(el)) return el;
        el = el.parentElement;
      }
    }
    return canScroll(document.scrollingElement) ? document.scrollingElement : null;
  }
  // the menu that is on screen and can be seen: the slide out menu first, else the fixed side menu
  function findNav(){
    var list = [document.querySelector('.drawer-overlay .drawer'), document.getElementById('appSidebar')];
    for (var i = 0; i < list.length; i++){
      var el = list[i];
      if (!el || !el.clientHeight || !canScroll(el)) continue;
      var r = el.getBoundingClientRect();
      var seen = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (seen && el.contains(seen)) return el;
    }
    return null;
  }
  var THUMB_MIN = 60;
  function jump(el, y){ el.scrollTo({ top: y, behavior: 'instant' }); }
  // where the handle sits and how long it is, from how far the window is scrolled
  function place(g){
    var el = g.target;
    if (!el) return;
    var room = Math.max(1, el.scrollHeight - el.clientHeight);
    var len = g.box.clientHeight;
    var h = Math.min(len, Math.max(THUMB_MIN, len * el.clientHeight / el.scrollHeight));
    var at = Math.min(1, Math.max(0, el.scrollTop / room));
    g.thumb.style.height = h + 'px';
    g.thumb.style.top = (at * (len - h)) + 'px';
    g.box.setAttribute('aria-valuenow', Math.round(at * 100));
  }
  function slider(id, label){
    var g = { target: null, box: document.createElement('div'), thumb: document.createElement('div'), grab: null };
    g.box.id = id;
    g.box.setAttribute('role', 'scrollbar');
    g.box.setAttribute('aria-label', label);
    g.box.setAttribute('aria-orientation', 'vertical');
    g.box.setAttribute('aria-valuemin', '0');
    g.box.setAttribute('aria-valuemax', '100');
    g.box.tabIndex = 0;
    g.box.style.cssText = 'position:fixed;right:2px;top:50%;transform:translateY(-50%);width:22px;z-index:2147483000;display:none;box-sizing:content-box;background:rgba(3,26,20,.72);border:1px solid rgba(43,212,160,.65);border-radius:13px;cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none;';
    g.thumb.style.cssText = 'position:absolute;left:2px;width:18px;top:0;border-radius:10px;background:#2BD4A0;box-shadow:0 3px 10px rgba(0,0,0,.45);cursor:grab;display:flex;align-items:center;justify-content:center;color:#04251C;';
    g.thumb.innerHTML = '<svg width="12" height="22" viewBox="0 0 12 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 7h8M2 11h8M2 15h8"/></svg>';
    g.box.appendChild(g.thumb);
    function drag(y){
      var el = g.target; if (!el) return;
      var r = g.box.getBoundingClientRect(), span = g.box.clientHeight - g.thumb.offsetHeight;
      if (span <= 0) return;
      var at = Math.min(1, Math.max(0, (y - r.top - 1 - g.grab) / span));
      jump(el, at * (el.scrollHeight - el.clientHeight));
      place(g);
    }
    g.box.addEventListener('pointerdown', function(e){
      e.preventDefault(); e.stopPropagation();
      var t = g.thumb.getBoundingClientRect();
      // hold the handle where it was taken; a tap on the bar brings the middle of the handle there
      g.grab = (e.clientY >= t.top && e.clientY <= t.bottom) ? e.clientY - t.top : t.height / 2;
      try { g.box.setPointerCapture(e.pointerId); } catch (x) {}
      drag(e.clientY);
    });
    g.box.addEventListener('pointermove', function(e){ if (g.grab !== null) drag(e.clientY); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(n){ g.box.addEventListener(n, function(){ g.grab = null; }); });
    g.box.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); });
    g.box.addEventListener('keydown', function(e){
      var el = g.target; if (!el) return;
      var page = el.clientHeight * 0.8;
      var to = { ArrowUp: el.scrollTop - 60, ArrowDown: el.scrollTop + 60, PageUp: el.scrollTop - page, PageDown: el.scrollTop + page, Home: 0, End: el.scrollHeight }[e.key];
      if (to === undefined) return;
      e.preventDefault(); jump(el, to); place(g);
    });
    return g;
  }
  function show(g, target, height){
    if (g.grab !== null) { place(g); return; }   // never change window in the middle of a drag
    g.target = target;
    if (!target){ g.box.style.display = 'none'; return; }
    g.box.style.display = 'block';
    g.box.style.height = Math.round(Math.max(160, height * 0.7)) + 'px';
    place(g);
  }
  function paint(){
    var menu = findNav(), tall = window.innerHeight;
    if (menu){
      var r = menu.getBoundingClientRect();
      nav.box.style.right = 'auto';
      nav.box.style.left = Math.max(0, r.right - 26) + 'px';
      nav.box.style.top = (r.top + r.height / 2) + 'px';
      tall = r.height;
    }
    show(nav, menu, tall);
    // with the slide out menu open, the page behind it has no slider of its own
    show(page, document.querySelector('.drawer-overlay') ? null : find(), window.innerHeight);
  }
  function start(){
    page = slider('sideScroll', 'Scroll the page');
    nav = slider('navScroll', 'Scroll the menu');
    var css = document.createElement('style');
    css.textContent = '@media print{ #sideScroll, #navScroll{ display:none !important; } }';
    document.head.appendChild(css);
    document.body.appendChild(page.box);
    document.body.appendChild(nav.box);
    var waiting = false;
    function soon(){ if (waiting) return; waiting = true; setTimeout(function(){ waiting = false; paint(); }, 120); }
    document.addEventListener('scroll', function(){ place(page); place(nav); soon(); }, true);
    document.addEventListener('click', soon, true);
    window.addEventListener('resize', soon);
    setInterval(function(){ if (!document.hidden) paint(); }, 700);
    paint();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

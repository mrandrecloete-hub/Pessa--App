/* Side scroll buttons: an up and a down button on the right edge of whatever window is in front,
   and a second pair on the navigation bar (the side menu on a computer, the slide out menu on a phone).
   Shown only when that window has more to scroll. Tap moves one screen, press and hold goes to the end.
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
  function move(target, dir, toEnd){
    if (!target) return;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var how = still ? 'auto' : 'smooth';
    if (toEnd) target.scrollTo({ top: dir < 0 ? 0 : target.scrollHeight, behavior: how });
    else target.scrollBy({ top: dir * Math.max(120, target.clientHeight * 0.8), behavior: how });
  }
  function button(g, dir, label, path){
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label + '. Hold to go to the ' + (dir < 0 ? 'top' : 'bottom');
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
    b.style.cssText = 'width:36px;height:46px;padding:0;margin:0;display:flex;align-items:center;justify-content:center;background:#0A4A36;color:#FFE3A3;border:1px solid #F2C25A;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,.4);cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none;';
    var timer = 0, held = false;
    b.addEventListener('pointerdown', function(){ held = false; timer = setTimeout(function(){ held = true; move(g.target, dir, true); }, 500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function(n){ b.addEventListener(n, function(){ clearTimeout(timer); }); });
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (!held) move(g.target, dir, false); held = false; });
    b.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    return b;
  }
  function group(id, what){
    var g = { target: null, box: document.createElement('div') };
    g.box.id = id;
    g.box.style.cssText = 'position:fixed;right:3px;top:50%;transform:translateY(-50%);z-index:2147483000;display:none;flex-direction:column;gap:8px;';
    g.up = button(g, -1, 'Scroll ' + what + 'up', 'M6 15l6-6 6 6');
    g.down = button(g, 1, 'Scroll ' + what + 'down', 'M6 9l6 6 6-6');
    g.box.appendChild(g.up); g.box.appendChild(g.down);
    return g;
  }
  function show(g, target){
    g.target = target;
    if (!target){ g.box.style.display = 'none'; return; }
    g.box.style.display = 'flex';
    var atTop = target.scrollTop < 4;
    var atEnd = target.scrollTop + target.clientHeight > target.scrollHeight - 4;
    g.up.style.opacity = atTop ? '.35' : '.92';
    g.down.style.opacity = atEnd ? '.35' : '.92';
  }
  function paint(){
    var menu = findNav();
    if (menu){
      var r = menu.getBoundingClientRect();
      nav.box.style.right = 'auto';
      nav.box.style.left = Math.max(0, r.right - 39) + 'px';
      nav.box.style.top = (r.top + r.height / 2) + 'px';
    }
    show(nav, menu);
    // with the slide out menu open, the page behind it has no buttons of its own
    show(page, document.querySelector('.drawer-overlay') ? null : find());
  }
  function start(){
    page = group('sideScroll', '');
    nav = group('navScroll', 'menu ');
    var css = document.createElement('style');
    css.textContent = '@media print{ #sideScroll, #navScroll{ display:none !important; } }';
    document.head.appendChild(css);
    document.body.appendChild(page.box);
    document.body.appendChild(nav.box);
    var waiting = false;
    function soon(){ if (waiting) return; waiting = true; setTimeout(function(){ waiting = false; paint(); }, 120); }
    document.addEventListener('scroll', soon, true);
    document.addEventListener('click', soon, true);
    window.addEventListener('resize', soon);
    setInterval(function(){ if (!document.hidden) paint(); }, 700);
    paint();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

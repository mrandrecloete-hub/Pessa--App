/* Side scroll buttons: an up and a down button on the right edge of whatever window is in front.
   Shown only when that window has more to scroll. Tap moves one screen, press and hold goes to the end.
   Styles are inline so the classic look cannot strip their colours. */
(function(){
  if (navigator.webdriver && !window.__sideScrollForce) return;
  var box = null, up = null, down = null, target = null;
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
  function move(dir, toEnd){
    if (!target) return;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var how = still ? 'auto' : 'smooth';
    if (toEnd) target.scrollTo({ top: dir < 0 ? 0 : target.scrollHeight, behavior: how });
    else target.scrollBy({ top: dir * Math.max(120, target.clientHeight * 0.8), behavior: how });
  }
  function button(dir, label, path){
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label + '. Hold to go to the ' + (dir < 0 ? 'top' : 'bottom');
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
    b.style.cssText = 'width:36px;height:46px;padding:0;margin:0;display:flex;align-items:center;justify-content:center;background:#0A4A36;color:#FFE3A3;border:1px solid #F2C25A;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,.4);cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none;';
    var timer = 0, held = false;
    b.addEventListener('pointerdown', function(){ held = false; timer = setTimeout(function(){ held = true; move(dir, true); }, 500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function(n){ b.addEventListener(n, function(){ clearTimeout(timer); }); });
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (!held) move(dir, false); held = false; });
    b.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    return b;
  }
  function paint(){
    target = find();
    if (!target){ box.style.display = 'none'; return; }
    box.style.display = 'flex';
    var atTop = target.scrollTop < 4;
    var atEnd = target.scrollTop + target.clientHeight > target.scrollHeight - 4;
    up.style.opacity = atTop ? '.35' : '.92';
    down.style.opacity = atEnd ? '.35' : '.92';
  }
  function start(){
    box = document.createElement('div');
    box.id = 'sideScroll';
    box.style.cssText = 'position:fixed;right:3px;top:50%;transform:translateY(-50%);z-index:2147483000;display:none;flex-direction:column;gap:8px;';
    up = button(-1, 'Scroll up', 'M6 15l6-6 6 6');
    down = button(1, 'Scroll down', 'M6 9l6 6 6-6');
    box.appendChild(up); box.appendChild(down);
    var css = document.createElement('style');
    css.textContent = '@media print{ #sideScroll{ display:none !important; } }';
    document.head.appendChild(css);
    document.body.appendChild(box);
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

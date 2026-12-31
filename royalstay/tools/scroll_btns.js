// Up and down buttons for people with a mouse or trackpad: one pair for the menu, one pair for the page or window that is open now.
// The page pair looks for whatever scrolls in the middle of the screen, so every page, window, till and log in screen gets it without being named here.
// On a computer they stay in view. On a touch screen they show while something moves and then fade, so they never sit on the records.
(function(){
  if(typeof document === 'undefined' || !document.body) return;
  var UP = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';
  var DOWN = UP.replace('M5 15l7-7 7 7', 'M5 9l7 7 7-7');
  var mouse = null; try{ mouse = window.matchMedia('(hover:hover) and (pointer:fine)'); }catch(e){}
  var target = { page:null, nav:null }, seen = 0, wait = 0;
  function zoom(){ var z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')); return z > 0 ? z : 1; }
  function scrolls(el){
    if(!el || el.scrollHeight - el.clientHeight < 24 || el.clientHeight < 120) return false;
    return /auto|scroll/.test(getComputedStyle(el).overflowY);
  }
  function climb(el){
    var small = null;
    for(; el && el !== document.documentElement; el = el.parentElement){
      if(!scrolls(el)) continue;
      if(el.clientHeight * zoom() >= window.innerHeight * 0.45) return el;   // the page itself, not a short list inside it
      if(!small) small = el;
    }
    return small;
  }
  function findPage(){
    var side = document.getElementById('appSidebar'), left = side ? side.getBoundingClientRect().right : 0, w = window.innerWidth, h = window.innerHeight;
    var top = document.elementFromPoint(w / 2, h / 2), over = top && top.closest && top.closest('.overlay,.drawer-overlay');
    if(over) left = 0;
    var spots = [[left + (w - left) / 2, h / 2], [w / 2, h / 2], [left + (w - left) / 2, h * 0.3], [left + (w - left) / 2, h * 0.7]];
    for(var i = 0; i < spots.length; i++){ var t = climb(document.elementFromPoint(spots[i][0], spots[i][1])); if(t && t !== side) return t; }
    return null;
  }
  function findNav(){
    var s = document.getElementById('appSidebar'); if(!s || !scrolls(s)) return null;
    var r = s.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return at && s.contains(at) ? s : null;                                  // not while a window covers the menu
  }
  function make(kind){
    var d = document.createElement('div'); d.id = kind === 'nav' ? 'scrNav' : 'scrPage'; d.className = 'scrb'; d.hidden = true;
    [-1, 1].forEach(function(dir){
      var b = document.createElement('button'), timer = 0, held = false, run = 0; b.type = 'button'; b.innerHTML = dir < 0 ? UP : DOWN; b.setAttribute('data-dir', dir);
      function stop(){ clearTimeout(timer); cancelAnimationFrame(run); timer = run = 0; }
      function roll(){ var t = target[kind]; if(!t){ stop(); return; } t.scrollTo({ top:t.scrollTop + dir * 16, behavior:'instant' }); run = requestAnimationFrame(roll); }
      b.addEventListener('mousedown', function(e){ e.preventDefault(); });   // keeps the cursor in the box the person was typing in
      b.addEventListener('pointerdown', function(e){ held = false; if(e.button) return; stop(); timer = setTimeout(function(){ held = true; roll(); }, 380); });
      ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(function(n){ b.addEventListener(n, stop); });
      b.addEventListener('contextmenu', function(e){ e.preventDefault(); });
      b.addEventListener('click', function(e){
        e.stopPropagation(); stop(); if(held){ held = false; return; }
        var t = target[kind]; if(!t) return; seen = Date.now();
        t.scrollBy({ top:dir * Math.max(120, t.clientHeight * 0.8), behavior:document.documentElement.classList.contains('lite') || document.body.classList.contains('lite') ? 'instant' : 'smooth' });
      });
      d.appendChild(b);
    });
    document.body.appendChild(d); return d;
  }
  var page = make('page'), nav = make('nav');
  function set(el, k, v){ if(el.style[k] !== v) el.style[k] = v; }
  function paint(d, t, isNav){
    var show = !!t && (!mouse || mouse.matches || Date.now() - seen < 2200);
    if(d.hidden === show) d.hidden = !show;
    if(!show) return;
    var z = zoom(), r = t.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, x, y;
    if(isNav){ x = r.left / z + (t.clientWidth - w) / 2; y = Math.min(r.bottom, window.innerHeight) / z - h - 10; }
    else {
      x = r.right / z + 8;                                                    // beside a window when there is room, else on its right edge
      if((x + w + 4) * z > window.innerWidth) x = r.right / z - (t.offsetWidth - t.clientWidth) - w - 1;
      y = (Math.max(r.top, 0) + Math.min(r.bottom, window.innerHeight)) / 2 / z - h / 2;
    }
    set(d, 'left', Math.round(x) + 'px'); set(d, 'top', Math.round(y) + 'px');
    var b = d.children, up = isNav ? tr('Scroll the menu up') : tr('Scroll up'), dn = isNav ? tr('Scroll the menu down') : tr('Scroll down');
    [[b[0], up, t.scrollTop < 2], [b[1], dn, t.scrollTop + t.clientHeight > t.scrollHeight - 2]].forEach(function(a){
      if(a[0].title !== a[1]){ a[0].title = a[1]; a[0].setAttribute('aria-label', a[1]); }
      if(a[0].classList.contains('end') !== a[2]){ a[0].classList.toggle('end', a[2]); a[0].setAttribute('aria-disabled', a[2]); }
    });
  }
  function update(){ wait = 0; if(document.hidden) return; target.page = findPage(); target.nav = findNav(); paint(page, target.page, false); paint(nav, target.nav, true); }
  function soon(){ if(!wait) wait = setTimeout(update, 120); }
  document.addEventListener('scroll', function(){ seen = Date.now(); soon(); }, { capture:true, passive:true });
  window.addEventListener('resize', soon); document.addEventListener('visibilitychange', soon);
  new MutationObserver(function(l){ for(var i = 0; i < l.length; i++) if(!l[i].target.closest || !l[i].target.closest('.scrb')){ soon(); return; } }).observe(document.body, { childList:true, subtree:true });
  setInterval(update, 1000);                                                  // sizes also change without a scroll, such as when a picture loads
  soon();
})();

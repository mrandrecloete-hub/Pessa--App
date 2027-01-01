/* ================================ PESA PRIDE LOOK (2026-12-22) ================================
 * The owner asked to give every page, and the tabs inside the pages, the same consistent Pesa look. The colours and shapes live in the
 * #pridePages style in index.html. This block gives each page the same header as the Finance and HR dashboards. It is the first
 * thing in #content and is put back when a page redraws itself (searching on Sell or Stock). */
var PP_TITLES = { sell:['Point of', 'sale'], stock:['Your', 'stock'], credit:['Customer', 'credit'], invoices:['Your', 'invoices'], reports:['Your', 'reports'], expenses:['Your', 'expenses'],
  till:['Till and', 'cash up'], reconcile:['Money', 'reconciliation'], team:['Your', 'team'] };
var ppWatched = null;
function ppHead(){
  var c = document.getElementById('content'); if(!c) return;
  if(ppWatched !== c){ ppWatched = c; new MutationObserver(ppHead).observe(c, { childList:true }); }
  var t = State.session ? PP_TITLES[State.tab] : null, h = c.querySelector(':scope > #ppHead'), key = t ? State.tab : '';
  if(!t){ if(h) h.remove(); return; }
  if(h && h === c.firstChild && h.getAttribute('data-k') === key) return;
  if(h) h.remove();
  h = document.createElement('div'); h.id = 'ppHead'; h.className = 'pp-hd'; h.setAttribute('data-k', key);
  /* the whole title is translated, then its last word is the light one: "stock" and "sale" mean other things elsewhere */
  var en = t.join(' '), full = tr(en), at = full.lastIndexOf(' '); if(full === en) at = t[0].length;
  h.innerHTML = '<h2>' + esc(full.slice(0, Math.max(0, at))) + ' <span>' + esc(full.slice(at + 1)) + '</span></h2><div class="pp-tag">' + esc(tr('Your Mula, Your Pride')) + '</div>';
  c.insertBefore(h, c.firstChild);
}
document.documentElement.classList.add('pesa-pride');
var _ppRender = render;
render = function(){ var r = _ppRender.apply(this, arguments); try{ ppHead(); }catch(e){} return r; };
/* The round Pesa logo on every page header turns slowly (owner, 2026-12-23: "this logo with round frame must spin slowly"): one turn in 24 seconds, the logo and its gold frame together. Web Animations API on the ::after badge, so it also plays in the simple look. Still for reduced motion and in automated browsers unless window.__spinForce is set. */
var PP_SPIN_SEL = '.pp-hd, .hr-hd, .fx-head', _ppSpinQ = false;
function ppSpinOn(){
  try{ if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; }catch(e){}
  try{ if(navigator.webdriver && !window.__spinForce) return false; }catch(e){}
  return true;
}
function ppSpinAll(){
  _ppSpinQ = false;
  if(!ppSpinOn()) return;
  var els = document.querySelectorAll(PP_SPIN_SEL);
  for(var i = 0; i < els.length; i++){
    var el = els[i]; if(el.__ppSpin || !el.animate) continue;
    try{
      el.__ppSpin = el.animate([{ transform:'translateY(-50%) rotate(0deg)' }, { transform:'translateY(-50%) rotate(360deg)' }], { duration:24000, iterations:Infinity, easing:'linear', pseudoElement:'::after' });
    }catch(e){ el.__ppSpin = true; }
  }
}
function ppSpinQueue(){ if(_ppSpinQ) return; _ppSpinQ = true; (window.requestAnimationFrame || setTimeout)(ppSpinAll); }
try{ new MutationObserver(ppSpinQueue).observe(document.body, { childList:true, subtree:true }); ppSpinQueue(); }catch(e){}
/* The gold wave lines move like waves (owner, 2026-12-23): the lines on the page background and on each page header are now one wave that repeats sideways, and its position (--ppw) glides along slowly, left to right. Same rules as the spinning logo: still for reduced motion and in automated browsers unless window.__spinForce is set. */
try{ if(window.CSS && CSS.registerProperty) CSS.registerProperty({ name:'--ppw', syntax:'<length>', inherits:false, initialValue:'0px' }); }catch(e){}
function ppWaveAll(){
  if(!ppSpinOn()) return;
  var els = document.querySelectorAll('.app, .pp-hd');
  for(var i = 0; i < els.length; i++){
    var el = els[i]; if(el.__ppWave || !el.animate) continue;
    var tile = el.classList.contains('pp-hd') ? 300 : 1680;
    try{ el.__ppWave = el.animate([{ '--ppw':'0px' }, { '--ppw':tile + 'px' }], { duration:tile * 55, iterations:Infinity, easing:'linear' }); }catch(e){ el.__ppWave = true; }
  }
}
try{ new MutationObserver(function(){ (window.requestAnimationFrame || setTimeout)(ppWaveAll); }).observe(document.body, { childList:true, subtree:true }); ppWaveAll(); }catch(e){}

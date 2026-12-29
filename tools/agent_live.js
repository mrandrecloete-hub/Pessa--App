/* Agents at work: as long as Pesa is open the page agents keep working, one after the other, and are seen doing it
 * (owner, 2026-12-27: "i want those agent to be at work at background and front end, be seen in action. These agent are not to stop ever as long as the product is in use").
 * The work is real: each turn runs one smart tool (tools/agent_tools.js) on the shop's own records. It only reads. What it finds shows on the
 * line at the top of the page and on the Agents at work page; the jobs themselves still start with a tap and show Confirm.
 * A change in the records (a sale, new stock, an expense) sends the agents it concerns to the front of the queue at once.
 * The line never shows amounts, because customers can see the screen at the till. */
var AW = { on:false, q:[], round:[], res:{}, log:[], n:0, since:0, now:null, last:null, due:0, busyAt:0, seen:null, ui:null, key:'' };
var AW_STEP = 6000, AW_SHOW = 900;
/* records → the agents that must look again */
var AW_MAP = { sales:['tab-sell', 'forensic', 'tab-stock', 'tab-reports'], products:['tab-stock'], customers:['tab-credit'], expenses:['tab-expenses', 'forensic'], wastage:['wastage'], suppliers:['suppliers'], supplierInvoices:['suppliers', 'forensic'], supplierPayments:['suppliers', 'forensic'], purchaseOrders:['pos'], invoices:['tab-invoices'], tillSessions:['tab-till', 'forensic'], clockLogs:['tab-team'], messages:['inbox'], stockTakes:['stocktake'], branches:['branches'], giftCards:['vouchers'] };
function awMay(){ try{ return smStaff() && agentOn(); }catch(e){ return false; } }
function awJobs(a){ return atFor(a).filter(function(t){ return !t[1].ask; }).map(function(t){ return { a:a, t:t, id:a.key + '|' + t[0] }; }); }
function awFront(key){ var a = paAgents().find(function(x){ return x.key === key; }); if(!a) return; var j = awJobs(a); AW.q = j.concat(AW.q.filter(function(x){ return x.a.key !== key; })).slice(0, 40); }
/* a list is replaced whenever a record in it changes, so comparing the lists is enough and costs nothing */
function awWatch(){
  var first = !AW.seen, s = AW.seen || (AW.seen = {}), hit = {};
  Object.keys(AW_MAP).forEach(function(k){ if(s[k] !== State[k]){ s[k] = State[k]; if(!first) AW_MAP[k].forEach(function(x){ hit[x] = 1; }); } });
  Object.keys(hit).forEach(awFront); if(AW.tabAt && Date.now() - AW.tabAt < 4000) awFront(AW.tabKey); if(Object.keys(hit).length && AW.due > Date.now() + 1200) AW.due = Date.now() + 1200;
}
function awNext(){
  if(AW.q.length) return AW.q.shift();
  if(!AW.round.length) paAgents().filter(function(a){ return a.key !== 'terminal'; }).forEach(function(a){ awJobs(a).forEach(function(j, i){ (AW.round[i] = AW.round[i] || []).push(j); }); });
  if(AW.round.length && Array.isArray(AW.round[0])) AW.round = [].concat.apply([], AW.round);      // one tool of every agent, then the second of every agent, so all of them get a turn quickly
  return AW.round.shift() || null;
}
function awWork(j){
  var t0 = Date.now(), r = null; try{ r = j.t[1](); }catch(e){}
  var ms = Date.now() - t0, was = AW.res[j.id], hot = (r && r.hot) || 0;
  AW.n++; AW.res[j.id] = { a:j.a, name:j.t[0], hot:hot, at:Date.now(), text:r ? r.text + (/:$/.test(r.text) && r.lines[0] ? ' ' + r.lines[0] : '') : '', ok:!!r };
  AW.last = { a:j.a, name:j.t[0], hot:hot, fresh:!!was && hot > was.hot, at:Date.now() }; AW.now = null;
  AW.log.unshift(AW.last); AW.log = AW.log.slice(0, 30);
  AW.due = Date.now() + Math.max(AW_STEP, ms * 60);      // never more than about 2% of the device's time, also in a shop with years of sales
}
function awTick(){
  if(!awMay()){ if(AW.on){ AW.on = false; AW.now = AW.last = null; AW.q = []; AW.round = []; AW.res = {}; AW.log = []; AW.seen = null; awPaint(); } return; }
  var k = String(State.session.userId || ''); if(!AW.on || AW.key !== k){ AW.on = true; AW.key = k; AW.since = Date.now(); AW.n = 0; AW.res = {}; AW.log = []; AW.q = []; AW.round = []; AW.due = Date.now() + 1500; }
  awWatch();
  if(AW.now){ if(Date.now() >= AW.busyAt) awWork(AW.now); }
  else if(Date.now() >= AW.due){ AW.now = awNext(); AW.busyAt = Date.now() + (document.hidden ? 0 : AW_SHOW); if(!AW.now) AW.due = Date.now() + AW_STEP; }
  awPaint();
}
function awHotList(){ var had = {}; return Object.keys(AW.res).map(function(k){ return AW.res[k]; }).filter(function(r){ if(!(r.hot > 0) || had[r.name]) return false; had[r.name] = 1; return true; }); }      // agents that share a tool say it once
/* the agent's name in the language of the app */
function awName(a){ if(currentLangCode() === 'en') return a.name; var n = a.name.replace(/ agent$/, ''), t = tr(n); return (t !== n ? t : tr(a.page)) + ' ' + tr('agent'); }
function awSaid(x){ return x.hot ? x.hot + ' ' + tr(x.hot === 1 ? 'thing needs you' : 'things need you') : tr('all good'); }
/* the line at the top of every page */
function awPaint(){
  if(document.hidden) return;
  var c = document.getElementById('content'), el = document.getElementById('awLine');
  if(!AW.on || !c || !c.parentNode){ if(el) el.remove(); return; }
  if(!el){
    if(!document.getElementById('awCss')){ var st = document.createElement('style'); st.id = 'awCss'; st.textContent = AW_CSS; document.head.appendChild(st); }
    el = document.createElement('button'); el.type = 'button'; el.id = 'awLine'; el.innerHTML = '<i></i><u><b></b><span></span></u><em></em>';
    el.addEventListener('click', awOpen);
  }
  var hd = c.querySelector(':scope > #ppHead');      // the page's own header stays first, the line comes under it
  if(hd ? hd.nextSibling !== el : c.firstChild !== el) c.insertBefore(el, hd ? hd.nextSibling : c.firstChild);
  var x = AW.now ? { a:AW.now.a, name:AW.now.t[0] } : AW.last, hot = awHotList().length;
  var h = x ? awName(x.a) : tr('Your agents'), s = !x ? tr('are starting') : AW.now ? tr('is checking') + ': ' + tr(x.name) : tr(x.name) + ': ' + awSaid(x), e = hot ? String(hot) : '';
  var put = function(q, v){ var n = el.querySelector(q); if(n.textContent !== v) n.textContent = v; };
  put('b', h); put('span', s); put('em', e); el.classList.toggle('busy', !!AW.now); el.classList.toggle('hot', !AW.now && !!(x && x.hot)); el.setAttribute('aria-label', tr('Agents at work'));
  if(AW.ui && AW.ui.isConnected) awBoard();
}
var AW_CSS = '#awLine{display:flex;align-items:center;gap:8px;width:100%;margin:0 0 10px;position:relative;z-index:2;padding:5px 14px;border-radius:16px;border:1px solid rgba(43,234,159,.45);background:linear-gradient(90deg,#0B5A43,#07382B);color:#DDF7EC;font:inherit;font-size:12.5px;line-height:1.3;text-align:left;cursor:pointer;min-height:50px;box-sizing:border-box;}' +
  '#awLine i{flex:none;width:8px;height:8px;border-radius:50%;background:#2BEA9F;animation:awP 2.4s ease-in-out infinite;}#awLine.busy i{animation-duration:.8s;}#awLine.hot i{background:#F2C25A;}' +
  '#awLine u{flex:1;min-width:0;text-decoration:none;}#awLine b{display:block;color:#F2C25A;font-weight:600;}#awLine span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}#awLine em{flex:none;font-style:normal;font-weight:700;color:#052A21;background:#F2C25A;border-radius:999px;padding:1px 8px;}#awLine em:empty{display:none;}' +
  '.aw-row .aw-d{flex:none;width:9px;height:9px;border-radius:50%;background:#2BEA9F;margin-right:10px;}.aw-row.now .aw-d{animation:awP .8s infinite;}.aw-row.hot .aw-d{background:#F2C25A;}' +
  /* Home on a phone or tablet runs up behind the top bar and keeps its own room for it: the line goes under the bar, in that room. Only styling, nothing is measured */
  '@media (max-width:1023px){.app.dash-bg #awLine{width:calc(100% - 28px);margin:calc(var(--tb-h,76px) + env(safe-area-inset-top,0px) + 10px) 14px calc(4px - var(--tb-h,76px) - env(safe-area-inset-top,0px));}}' +
  '@keyframes awP{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.35;transform:scale(.7);}}@media (prefers-reduced-motion:reduce){#awLine i,.aw-row.now .aw-d{animation:none;}}@media print{#awLine{display:none;}}';
function awAgo(t){ var s = Math.round((Date.now() - t) / 1000); return s < 60 ? s + ' ' + tr('seconds ago') : Math.round(s / 60) + ' ' + tr('minutes ago'); }
/* the page where all of them are seen working */
function awOpen(){
  try{ agDockClose(); }catch(e){}
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(tr('Agents at work')) + '</h2></div><div class="banner" id="awSum" style="display:block;"></div><div class="section-title">' + esc(tr('Needs you')) + '</div><div class="rowlist" id="awHot"></div><div class="section-title">' + esc(tr('All agents')) + '</div><div class="rowlist" id="awAll"></div><div class="section-title">' + esc(tr('Just done')) + '</div><div class="rowlist" id="awLog"></div>');
  AW.ui = ov; awBoard();
  ov.addEventListener('click', function(ev){ var b = ev.target.closest('[data-aw]'); if(!b) return; var say = b.getAttribute('data-aw'), a = paAgent(b.getAttribute('data-aw-a')); closeModal(); if(a) paOpen(a); if(a && !say) agMenuShow(a); else agDockSay(say); });
}
function agMenuShow(a){ agDockShow(atMenu(a), ''); }
function awBoard(){
  var ov = AW.ui, set = function(id, h){ var e = ov.querySelector(id); if(e && e._h !== h){ e._h = h; e.innerHTML = h; } }, hot = awHotList().sort(function(x, y){ return y.hot - x.hot; }), row = function(cls, aid, say, t, s, r){ return '<div class="row aw-row ' + cls + '" data-aw="' + esc(say) + '" data-aw-a="' + esc(aid) + '" style="cursor:pointer;"><span class="aw-d"></span><div class="main"><div class="title">' + esc(t) + '</div><div class="sub">' + esc(s) + '</div></div>' + (r ? '<div class="right num">' + esc(r) + '</div>' : '') + '</div>'; };
  set('#awSum', esc(AW.n + ' ' + tr('checks done since you opened Pesa. They keep working as long as Pesa is open. They only look and prepare: every job still waits for your Confirm.')));
  set('#awHot', hot.length ? hot.map(function(r){ return row('hot', r.a.id, r.name, tr(r.name), awName(r.a) + ': ' + r.text.slice(0, 120), String(r.hot)); }).join('') : '<div class="empty"><div class="s">' + esc(tr('Nothing needs you right now.')) + '</div></div>');
  set('#awAll', paAgents().filter(function(a){ return awJobs(a).length && a.key !== 'terminal'; }).map(function(a){
    var l = awJobs(a).map(function(j){ return AW.res[j.id]; }).filter(Boolean), last = l.reduce(function(m, r){ return Math.max(m, r.at); }, 0), now = AW.now && AW.now.a === a, n = l.reduce(function(m, r){ return m + (r.hot ? 1 : 0); }, 0);
    return row(now ? 'now' : n ? 'hot' : '', a.id, '', awName(a), now ? tr('is checking') + ': ' + tr(AW.now.t[0]) : last ? tr('Last check') + ' ' + awAgo(last) + ' \u00b7 ' + l.length + ' / ' + awJobs(a).length : tr('Next in line'), n ? String(n) : ''); }).join(''));
  set('#awLog', AW.log.slice(0, 8).map(function(x){ return '<div class="row"><div class="main"><div class="title">' + esc(awName(x.a) + ': ' + tr(x.name)) + '</div><div class="sub">' + esc(awSaid(x)) + '</div></div><div class="right num">' + esc(fmtClock(new Date(x.at).toISOString())) + '</div></div>'; }).join(''));
}
(function(){
  if(typeof agentParse === 'function'){ var ap = agentParse; agentParse = function(raw){ var q = paLow(raw).replace(/[?!.]+$/, ''); if(awMay() && /^(?:(?:show|open) (?:me )?)?(?:the |my |all )?agents (?:at work|working|live)$|^are (?:the |my |all )?agents (?:working|busy|alive|active|awake)$/.test(q)){ var run = function(){ awOpen(); }; run._paSelf = true; return { text:tr('Yes. Your agents are at work.') + ' ' + AW.n + ' ' + tr('checks done so far.'), run:run }; } return ap.apply(this, arguments); }; }
  /* put back at once when the page is drawn again, so nothing jumps */
  if(typeof render === 'function'){ var rd = render; render = function(){ var out = rd.apply(this, arguments); try{ awPaint(); }catch(e){} return out; }; }
  /* the page you open gets its agent first */
  if(typeof setTab === 'function'){ var st = setTab; setTab = function(tab){ var out = st.apply(this, arguments); try{ if(AW.on){ awFront('tab-' + tab); AW.tabKey = 'tab-' + tab; AW.tabAt = Date.now(); AW.due = Date.now() + 1500; AW.busyAt = Math.max(AW.busyAt, AW.due); } }catch(e){} return out; }; }      // nobody works while you are still changing pages
  setInterval(function(){ try{ awTick(); }catch(e){ AW.now = null; AW.due = Date.now() + AW_STEP; } }, 500);      // an error in one check never stops the others
  document.addEventListener('visibilitychange', function(){ if(!document.hidden){ AW.due = 0; try{ awTick(); }catch(e){} } });
})();

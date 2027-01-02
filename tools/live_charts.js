/* ============================== LIVE CHARTS ==============================
   The owner asked on 2026-12-18 for every dashboard graph to be alive: grow in when the page opens, and move to the new
   figures whenever a sale, payment, stock change, purchase, wastage entry or till closing is saved.
   How it works:
   - The graphs are still drawn by renderDashboard (app.js) and the Finance dashboard (tools/smart_dash.js) from the saved
     records only. Every moving part carries its real final figure in data attributes (data-lcn counters, data-lcb bars,
     data-lcw widths, data-lca doughnut arcs, data-lcp lines, data-lcr line reveals, data-lcf points, data-lcc rings,
     data-lcx a short highlight on today's bar when it grows). Nothing here makes up a figure: it only moves from the
     figure shown before to the figure now in the records, and always ends on the exact text the page drew.
   - Live updates use the app's own record listeners: each saved change already calls renderSoon(), render() calls
     lcAfterRender(), and the engine compares with the figures it showed last. The Finance page, which is a sheet, is
     refreshed in place when its records change (lcFinLive).
   - Pesa runs in the simple look (html.lite), which switches CSS animations and blur off. This engine moves the charts
     with requestAnimationFrame instead, only on these graphs, and never blurs. It stays still when the device asks
     for reduced motion, on weak devices unless switched on, when switched off in Text size and contrast, and in
     automated test browsers unless window.__lcForce is set. */
var LC = { prev:{}, tab:null, fxAt:0, jobs:[], raf:0, fin:null };
var LC_KEY = 'pesa_chart_motion';
function lcPref(){ try{ return localStorage.getItem(LC_KEY); }catch(e){ return null; } }
function lcReduced(){ try{ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function lcWeak(){ try{ return !!((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)); }catch(e){ return false; } }
function lcMotion(){
  if(lcReduced()) return false;
  try{ if(navigator.webdriver && !window.__lcForce) return false; }catch(e){}
  var p = lcPref(); if(p === 'off') return false; if(p === 'on') return true;
  return !lcWeak();
}
function lcStyle(){
  if(document.getElementById('lcStyle')) return;
  var st = document.createElement('style'); st.id = 'lcStyle';
  st.textContent = '.lc-tip{position:absolute;z-index:6;pointer-events:none;transform:translate(-50%,-100%);margin-top:-8px;padding:6px 9px;border-radius:10px;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap;color:#F6FFFA;background:rgba(3,30,23,.95);border:1px solid rgba(124,240,196,.5);box-shadow:0 8px 18px -8px rgba(0,0,0,.7),0 0 12px -4px rgba(43,255,176,.6);}' +
    '.lc-tip[hidden]{display:none;}';
  document.head.appendChild(st);
}
function lcHas(k){ return Object.prototype.hasOwnProperty.call(LC.prev, k); }
function lcForget(prefix){ Object.keys(LC.prev).forEach(function(k){ if(k.indexOf(prefix) === 0) delete LC.prev[k]; }); }
function lcEase(t){ return 1 - Math.pow(1 - t, 3); }
/* one animation frame loop for every moving part; a step gets 0 straight away so the old picture shows before paint */
function lcAdd(dur, delay, step){
  try{ step(0); }catch(e){ return; }
  LC.jobs.push({ t0:0, dur:dur, delay:delay || 0, step:step });
  if(!LC.raf) LC.raf = requestAnimationFrame(lcTick);
}
function lcTick(now){
  LC.raf = 0;
  var keep = [];
  LC.jobs.forEach(function(j){
    if(!j.t0) j.t0 = now;
    var t = (now - j.t0 - j.delay) / j.dur;
    if(t < 0){ keep.push(j); return; }
    if(t >= 1){ try{ j.step(1); }catch(e){} return; }
    try{ j.step(lcEase(t)); keep.push(j); }catch(e){}
  });
  LC.jobs = keep;
  if(keep.length) LC.raf = requestAnimationFrame(lcTick);
}
function lcFmt(v, f){
  if(f === 'm') return fmtMoney(v);
  if(f === 'p') return Math.round(v) + '%';
  if(f === 's') return (v < 0 ? '-' : '') + sdFxShort(Math.abs(v));
  if(f === 'p1') return (Math.round(v * 10) / 10) + '%';
  return String(Math.round(v));
}
function lcNum(el, a){ var v = parseFloat(el.getAttribute(a)); return isFinite(v) ? v : 0; }
/* the moving parts of a page. A report graph runs by itself when it comes into view (lcFind), so a whole page leaves those out */
function lcParts(root, sel){
  var own = root.classList && root.classList.contains('pchart');
  return Array.prototype.filter.call(root.querySelectorAll(sel), function(e){ return own || !e.closest('.pchart'); });
}
function lcRun(root){
  if(!root) return;
  lcStyle();
  var anim = lcMotion();
  // points that show as a line reaches them: only when that line is drawn in for the first time (keyed like the reveal)
  lcParts(root, '[data-lcf]').forEach(function(el){
    if(!anim || lcHas(el.getAttribute('data-lcf'))) return;
    lcAdd(380, lcNum(el, 'data-d'), function(e){ el.style.opacity = e >= 1 ? '' : String(e); });
  });
  // a line drawn in from left to right when it first appears (a clip rectangle that widens)
  lcParts(root, '[data-lcr]').forEach(function(el){
    var k = el.getAttribute('data-lcr'), w = lcNum(el, 'data-w'), had = lcHas(k);
    LC.prev[k] = 1;
    if(!anim || had) return;
    lcAdd(1000, lcNum(el, 'data-d'), function(e){ el.setAttribute('width', (w * e).toFixed(2)); });
  });
  // counting figures: from the figure shown before (or nothing, the first time) to the real figure, ending on the page's own text
  lcParts(root, '[data-lcn]').forEach(function(el){
    var k = el.getAttribute('data-lcn'), to = lcNum(el, 'data-v'), f = el.getAttribute('data-f') || 'i', had = lcHas(k), from = had ? LC.prev[k] : 0, txt = el.textContent;
    LC.prev[k] = to;
    if(!anim || Math.abs(from - to) < 0.005) return;
    lcAdd(had ? 650 : 900, 0, function(e){ el.textContent = e >= 1 ? txt : lcFmt(from + (to - from) * e, f); });
  });
  // bars that grow up from the bottom line
  lcParts(root, '[data-lcb]').forEach(function(el){
    var k = el.getAttribute('data-lcb'), base = lcNum(el, 'data-base'), h = lcNum(el, 'height'), had = lcHas(k), from = had ? LC.prev[k] : 0;
    LC.prev[k] = h;
    if(!anim || Math.abs(from - h) < 0.01) return;
    lcAdd(had ? 650 : 750, had ? 0 : lcNum(el, 'data-i') * 16, function(e){ var v = from + (h - from) * e; el.setAttribute('height', v.toFixed(2)); el.setAttribute('y', (el.hasAttribute('data-dn') ? base : base - v).toFixed(2)); });
  });
  // any shape that moves to its new place: the attribute named in data-a goes from the picture shown before (or from data-z, the flat start) to this one
  lcParts(root, '[data-lcm]').forEach(function(el){
    var k = el.getAttribute('data-lcm'), a = el.getAttribute('data-a'), to = el.getAttribute(a) || '', had = lcHas(k), from = had ? LC.prev[k] : el.getAttribute('data-z');
    LC.prev[k] = to;
    if(!anim || from == null || from === to) return;
    var re = /-?\d+(?:\.\d+)?/g, x = String(from).match(re) || [], y = to.match(re) || [];
    if(x.length !== y.length) return;
    lcAdd(had ? 650 : 900, had ? 0 : lcNum(el, 'data-i') * 16, function(e){ var i = 0; el.setAttribute(a, e >= 1 ? to : to.replace(re, function(){ var v = +x[i] + (+y[i] - +x[i]) * e; i++; return v.toFixed(2); })); });
  });
  // bars that widen (risk bars, top sellers, progress)
  lcParts(root, '[data-lcw]').forEach(function(el){
    var k = el.getAttribute('data-lcw'), to = lcNum(el, 'data-v'), had = lcHas(k), from = had ? LC.prev[k] : 0;
    LC.prev[k] = to;
    if(!anim || Math.abs(from - to) < 0.05) return;
    lcAdd(had ? 650 : 900, 0, function(e){ el.style.width = (from + (to - from) * e).toFixed(2) + '%'; });
  });
  // doughnut arcs: each part grows from the top of the ring or slides to its new share
  lcParts(root, '[data-lca]').forEach(function(el){
    var k = el.getAttribute('data-lca'), len = lcNum(el, 'data-len'), off = lcNum(el, 'data-off'), had = lcHas(k), p = had ? LC.prev[k] : { l:0, o:25 };
    LC.prev[k] = { l:len, o:off };
    if(!anim || (Math.abs(p.l - len) < 0.01 && Math.abs(p.o - off) < 0.01)) return;
    lcAdd(had ? 700 : 1000, 0, function(e){
      var l = p.l + (len - p.l) * e, o = p.o + (off - p.o) * e;
      el.setAttribute('stroke-dasharray', l.toFixed(2) + ' ' + (100 - l).toFixed(2)); el.setAttribute('stroke-dashoffset', o.toFixed(2));
    });
  });
  // a conic ring (the Finance margin)
  lcParts(root, '[data-lcc]').forEach(function(el){
    var k = el.getAttribute('data-lcc'), to = lcNum(el, 'data-v'), had = lcHas(k), from = had ? LC.prev[k] : 0;
    LC.prev[k] = to;
    if(!anim || Math.abs(from - to) < 0.05) return;
    lcAdd(900, 0, function(e){ el.style.background = 'conic-gradient(#3BF0B0 ' + (from + (to - from) * e).toFixed(2) + '%,rgba(255,255,255,.18) 0)'; });
  });
  // a line that moves its points to the new figures (the sales trend line)
  lcParts(root, '[data-lcp]').forEach(function(el){
    var k = el.getAttribute('data-lcp'), pts = String(el.getAttribute('data-pts') || '').split(' ').map(function(s){ var a = s.split(','); return [+a[0], +a[1]]; }), had = lcHas(k), old = had ? LC.prev[k] : null;
    LC.prev[k] = pts;
    if(!anim || !old || old.length !== pts.length) return;
    if(!pts.some(function(q, i){ return Math.abs(q[1] - old[i][1]) > 0.01; })) return;
    lcAdd(650, 0, function(e){ el.setAttribute('d', 'M' + pts.map(function(q, i){ return q[0].toFixed(2) + ',' + (old[i][1] + (q[1] - old[i][1]) * e).toFixed(2); }).join(' L')); });
  });
  // a short highlight on today's bar when today's takings go up (one gentle pulse, never a repeating flash)
  lcParts(root, '[data-lcx]').forEach(function(el){
    var k = el.getAttribute('data-lcx'), v = lcNum(el, 'data-v'), had = lcHas(k), from = had ? LC.prev[k] : null;
    LC.prev[k] = v;
    if(!anim || from == null || v <= from + 0.004) return;
    lcAdd(900, 600, function(e){ el.setAttribute('opacity', (0.7 * Math.sin(Math.PI * e)).toFixed(3)); });
  });
}
/* tooltips: tap (or point at) a bar or a day to see its own figure */
function lcTipWire(host){
  if(!host || host._lcTip) return;
  host._lcTip = 1;
  var sel = null;
  function show(t){
    var box = t.closest('.lc-tipbox, .fx-plot'); if(!box) return;
    var tip = null; for(var i = 0; i < box.children.length; i++) if(box.children[i].className === 'lc-tip') tip = box.children[i];
    if(!tip){ tip = document.createElement('div'); tip.className = 'lc-tip'; tip.setAttribute('role', 'status'); box.appendChild(tip); }
    tip.textContent = t.getAttribute('data-tip'); tip.hidden = false;
    var br = box.getBoundingClientRect(), r = t.getBoundingClientRect();
    var x = r.left + r.width / 2 - br.left, y = t.hasAttribute('data-tipy') ? br.height * lcNum(t, 'data-tipy') / 100 : r.top - br.top;
    var half = Math.min(br.width / 2, (tip.offsetWidth || 140) / 2 + 2);
    tip.style.left = Math.max(half, Math.min(br.width - half, x)).toFixed(1) + 'px'; tip.style.top = Math.max(0, y).toFixed(1) + 'px';
    if(sel && sel !== t && sel.isConnected){ sel.removeAttribute('stroke'); sel.removeAttribute('stroke-width'); }
    if(t.tagName && t.tagName.toLowerCase() === 'rect'){ t.setAttribute('stroke', '#FFFFFF'); t.setAttribute('stroke-width', '1.5'); t.setAttribute('vector-effect', 'non-scaling-stroke'); }
    sel = t;
  }
  function hide(){
    host.querySelectorAll('.lc-tip').forEach(function(x){ x.hidden = true; });
    if(sel && sel.isConnected){ sel.removeAttribute('stroke'); sel.removeAttribute('stroke-width'); } sel = null;
  }
  host.addEventListener('pointerover', function(e){ if(e.pointerType === 'touch') return; var t = e.target.closest && e.target.closest('[data-tip]'); if(t && host.contains(t)) show(t); });
  host.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-tip]'); if(t && host.contains(t)) show(t); else hide(); });
  host.addEventListener('pointerleave', function(e){ if(e.pointerType !== 'touch') hide(); });
}
/* ---- the records behind a part of a chart ---- */
function lcListSheet(title, sub, items, empty){
  var more = items.length > 300 ? items.length - 300 : 0;
  var html = '<div class="sheet-head"><h2>' + esc(title) + '</h2></div>' + (sub ? '<div class="banner" style="display:block;">' + sub + '</div>' : '') +
    (items.length ? '<div class="rowlist">' + items.slice(0, 300).map(function(x, i){
      return '<div class="row" data-lcgo="' + i + '" style="cursor:pointer;"><div class="main"><div class="title">' + esc(x.t) + '</div>' + (x.s ? '<div class="sub">' + esc(x.s) + '</div>' : '') + '</div><div class="trail"><div class="amt num">' + esc(x.v || '') + '</div></div></div>'; }).join('') + '</div>' +
      (more ? '<div class="dg-sub" style="margin-top:8px;">' + esc(tr('and') + ' ' + more + ' ' + tr('more')) + '</div>' : '')
    : '<div class="card pad" style="color:var(--text-muted);font-size:13px;">' + esc(empty || tr('Nothing to show.')) + '</div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="lcClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#lcClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-lcgo]').forEach(function(r){ r.addEventListener('click', function(){ var x = items[+r.getAttribute('data-lcgo')]; if(x && x.go){ closeModal(); x.go(); } }); });
  return ov;
}
var LC_PAY = { cash:'Cash', card:'Card', wallet:'Mobile wallet', credit:'Credit', other:'Other' };
/* this month's sales paid (partly) by one method; the total is the same figure the ring shows */
function lcPayList(method){
  var mo = startOfMonth(new Date()).getTime(), rows = [], tot = 0;
  dgSalesList().forEach(function(s){
    if(tms(s.createdAt) < mo) return;
    var amt = 0;
    salePayParts(s).forEach(function(q){ var m = LC_PAY[q.method] && q.method !== 'other' ? q.method : 'other'; if(m === method) amt += q.amount; });
    if(Math.abs(amt) < 0.005) return;
    tot += amt;
    var n = saleUnits(s.items);
    rows.push({ t:fmtDateTime(s.createdAt), s:n + ' ' + (n === 1 ? tr('item') : tr('items')) + (Math.abs(amt - s.total) > 0.005 ? ' · ' + tr('Split payment') + ', ' + tr('sale total') + ' ' + fmtMoney(s.total) : '') + (s.customerName ? ' · ' + s.customerName : ''), v:fmtMoney(amt), go:function(){ openSaleDetailSheet(s.id); } });
  });
  lcListSheet(tr(LC_PAY[method] || method) + ': ' + tr('this month'), esc(rows.length + ' ' + (rows.length === 1 ? tr('sale') : tr('sales')) + ', ' + tr('total') + ' ' + fmtMoney(tot) + '. ' + tr('Tap a sale to open it.')), rows, tr('No sales paid this way this month.'));
}
function lcProductRow(p){
  var q = Number(p.stockQty);
  return { t:p.name || tr('Product'), s:(q <= 0 ? tr('Out of stock') : tr('Low level') + ' ' + dgLowOf(p)) + (p.category ? ' · ' + p.category : ''), v:q + ' ' + (p.unit || tr('left')), go:function(){ openProductSheet(p); } };
}
function lcStockList(kind){
  var g = dgStockGroups(), list = kind === 'short' ? g.out.concat(g.low) : (g[kind] || []);
  var name = { good:'Healthy stock', low:'Running low', out:'Out of stock', short:'Low or out of stock' }[kind] || 'Stock';
  lcListSheet(tr(name), esc(list.length + ' ' + (list.length === 1 ? tr('product') : tr('products')) + '. ' + tr('Tap a product to open it, then restock or change its low level.')), list.map(lcProductRow), tr('No products in this group.'));
}
function lcRiskGo(key){
  if(key === 'forensic') return openForensicSheet('');
  if(key === 'stock') return lcStockList('short');
  if(key === 'expiry'){
    var ex = btExpiryList();
    return lcListSheet(tr('Expired or expiring stock'), esc(ex.length + ' ' + tr('products') + '. ' + tr('Sell the oldest first, or record what can no longer be sold as wastage.')), ex.map(function(x){
      return { t:x.p.name, s:x.days < 0 ? tr('Expired') + ' ' + (-x.days) + ' ' + tr('days ago') : x.days === 0 ? tr('Expires today') : tr('Expires in') + ' ' + x.days + ' ' + tr('days'), v:(Number(x.p.stockQty) || 0) + ' ' + (x.p.unit || tr('left')), go:function(){ openProductSheet(x.p); } }; }), tr('Nothing expired or close to expiry.'));
  }
  if(key === 'credit'){
    var lc = lateCustomers();
    return lcListSheet(tr('Late customer credit'), esc(lc.length + ' ' + tr('customers') + '. ' + tr('Tap a customer to record a payment or send a reminder.')), lc.map(function(c){
      return { t:c.name, s:c.phone || '', v:fmtMoney(c.balance), go:function(){ openCustomerSheet(c); } }; }), tr('No late customers.'));
  }
  if(key === 'till') return setTab('till');
  if(key === 'waste') return openWastageSheet();
  if(key === 'cost') return setTab('expenses');
}
function lcDashWire(c){
  function on(sel, fn){ c.querySelectorAll(sel).forEach(function(el){
    if(el._lcw) return; el._lcw = 1;   // one listener per element, however often the page redraws
    el.addEventListener('click', function(e){ e.stopPropagation(); fn(el); });
    if(el.getAttribute('role') === 'button') el.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); fn(el); } });
  }); }
  on('[data-dgpay]', function(el){ lcPayList(el.getAttribute('data-dgpay')); });
  on('[data-dgstk]', function(el){ lcStockList(el.getAttribute('data-dgstk')); });
  on('[data-riskgo]', function(el){ lcRiskGo(el.getAttribute('data-riskgo')); });
  c.querySelectorAll('.lc-tipbox').forEach(lcTipWire);
}
/* ---- the Finance dashboard: grows in when it opens, counts between periods, and follows new records while open ---- */
function lcFinSheet(){ var s = document.querySelector('.overlay .sheet.fx-dash'); return s && s.isConnected ? s : null; }
function lcFinParts(){
  var p = dpPeriod(), f = dpFinSummary(p.from, p.to), fp = sdFxPrev(p), prev = dpFinSummary(fp.from, fp.to);
  return { k:sdFxKpisHtml(f, prev, sdFxSeries(p.from, p.to)), n:dpPlNoteHtml(f), m:sdFxMoneyHtml(f), a:sdFxActInner(DP.act || 7) };
}
function lcFinRefs(){ return [State.sales, State.expenses, State.customers, State.supplierInvoices, State.supplierPayments, State.wastage, State.invoices, State.payRuns]; }
function lcFinOpened(){
  var sh = lcFinSheet(); if(!sh) return;
  if(Date.now() - LC.fxAt > 4000) lcForget('f:');   // a fresh visit grows in; a change of period counts from the last figures
  LC.fxAt = Date.now();
  try{ var P = lcFinParts(); sh._lcSig = P.k + P.m + P.a; LC.fin = lcFinRefs(); }catch(e){}
  lcRun(sh);
  lcTipWire(sh.querySelector('#fxAct'));
}
function lcFinLive(){
  var sh = lcFinSheet(); if(!sh || !sh._lcSig) return;
  var refs = lcFinRefs();
  if(LC.fin && refs.every(function(r, i){ return r === LC.fin[i]; })) return;   // none of its records changed
  LC.fin = refs;
  var P = lcFinParts(), sig = P.k + P.m + P.a;
  if(sig === sh._lcSig) return;
  sh._lcSig = sig; LC.fxAt = Date.now();
  var k = sh.querySelector('.fx-kpis'); if(k) k.outerHTML = P.k;
  var pn = sh.querySelector('.fx-pnote'); if(pn) pn.outerHTML = P.n;
  var cf = sh.querySelector('#fdCashFlow'), card = cf && cf.closest('.fx-card');
  if(card){ card.outerHTML = P.m; var nb = sh.querySelector('#fdCashFlow'); if(nb) nb.addEventListener('click', function(){ closeModal(); openCashFlowSheet(); }); }
  var a = sh.querySelector('#fxAct'); if(a) a.innerHTML = P.a;
  var pc = sh.querySelector('.pchart-all'), dp = dpPeriod(); if(pc) pc.outerHTML = pchAllHtml(dpFinSummary(dp.from, dp.to).cats, dp.from + ' ' + tr('to') + ' ' + dp.to, 'f:p:');
  lcRun(sh);
}
/* runs after every redraw of the page */
function lcAfterRender(){
  if(State.tab !== LC.tab){ lcForget('d:'); lcForget('r:'); lcForget('x:' + State.tab + ':'); LC.tab = State.tab; }   // coming back to the dashboard grows it in again
  if(State.tab === 'dashboard'){
    var c = document.getElementById('content');
    if(c && c.querySelector('[data-lcn]')){ lcRun(c); lcDashWire(c); }
  }
  try{ lcFinLive(); }catch(e){}
}
/* the switch, in Text size and contrast (it only changes this device) */
function lcSwitchHtml(){
  var red = lcReduced(), on = lcMotion() || (!red && lcPref() !== 'off');
  return '<label style="display:flex;gap:10px;align-items:center;margin:12px 0 4px;font-weight:600;"><input type="checkbox" id="uiLc" ' + (on ? 'checked' : '') + (red ? ' disabled' : '') + ' style="width:20px;height:20px;"> ' + tr('Moving charts on every page') + '</label>' +
    '<div style="font-size:12px;color:var(--text-muted);margin:0 0 12px 30px;line-height:1.5;">' + tr(red ? 'This device asks for less motion, so the charts stay still.' : 'Charts grow in and move to the new figures after each sale, payment or stock change. Switch this off on a slow computer.') + '</div>';
}
function lcSwitchWire(ov){
  var c = ov.querySelector('#uiLc');
  if(c) c.addEventListener('change', function(){ try{ localStorage.setItem(LC_KEY, c.checked ? 'on' : 'off'); }catch(e){} toast(tr('Settings saved')); });
}
/* hooks: after the Finance page opens, and after its 7D, 30D and 90D tabs redraw the activity chart */
openFinanceDept = (function(orig){ return function(){ var r = orig.apply(this, arguments); try{ lcFinOpened(); }catch(e){} return r; }; })(openFinanceDept);
sdFxWire = (function(orig){ return function(ov){
  orig(ov);
  ov.querySelectorAll('[data-fxr]').forEach(function(b){ b.addEventListener('click', function(){
    var sh = lcFinSheet(), a = ov.querySelector('#fxAct'); if(!a) return;
    lcForget('f:act:'); lcRun(a);
    if(sh && sh._lcSig){ try{ var P = lcFinParts(); sh._lcSig = P.k + P.m + P.a; }catch(e){} }
  }); });
}; })(sdFxWire);

/* ambient life: every few seconds the lines on the open Finance, Accounting or HR page draw themselves again and the figures
   breathe, so the graphs keep moving between records. Same gates as the rest (reduced motion, the switch, weak devices). */
function lcAmbient(){
  try{
    if(!lcMotion() || document.hidden) return;
    var sh = document.querySelector('.overlay .sheet') || document.getElementById('content'); if(!sh) return;
    lcWave(sh);
    sh.querySelectorAll('[data-lcr]').forEach(function(el, i){
      var w = lcNum(el, 'data-w'); if(!w) return;
      lcAdd(1500, i * 90, function(e){ el.setAttribute('width', (w * e).toFixed(2)); });
    });
    sh.querySelectorAll('[data-lcf]').forEach(function(el){
      lcAdd(450, 200 + lcNum(el, 'data-d') * 1.6, function(e){ el.style.opacity = e >= 1 ? '' : String(e); });
    });
    sh.querySelectorAll('.fx-kpis [data-lcn]').forEach(function(el){
      var to = lcNum(el, 'data-v'), f = el.getAttribute('data-f') || 'i', txt = el.textContent;
      if(!to) return;
      lcAdd(1100, 0, function(e){ el.textContent = e >= 1 ? txt : lcFmt(to * (0.9 + 0.1 * e), f); });
    });
  }catch(e){}
}
setInterval(lcAmbient, 7000);

/* ---- every graph on every page (owner, 2026-12-22: "make sure all graphs are alive") ----
   Graphs are found by themselves when a page or sheet is drawn, so a new page needs nothing extra: report graphs (.pchart) and any bar
   in LC_AUTO that has its length as a percentage in its style. A graph lower down the page waits and grows in when it is scrolled to.
   A page that redraws with new records moves from the old figure to the new one. Same gates as the rest (lcMotion). */
var LC_AUTO = '.lc-auto,.rc-bar>b,.gbar>i,.me-week>i,.bfill,.rf-bar>i,.pos-bar>i,.lesson-progressbar>.fill,.lc-cols>div';
var lcEye = null;
function lcBarRun(el, k){
  var side = /(^|;)\s*height:\s*[\d.]+%/.test(el.getAttribute('style') || '') && !/(^|;)\s*width:/.test(el.getAttribute('style') || '') ? 'height' : 'width';
  var to = parseFloat(el.style[side]), had = lcHas(k), from = had ? LC.prev[k] : 0;
  if(!isFinite(to)) return;
  LC.prev[k] = to;
  if(Math.abs(from - to) < 0.05) return;
  lcAdd(had ? 650 : 900, had ? 0 : (el._lcI || 0) * 18, function(e){ el.style[side] = (e >= 1 ? to : from + (to - from) * e) + '%'; });
}
function lcSeen(el){ var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < (window.innerHeight || 0) && r.right > 0; }
function lcGo(el){ try{ if(el._lcKey) lcBarRun(el, el._lcKey); else lcRun(el); }catch(e){} }
function lcFind(host){
  var list = [], sheet = host.id === 'modalRoot' ? host.querySelector('.sheet') : null, head = sheet && sheet.querySelector('h2');
  if(host.id === 'modalRoot' && !sheet){ lcForget('x:s:'); return; }
  var base = 'x:' + (sheet ? 's:' + (head ? head.textContent : '') : State.tab) + ':';
  host.querySelectorAll('.pchart').forEach(function(el){ if(!el._lcOn){ el._lcOn = 1; list.push(el); } });
  host.querySelectorAll(LC_AUTO).forEach(function(el, i){
    if(el._lcOn || el.hasAttribute('data-lcw')) return;
    el._lcOn = 1; el._lcKey = base + i; el._lcI = el.parentElement ? Math.min(30, Array.prototype.indexOf.call(el.parentElement.children, el)) : 0; list.push(el);
  });
  if(!list.length) return;
  if(!lcMotion()){ return; }
  list.forEach(function(el){
    if(lcSeen(el) || !window.IntersectionObserver){ lcGo(el); return; }
    if(!lcEye) lcEye = new IntersectionObserver(function(es){ es.forEach(function(x){ if(x.isIntersecting){ lcEye.unobserve(x.target); lcGo(x.target); } }); });
    lcEye.observe(el);
  });
}
/* the graphs in view shimmer from left to right: only the brightness moves, so no figure or bar ever shows a wrong amount */
function lcWave(root){
  var n = 0;
  root.querySelectorAll('.pchart svg [data-lcb],.pchart svg [data-lcm]:not(text),.pchart svg [data-lca],[data-lcb],[data-lca],' + LC_AUTO).forEach(function(el){
    if(n >= 60 || !lcSeen(el)) return;
    var i = n++;
    lcAdd(900, i * 45, function(e){ el.style.filter = e >= 1 || e <= 0 ? '' : 'brightness(' + (1 + 0.16 * Math.sin(Math.PI * e)).toFixed(3) + ')'; });
  });
}
['content', 'modalRoot'].forEach(function(id){
  var host = document.getElementById(id); if(!host || !window.MutationObserver) return;
  new MutationObserver(function(ms){
    for(var i = 0; i < ms.length; i++){
      var m = ms[i], a = m.addedNodes, any = id === 'modalRoot' && m.target === host;
      for(var j = 0; j < a.length && !any; j++) any = a[j].nodeType === 1;
      if(any){ try{ lcFind(host); }catch(e){} return; }
    }
  }).observe(host, { childList:true, subtree:true });
});

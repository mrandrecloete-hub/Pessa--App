/* ================================ PESA PRO SMART (2026-12-20) ================================
 * Smart Blaze features for Pesa Pro, worked out on the device from the shop's own records only. Nothing is made up: when the
 * records are too few, Blaze says so.
 *
 * 1. Morning report: the first time the owner or a manager opens Pesa each day, Blaze shows yesterday's sales, profit, best and
 *    slowest products, what to reorder and any loss alerts in the Blaze bar, with the full report one tap away. It can be
 *    switched off ("stop the morning report") and asked for any time ("morning report").
 * 2. Loss alerts: cash counted at each till close against what the sales say should be there, and stock counted in each stock
 *    take against what the sales say should be on the shelf, listed by day and staff member, with refunds, voids and wastage by
 *    staff member. A staff member short more than once, or a gap over the till difference limit, is flagged.
 *
 * Read only: nothing here records money, changes stock or sends anything. Drafts (a purchase order) open filled in, and the
 * owner saves them with the page's own button.
 */
var SM = { due:0 };
function smPro(){ try{ return licStatus().state !== 'expired'; }catch(e){ return true; } }
function smProNo(){ return { text:tr('This is a Pesa Pro feature. Upgrade to Pesa Pro to use it.'), confirmLabel:'See the plans', confirm:function(){ setTimeout(function(){ try{ openLicenceSheet(); }catch(e){} }, 300); return tr('Opening the plans.'); } }; }
function smStaff(){ try{ return !!(State.session && isManagerOrOwner() && !isRestricted()); }catch(e){ return false; } }
function smDay(off, base){ var d = base ? new Date(base) : new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (off || 0)); return d; }
function smM(x){ return fmtMoney(Math.round((Number(x) || 0) * 100) / 100); }
function smN(x){ return Math.round((Number(x) || 0) * 100) / 100; }
function smWd(d){ return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]; }
function smSalesIn(a, b){ var A = a.getTime(), B = b.getTime(); return (State.sales || []).filter(function(s){ var t = saleMs(s); return t >= A && t < B; }); }
function smPct(a, b){ if(!(b > 0)) return ''; var p = Math.round((a - b) / b * 100); return p === 0 ? tr('the same as') : (p > 0 ? tr('up') + ' ' + p + '% ' + tr('on') : tr('down') + ' ' + Math.abs(p) + '% ' + tr('on')); }
function smWho(x){ return String(x || '').trim() || tr('Not recorded'); }
function smIn(iso, a, b){ if(!iso) return false; var t = new Date(iso).getTime(); return t >= a.getTime() && t < b.getTime(); }

/* ---- figures for a stretch of days (refunds and voids are in the sales list with minus amounts, so they come off) ---- */
function smFigures(a, b){
  var list = smSalesIn(a, b), rev = 0, prof = 0, n = 0, noCost = 0, by = {};
  list.forEach(function(s){
    var t = Number(s.total) || 0; rev += t; if(!s.refundOf) n++;
    prof += s.profit != null ? (Number(s.profit) || 0) : t - (Number(s.cost) || 0);
    (s.items || []).forEach(function(it){
      var k = it.productId || it.name; if(!k) return;
      var q = Number(it.qty) || 0, r = by[k] || (by[k] = { key:k, id:it.productId || null, name:it.name || '', qty:0, rev:0, profit:0 });
      r.qty += q; r.rev += it.lineTotal != null ? Number(it.lineTotal) || 0 : q * (Number(it.unitPrice) || 0); r.profit += ((Number(it.unitPrice) || 0) - (Number(it.cost) || 0)) * q;
      if(!s.refundOf && q > 0 && it.productId && !(Number(it.cost) > 0)) noCost++;
    });
  });
  var items = Object.keys(by).map(function(k){ return by[k]; }).filter(function(r){ return r.qty > 0 && r.id; }).sort(function(x, y){ return y.rev - x.rev; });
  return { count:n, revenue:smN(rev), profit:smN(prof), items:items, noCost:noCost };
}
/* products with stock that have not sold for `days` days, and have been in the shop that long, most money tied up first */
function smSlow(days, now){
  now = now || new Date();
  var since = smDay(-days, now), sold = {}, first = Infinity;
  (State.sales || []).forEach(function(s){ var t = saleMs(s); if(t < first) first = t; if(t >= since.getTime()) (s.items || []).forEach(function(i){ if(i.productId && (Number(i.qty) || 0) > 0) sold[i.productId] = 1; }); });
  var oldShop = first < since.getTime();
  return (State.products || []).filter(function(p){
    if(p.demo || !((Number(p.stockQty) || 0) > 0) || sold[p.id]) return false;
    var made = p.createdAt ? new Date(p.createdAt).getTime() : NaN;
    return isNaN(made) ? oldShop : made <= since.getTime();
  }).map(function(p){ return { product:p, qty:Number(p.stockQty) || 0, tied:smN((Number(p.stockQty) || 0) * (Number(p.costPrice) || 0)) }; })
    .sort(function(x, y){ return y.tied - x.tied || y.qty - x.qty; });
}
function smReorderList(){ try{ return typeof smReorder === 'function' ? smReorder() : reorderSuggestions(); }catch(e){ try{ return reorderSuggestions(); }catch(x){ return []; } } }

/* ============================== 2. LOSS ALERTS ============================== */
function smLoss(a, b){
  var lim = 0; try{ lim = tillVarianceLimit(); }catch(e){ lim = 50; }
  var cash = (State.tillSessions || []).filter(function(t){ return t.status === 'closed' && smIn(t.closedAt, a, b) && Math.abs(Number(t.variance) || 0) >= 0.01; })
    .map(function(t){ var v = smN(t.variance); return { day:todayKey(new Date(t.closedAt)), at:t.closedAt, who:smWho(t.cashierName), v:v, note:String(t.varianceNote || ''), big:Math.abs(v) >= lim, id:t.id }; })
    .sort(function(x, y){ return String(y.at).localeCompare(String(x.at)); });
  var byStaff = {};
  cash.forEach(function(c){ var r = byStaff[c.who] || (byStaff[c.who] = { who:c.who, short:0, shortN:0, over:0, overN:0 }); if(c.v < 0){ r.short += -c.v; r.shortN++; } else { r.over += c.v; r.overN++; } });
  var staff = Object.keys(byStaff).map(function(k){ var r = byStaff[k]; r.short = smN(r.short); r.over = smN(r.over); return r; }).sort(function(x, y){ return y.short - x.short; });
  var stock = (State.stockTakes || []).filter(function(t){ return t.status === 'posted' && smIn(t.postedAt, a, b) && t.summary; }).map(function(t){
    var s = t.summary || {}, short = (t.lines || []).filter(function(l){ return l.diff < 0; }).sort(function(x, y){ return (x.vc || 0) - (y.vc || 0); });
    return { day:todayKey(new Date(t.postedAt)), at:t.postedAt, name:t.name || tr('Stock take'), by:smWho(t.postedBy), shortQ:Math.abs(Number(s.shortQ) || 0), shortC:smN(Math.abs(Number(s.shortC) || 0)), shortR:smN(Math.abs(Number(s.shortR) || 0)), overQ:Math.abs(Number(s.overQ) || 0), top:short.slice(0, 5).map(function(l){ return l.name + ' ' + l.diff; }) };
  }).filter(function(t){ return t.shortQ > 0 || t.overQ > 0; }).sort(function(x, y){ return String(y.at).localeCompare(String(x.at)); });
  var ref = {}; smSalesIn(a, b).forEach(function(s){
    var w = smWho(s.cashierName), r = ref[w] || (ref[w] = { who:w, sales:0, salesN:0, back:0, refN:0, voidN:0 });
    if(s.refundOf){ r.back += Math.abs(Number(s.total) || 0); if(s.type === 'void') r.voidN++; else r.refN++; } else { r.sales += Number(s.total) || 0; r.salesN++; }
  });
  var refunds = Object.keys(ref).map(function(k){ var r = ref[k]; r.back = smN(r.back); r.share = r.sales > 0 ? Math.round(r.back / r.sales * 100) : (r.back > 0 ? 100 : 0); return r; }).filter(function(r){ return r.refN + r.voidN > 0; }).sort(function(x, y){ return y.back - x.back; });
  var wst = {}; (State.wastage || []).forEach(function(w){ if(!smIn(w.createdAt, a, b)) return; var k = smWho(w.recordedBy || w.userName), r = wst[k] || (wst[k] = { who:k, n:0, cost:0 }); r.n++; r.cost += (Number(w.qty) || 0) * (Number(w.unitCost) || 0); });
  var waste = Object.keys(wst).map(function(k){ wst[k].cost = smN(wst[k].cost); return wst[k]; }).sort(function(x, y){ return y.cost - x.cost; });
  var flags = [];
  cash.filter(function(c){ return c.v < 0 && c.big; }).forEach(function(c){ flags.push({ level:'high', kind:'cash', who:c.who, day:c.day, text:tr('Till short') + ' ' + smM(-c.v) + ', ' + c.who + ', ' + fmtDay(c.at) + (c.note ? ' (' + c.note + ')' : '') }); });
  staff.filter(function(r){ return r.shortN >= 2; }).forEach(function(r){ flags.push({ level:r.shortN >= 3 || r.short >= lim ? 'high' : 'med', kind:'staff', who:r.who, text:r.who + ' ' + tr('was short') + ' ' + r.shortN + ' ' + tr('times') + ', ' + smM(r.short) + ' ' + tr('in all') }); });
  cash.filter(function(c){ return c.v > 0 && c.big; }).forEach(function(c){ flags.push({ level:'med', kind:'over', who:c.who, day:c.day, text:tr('Till over') + ' ' + smM(c.v) + ', ' + c.who + ', ' + fmtDay(c.at) + '. ' + tr('Cash over can mean a sale was not rung up.') }); });
  stock.filter(function(t){ return t.shortC > 0; }).forEach(function(t){ flags.push({ level:t.shortC >= lim ? 'high' : 'med', kind:'stock', who:t.by, day:t.day, text:tr('Stock count short') + ' ' + t.shortQ + ' ' + tr('units') + ', ' + smM(t.shortC) + ' ' + tr('at cost') + ', ' + fmtDay(t.at) + (t.top.length ? ': ' + t.top.slice(0, 3).join(', ') : '') }); });
  refunds.filter(function(r){ return r.refN + r.voidN >= 3 && r.share >= 5; }).forEach(function(r){ flags.push({ level:'med', kind:'refund', who:r.who, text:r.who + ': ' + (r.refN + r.voidN) + ' ' + tr('refunds or voids') + ', ' + smM(r.back) + ' (' + r.share + '% ' + tr('of their sales') + ')' }); });
  var shortT = smN(cash.reduce(function(x, c){ return x + (c.v < 0 ? -c.v : 0); }, 0)), stockT = smN(stock.reduce(function(x, t){ return x + t.shortC; }, 0));
  return { a:a, b:b, limit:lim, cash:cash, staff:staff, stock:stock, refunds:refunds, waste:waste, flags:flags, cashShort:shortT, stockShort:stockT, tills:(State.tillSessions || []).filter(function(t){ return t.status === 'closed' && smIn(t.closedAt, a, b); }).length, takes:(State.stockTakes || []).filter(function(t){ return t.status === 'posted' && smIn(t.postedAt, a, b); }).length };
}
function smLossLines(L){
  var out = L.flags.map(function(f){ return f.text; });
  if(!out.length){
    if(!L.tills && !L.takes) out.push(tr('No till was closed and no stock take was posted in this time, so there is nothing to compare yet.'));
    else out.push(tr('No gaps: every till close and stock take matched what the sales say.'));
  }
  return out;
}
function smOpenLossSheet(days){
  days = days || 30;
  var L = smLoss(smDay(-days + 1), smDay(1)), sec = function(t){ return '<div class="section-title">' + esc(t) + '</div>'; };
  var row = function(a, b, c, bad){ return '<div class="row"><div class="main"><div class="title">' + esc(a) + '</div>' + (b ? '<div class="sub">' + esc(b) + '</div>' : '') + '</div><div class="trail num"' + (bad ? ' style="color:var(--danger)"' : '') + '>' + esc(c) + '</div></div>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Loss alerts') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('The last') + ' ' + days + ' ' + tr('days. Cash counted at till close against the sales, and stock counted against what the sales say should be on the shelf.') + ' ' + tr('A gap is a reason to look, not proof of theft.') + '</div>' +
    sec(tr('Needs a look')) + '<div class="rowlist">' + smLossLines(L).map(function(t){ return row(t, '', ''); }).join('') + '</div>' +
    sec(tr('Cash at till close')) + (L.cash.length ? '<div class="rowlist">' + L.cash.slice(0, 40).map(function(c){ return row(c.who + ', ' + fmtDay(c.at), c.note || '', (c.v < 0 ? tr('Short') + ' ' : tr('Over') + ' ') + smM(Math.abs(c.v)), c.v < 0); }).join('') + '</div>' : '<div class="empty">' + tr('Every till balanced.') + '</div>') +
    (L.staff.length ? sec(tr('Cash by staff member')) + '<div class="rowlist">' + L.staff.map(function(r){ return row(r.who, r.shortN + ' ' + tr('times short') + ', ' + r.overN + ' ' + tr('times over'), r.short > 0 ? tr('Short') + ' ' + smM(r.short) : tr('Over') + ' ' + smM(r.over), r.short > 0); }).join('') + '</div>' : '') +
    sec(tr('Stock counts')) + (L.stock.length ? '<div class="rowlist">' + L.stock.map(function(t){ return row(t.name + ', ' + fmtDay(t.at), tr('Counted by') + ' ' + t.by + (t.top.length ? '. ' + t.top.join(', ') : ''), t.shortC > 0 ? tr('Short') + ' ' + smM(t.shortC) : tr('Over') + ' ' + t.overQ, t.shortC > 0); }).join('') + '</div>' : '<div class="empty">' + tr('No stock take with a difference.') + '</div>') +
    (L.refunds.length ? sec(tr('Refunds and voids by staff member')) + '<div class="rowlist">' + L.refunds.map(function(r){ return row(r.who, r.refN + ' ' + tr('refunds') + ', ' + r.voidN + ' ' + tr('voids') + ', ' + r.share + '% ' + tr('of their sales'), smM(r.back)); }).join('') + '</div>' : '') +
    (L.waste.length ? sec(tr('Wastage by staff member')) + '<div class="rowlist">' + L.waste.map(function(r){ return row(r.who, r.n + ' ' + tr('records'), smM(r.cost)); }).join('') + '</div>' : '') +
    '<div class="actions"><button class="btn btn-ghost" id="smLsCsv" type="button">' + tr('Download (CSV)') + '</button><button class="btn btn-ghost btn-block" id="smLsX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#smLsX').addEventListener('click', closeModal);
  ov.querySelector('#smLsCsv').addEventListener('click', function(){
    var rows = [['Kind', 'Day', 'Staff member', 'Amount', 'Note']];
    L.cash.forEach(function(c){ rows.push(['Till close', c.day, c.who, c.v.toFixed(2), c.note]); });
    L.stock.forEach(function(t){ rows.push(['Stock take short at cost', t.day, t.by, (-t.shortC).toFixed(2), t.top.join('; ')]); });
    L.refunds.forEach(function(r){ rows.push(['Refunds and voids', '', r.who, (-r.back).toFixed(2), r.refN + ' refunds, ' + r.voidN + ' voids']); });
    L.waste.forEach(function(r){ rows.push(['Wastage at cost', '', r.who, (-r.cost).toFixed(2), r.n + ' records']); });
    btSaveCsv('pesa-loss-alerts-' + todayKey() + '.csv', rows);
  });
  return ov;
}

/* ============================== 1. MORNING REPORT ============================== */
function smMorning(now){
  now = now || new Date();
  var a = smDay(-1, now), b = smDay(0, now), f = smFigures(a, b), wk = smFigures(smDay(-8, now), smDay(-7, now));
  var slow = smSlow(30, now), re = smReorderList(), L = smLoss(a, b), lines = [];
  var text = tr('Morning report for') + ' ' + tr(smWd(a)) + ' ' + fmtDay(a.toISOString()) + ': ';
  if(!f.count) text += tr('no sales were recorded.');
  else {
    text += f.count + ' ' + tr(f.count === 1 ? 'sale' : 'sales') + ', ' + smM(f.revenue) + ', ' + tr('profit') + ' ' + smM(f.profit) + '.';
    var pc = smPct(f.revenue, wk.revenue); if(pc) text += ' ' + pc.charAt(0).toUpperCase() + pc.slice(1) + ' ' + tr('last') + ' ' + tr(smWd(a)) + '.';
  }
  if(f.items.length) lines.push(tr('Best') + ': ' + f.items.slice(0, 3).map(function(r){ return r.name + ' (' + smN(r.qty) + ')'; }).join(', '));
  if(slow.length) lines.push(tr('Slowest') + ': ' + slow.length + ' ' + tr(slow.length === 1 ? 'product has' : 'products have') + ' ' + tr('not sold in 30 days') + (slow[0].tied > 0 ? ', ' + smM(slow.reduce(function(x, s){ return x + s.tied; }, 0)) + ' ' + tr('at cost') : '') + ' (' + slow.slice(0, 2).map(function(s){ return s.product.name; }).join(', ') + ')');
  if(re.length) lines.push(tr('Reorder') + ': ' + re.length + ' ' + tr(re.length === 1 ? 'product' : 'products') + ', ' + re.slice(0, 2).map(function(r){ return r.product.name + ' ' + r.qty; }).join(', '));
  if(L.flags.length) lines.push(tr('Loss alert') + ': ' + L.flags[0].text + (L.flags.length > 1 ? ' ' + tr('and') + ' ' + (L.flags.length - 1) + ' ' + tr('more') : ''));
  if(f.noCost) lines.push(f.noCost + ' ' + tr(f.noCost === 1 ? 'item was sold with no cost price, so the profit is not complete.' : 'items were sold with no cost price, so the profit is not complete.'));
  return { day:todayKey(a), from:a, text:text, lines:lines, f:f, week:wk, slow:slow, reorder:re, loss:L };
}
function smOpenMorningSheet(now){
  var R = smMorning(now), f = R.f, sec = function(t){ return '<div class="section-title">' + esc(t) + '</div>'; };
  var row = function(a, b, c){ return '<div class="row"><div class="main"><div class="title">' + esc(a) + '</div>' + (b ? '<div class="sub">' + esc(b) + '</div>' : '') + '</div><div class="trail num">' + esc(c) + '</div></div>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Morning report') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + esc(R.text) + '</div>' +
    '<div class="me-grid"><div class="me-stat"><div class="l">' + tr('Sales') + '</div><div class="v num">' + smM(f.revenue) + '</div></div><div class="me-stat"><div class="l">' + tr('Profit') + '</div><div class="v num">' + smM(f.profit) + '</div></div><div class="me-stat"><div class="l">' + tr('Number of sales') + '</div><div class="v num">' + f.count + '</div></div><div class="me-stat"><div class="l">' + tr('Last') + ' ' + tr(smWd(R.from)) + '</div><div class="v num">' + smM(R.week.revenue) + '</div></div></div>' +
    sec(tr('Best sellers')) + (f.items.length ? '<div class="rowlist">' + f.items.slice(0, 5).map(function(r){ return row(r.name, smN(r.qty) + ' ' + tr('sold') + ', ' + tr('profit') + ' ' + smM(r.profit), smM(r.rev)); }).join('') + '</div>' : '<div class="empty">' + tr('No sales yesterday.') + '</div>') +
    sec(tr('Slowest: not sold in 30 days')) + (R.slow.length ? '<div class="rowlist">' + R.slow.slice(0, 5).map(function(s){ return row(s.product.name, s.qty + ' ' + tr('in stock'), smM(s.tied)); }).join('') + '</div>' : '<div class="empty">' + tr('Everything in stock has sold in the last 30 days.') + '</div>') +
    sec(tr('What to reorder')) + (R.reorder.length ? '<div class="rowlist">' + R.reorder.slice(0, 8).map(function(r){ return row(r.product.name, r.stock + ' ' + tr('left') + (isFinite(r.daysLeft) ? ', ' + tr('about') + ' ' + Math.max(0, Math.round(r.daysLeft)) + ' ' + tr('days') : '') + (r.why ? '. ' + r.why : ''), tr('Order') + ' ' + r.qty); }).join('') + '</div>' : '<div class="empty">' + tr('Nothing needs ordering.') + '</div>') +
    sec(tr('Loss alerts')) + '<div class="rowlist">' + smLossLines(R.loss).map(function(t){ return row(t, '', ''); }).join('') + '</div>' +
    '<label class="row" style="gap:8px;align-items:center;"><input type="checkbox" id="smMoOn"' + (smMorningOn() ? ' checked' : '') + '><span>' + tr('Show the morning report when Pesa opens') + '</span></label>' +
    '<div class="actions">' + (R.reorder.length && (State.suppliers || []).length ? '<button class="btn btn-primary" id="smMoPo" type="button">' + tr('Draft the order') + '</button>' : '') + '<button class="btn btn-ghost" id="smMoLoss" type="button">' + tr('Loss alerts, 30 days') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="smMoX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#smMoX').addEventListener('click', closeModal);
  ov.querySelector('#smMoOn').addEventListener('change', function(e){ smMorningSet(!!e.target.checked); toast(tr(e.target.checked ? 'The morning report shows when Pesa opens' : 'The morning report is off. Ask Blaze for it any time.')); });
  ov.querySelector('#smMoLoss').addEventListener('click', function(){ closeModal(); setTimeout(function(){ smOpenLossSheet(30); }, 220); });
  var po = ov.querySelector('#smMoPo'); if(po) po.addEventListener('click', function(){ closeModal(); setTimeout(function(){ smDraftOrder(R.reorder); }, 220); });
  return ov;
}
/* a purchase order filled in from the reorder list, for the supplier with the most items on it; the owner saves it himself */
function smDraftOrder(list){
  list = list || smReorderList(); if(!list.length || !(State.suppliers || []).length){ toast(tr('Nothing to order, or no supplier saved yet.')); return false; }
  var cnt = {}; list.forEach(function(r){ var s = r.product.supplierId; if(s) cnt[s] = (cnt[s] || 0) + 1; });
  var sid = Object.keys(cnt).sort(function(x, y){ return cnt[y] - cnt[x]; })[0] || State.suppliers[0].id;
  var items = list.filter(function(r){ return !r.product.supplierId || r.product.supplierId === sid; }).slice(0, 40).map(function(r){ return { productId:r.product.id, name:r.product.name, qty:r.qty, cost:Number(r.product.costPrice) || 0 }; });
  try{ openPOFormSheet(null, { supplierId:sid, items:items }); }catch(e){ return false; }
  return true;
}
function smMorningKey(){ var ws = 'default', u = 'guest'; try{ ws = WS.id || 'default'; }catch(e){} try{ u = State.session.userId || 'guest'; }catch(e){} return 'pesa_sm_morning_' + ws + ':' + u; }
function smMorningOn(){ try{ return localStorage.getItem('pesa_sm_morning_off') !== '1'; }catch(e){ return true; } }
function smMorningSet(on){ try{ if(on) localStorage.removeItem('pesa_sm_morning_off'); else localStorage.setItem('pesa_sm_morning_off', '1'); }catch(e){} }
function smAuto(){ try{ return !!navigator.webdriver && !window.__smForce; }catch(e){ return false; } }
/* shown once a day, a few seconds after the owner or a manager opens Pesa, when nothing else is on screen */
function smMorningTick(){
  try{
    if(!smMorningOn() || smAuto() || document.hidden || !smStaff() || !smPro() || !agentReady()){ SM.due = 0; return; }
    var k = todayKey(), key = smMorningKey(); if(localStorage.getItem(key) === k) return;
    var busy = (document.querySelector('#modalRoot .overlay') || (State.cart && State.cart.length));
    if(busy){ SM.due = 0; return; }
    if(!SM.due){ SM.due = Date.now() + 4000; return; } if(Date.now() < SM.due) return;
    localStorage.setItem(key, k); SM.due = 0;
    smShowMorning();
  }catch(e){}
}
function smShowMorning(now){
  var R = smMorning(now);
  agDock(R.text, R.lines.slice(0, 4), null, null, [tr('Full report'), tr('Loss alerts')], function(o){ agDockClose(); setTimeout(function(){ if(o === tr('Loss alerts')) smOpenLossSheet(30); else smOpenMorningSheet(now); }, 150); });
  return R;
}
setInterval(smMorningTick, 3000);

/* ---- the daily job: a note in the Alert centre and a message to the owner when yesterday had a loss alert ---- */
function smJobs(now){
  now = now || new Date();
  if(!agentCanRun() || !agentReady() || !smPro()) return;
  var day = todayKey(now), L = smLoss(smDay(-1, now), smDay(0, now));
  if(L.flags.length){
    var body = L.flags.slice(0, 3).map(function(f){ return f.text; }).join('. ') + '.';
    if(agentNote('sm-loss-' + day, { kind:'smart', level:L.flags.some(function(f){ return f.level === 'high'; }) ? 'high' : 'med', title:tr('Loss alert for yesterday'), body:body, status:'done', go:'sm:loss', label:'Open loss alerts' })) agentTellOwner(tr('Loss alert for yesterday'), body, false);
  }
}
function smAlerts(){
  var al = []; if(!smStaff() || !smPro()) return al;
  var L = smLoss(smDay(-6), smDay(1)), hi = L.flags.filter(function(f){ return f.level === 'high'; });
  if(hi.length) al.push({ id:'sm-loss', level:'high', title:hi.length + ' ' + tr(hi.length === 1 ? 'loss alert this week' : 'loss alerts this week'), body:hi.slice(0, 2).map(function(f){ return f.text; }).join('. '), go:'sm:loss', label:'Open loss alerts' });
  return al;
}
function smGo(k){ if(k === 'loss') smOpenLossSheet(30); else if(k === 'morning') smOpenMorningSheet(); else if(typeof smGoMore === 'function') smGoMore(k); }

/* ---- Blaze understands ---- */
var SM_MORNING_RE = /^(?:(?:blaze|pesa|please)[\s,]+)*(?:(?:show|give|open|get|read)\s+(?:me\s+)?)?(?:the\s+|my\s+|today'?s\s+|this morning'?s\s+)?(?:morning (?:report|summary)|yesterday'?s (?:report|figures|numbers|summary)|how (?:did|was) (?:we|i|the shop|business|my shop) (?:do |doing )?yesterday|report (?:for|on) yesterday)$/;
var SM_LOSS_RE = /^(?:(?:blaze|pesa|please)[\s,]+)*(?:(?:show|give|open|get|check|any|are there any|do i have any|find)\s+(?:me\s+)?(?:the\s+|my\s+)?)?(?:loss(?:es)?(?: alerts?| report| check)?|cash (?:shortages?|short(?:falls?)?|gaps?)|till (?:shortages?|short(?:falls?)?|gaps?|differences?)|stock (?:loss(?:es)?|shortages?|gaps?)|shrinkage|who (?:is|was) short(?: at the till)?|where am i losing (?:money|stock)|is (?:anyone|someone) stealing|theft (?:check|alerts?))(?:\s+(this week|this month|last (\d{1,3}) days|today|yesterday))?$/;
function smParse(raw){
  var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' '), m;
  if(!q) return null;
  if(/^(?:(?:blaze|please)[\s,]+)*(?:stop|turn off|switch off|hide|no more)(?: showing)? (?:the )?morning report$/.test(q)){ smMorningSet(false); return { text:tr('The morning report will not open by itself any more. Say: morning report, to see it.') }; }
  if(/^(?:(?:blaze|please)[\s,]+)*(?:turn on|switch on|start|show) (?:the )?morning report (?:when pesa opens|every (?:day|morning)|on open)$/.test(q)){ smMorningSet(true); return { text:tr('The morning report will show each morning when you open Pesa.') }; }
  if(SM_MORNING_RE.test(q)){
    if(!smStaff()) return { text:tr('Only the owner or a manager can see the morning report.') };
    if(!smPro()) return smProNo();
    var R = smMorning();
    return { text:R.text, lines:R.lines, confirmLabel:'Full report', confirm:function(){ setTimeout(function(){ smOpenMorningSheet(); }, 300); return tr('Opening the morning report.'); } };
  }
  if((m = q.match(SM_LOSS_RE))){
    if(!smStaff()) return { text:tr('Only the owner or a manager can see loss alerts.') };
    if(!smPro()) return smProNo();
    var w = m[1] || '', days = m[2] ? Math.min(365, +m[2]) : /this week/.test(w) ? 7 : /this month/.test(w) ? new Date().getDate() : /today/.test(w) ? 1 : 30;
    var a = /yesterday/.test(w) ? smDay(-1) : smDay(-days + 1), b = /yesterday/.test(w) ? smDay(0) : smDay(1), L = smLoss(a, b);
    var head = L.flags.length ? L.flags.length + ' ' + tr(L.flags.length === 1 ? 'thing needs a look' : 'things need a look') + ' (' + (w || tr('last 30 days')) + ').' + (L.cashShort > 0 ? ' ' + tr('Cash short in all') + ' ' + smM(L.cashShort) + '.' : '') + (L.stockShort > 0 ? ' ' + tr('Stock short at cost') + ' ' + smM(L.stockShort) + '.' : '') : (L.tills || L.takes ? tr('No loss alerts') + ' (' + (w || tr('last 30 days')) + '). ' + L.tills + ' ' + tr('till closes and') + ' ' + L.takes + ' ' + tr('stock takes checked.') : tr('Nothing to check yet') + ' (' + (w || tr('last 30 days')) + ').');
    return { text:head, lines:L.flags.length ? L.flags.slice(0, 4).map(function(f){ return f.text; }) : smLossLines(L), confirmLabel:'Open loss alerts', confirm:function(){ setTimeout(function(){ smOpenLossSheet(days); }, 300); return tr('Opening loss alerts.'); } };
  }
  if(typeof smParseMore === 'function') return smParseMore(q, raw);
  return null;
}

(function(){
  if(typeof agentTick === 'function'){ var at = agentTick; agentTick = function(){ var r = at.apply(this, arguments); try{ smJobs(); }catch(e){} try{ if(typeof smJobsMore === 'function') smJobsMore(); }catch(e){} return r; }; }
  if(typeof smartAlerts === 'function'){ var sa = smartAlerts; smartAlerts = function(){ var al = sa.apply(this, arguments); try{ al = al.concat(smAlerts()); }catch(e){} try{ if(typeof smAlertsMore === 'function') al = al.concat(smAlertsMore()); }catch(e){} return al; }; }
  if(typeof openSmartSection === 'function'){ var os = openSmartSection; openSmartSection = function(k){ if(typeof k === 'string' && k.indexOf('sm:') === 0){ smGo(k.slice(3)); return; } return os.apply(this, arguments); }; }
  if(typeof agentParse === 'function'){ var ap = agentParse; agentParse = function(raw){ var r = null; try{ r = smParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); }; }
  try{ window.PesaSmart = { morning:smMorning, loss:smLoss, parse:smParse, jobs:smJobs, alerts:smAlerts }; }catch(e){}
})();

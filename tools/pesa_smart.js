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
 * 3. Smart reorder amounts: from how fast each product sells, the supplier's delivery days learned from received orders, a safety
 *    amount for busy days and what is already on order. Pesa's own reorder list (alerts, daily draft, "what should I order") uses it.
 * 4. Price and margin advice: when a cost goes up, the price that gives the old margin back; products below the target margin or
 *    below cost. Prices change only after Confirm.
 * 6. Sales and cash forecast for the next 7 days and month end, from the last 8 weeks of the shop's own sales.
 *
 * Read only apart from price changes after Confirm: nothing here records money, changes stock or sends anything. Drafts (a purchase order) open filled in, and the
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
function smReorderList(){ try{ return smReorder(); }catch(e){ try{ return SM.oldReorder ? SM.oldReorder() : []; }catch(x){ return []; } } }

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

/* ============================== 3. SMART REORDER AMOUNTS ==============================
 * How fast each product sells (the last 7 days count more than the last 28), how many days the supplier takes to deliver
 * (learned from the shop's own received orders, 3 days until there are some), how much the daily sales swing (a safety amount),
 * what is already on order, and how many days the order must last (14, or what the owner sets). */
var SM_DAY = 86400000, SM_LEAD_DEFAULT = 3;
function smCover(){ try{ var v = parseInt(localStorage.getItem('pesa_sm_cover'), 10); return v >= 3 && v <= 90 ? v : 14; }catch(e){ return 14; } }
function smRates(now){
  if(!now && typeof brainMemo === 'function') return brainMemo('smrates|' + todayKey(), function(){ return smRatesRaw(new Date()); });
  return smRatesRaw(now || new Date());
}
function smRatesRaw(now){
  var end = smDay(0, now).getTime(), d28 = end - 28 * SM_DAY, d7 = end - 7 * SM_DAY, map = {};
  (State.sales || []).forEach(function(s){
    var t = saleMs(s); if(!(t >= d28 && t < end)) return;
    var idx = Math.min(27, Math.max(0, Math.floor((end - t) / SM_DAY)));
    (s.items || []).forEach(function(it){
      if(!it.productId) return; var q = Number(it.qty) || 0, r = map[it.productId] || (map[it.productId] = { q7:0, q28:0, days:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
      r.q28 += q; if(t >= d7) r.q7 += q; r.days[idx] += q;
    });
  });
  return map;
}
function smLeadDays(){
  var by = {};
  (State.purchaseOrders || []).filter(function(po){ return po.status === 'received' && po.receivedAt && po.createdAt; }).sort(function(a, b){ return String(b.receivedAt).localeCompare(String(a.receivedAt)); }).forEach(function(po){
    var d = (new Date(po.receivedAt).getTime() - new Date(po.createdAt).getTime()) / SM_DAY; if(!(d >= 0)) return;
    var k = po.supplierId || '', r = by[k] || (by[k] = []); if(r.length < 5) r.push(d);
  });
  var out = {}; Object.keys(by).forEach(function(k){ var a = by[k], avg = a.reduce(function(x, y){ return x + y; }, 0) / a.length; out[k] = Math.min(21, Math.max(1, Math.round(avg))); });
  return out;
}
function smOnOrder(){ var m = {}; (State.purchaseOrders || []).forEach(function(po){ if(po.status !== 'ordered') return; (po.items || []).forEach(function(it){ if(it.productId) m[it.productId] = (m[it.productId] || 0) + (Number(it.qty) || 0); }); }); return m; }
function smReorder(now){
  var R = smRates(now), lead = smLeadDays(), oo = smOnOrder(), cover = smCover(), out = [];
  (State.products || []).forEach(function(p){
    if(p.stockQty == null || p.demo) return;
    var r = R[p.id], rate = r ? Math.max(0, 0.6 * r.q7 / 7 + 0.4 * r.q28 / 28) : 0, stock = Number(p.stockQty) || 0, on = oo[p.id] || 0;
    var ld = lead[p.supplierId || ''] || SM_LEAD_DEFAULT, sd = 0;
    if(r){ var mean = r.q28 / 28; sd = Math.sqrt(r.days.reduce(function(x, q){ return x + (q - mean) * (q - mean); }, 0) / 28); }
    var safety = rate > 0 ? Math.ceil(1.65 * sd * Math.sqrt(ld)) : 0, rop = rate * ld + safety, th = 0;
    try{ th = Number(lowThresholdOf(p)) || 0; }catch(e){}
    var daysLeft = rate > 0 ? stock / rate : Infinity;
    if(!(stock + on <= rop || stock <= th || daysLeft < ld + 2)) return;
    var need = Math.ceil(rate * (ld + cover) + safety - stock - on);
    if(need <= 0 && on > 0) return;
    var qty = Math.max(need, th > 0 ? Math.ceil(th * 2 - stock - on) : 0, 1);
    var why = rate > 0 ? tr('sells about') + ' ' + (Math.round(rate * 10) / 10) + ' ' + tr('a day') + ', ' + ld + ' ' + tr(ld === 1 ? 'day' : 'days') + ' ' + tr('for delivery') + (lead[p.supplierId || ''] ? '' : ' (' + tr('until your orders show it') + ')') + (safety ? ', ' + safety + ' ' + tr('extra for busy days') : '') + (on ? ', ' + on + ' ' + tr('already on order') : '') : tr('at or below its low level, no sales in 28 days');
    out.push({ product:p, stock:stock, perDay:rate, daysLeft:daysLeft, qty:qty, lead:ld, onOrder:on, safety:safety, cover:cover, why:why });
  });
  return out.sort(function(a, b){ return a.daysLeft - b.daysLeft; });
}
/* products with far more stock than they sell: more than 90 days at today's pace */
function smOverstock(now){
  var R = smRates(now);
  return (State.products || []).filter(function(p){ return !p.demo && (Number(p.stockQty) || 0) > 0 && R[p.id]; }).map(function(p){
    var r = R[p.id], rate = Math.max(0, 0.6 * r.q7 / 7 + 0.4 * r.q28 / 28), stock = Number(p.stockQty) || 0;
    return { product:p, stock:stock, perDay:rate, days:rate > 0 ? stock / rate : Infinity, extra:rate > 0 ? Math.max(0, Math.floor(stock - rate * 90)) : stock, tied:smN(stock * (Number(p.costPrice) || 0)) };
  }).filter(function(x){ return x.days > 90; }).sort(function(a, b){ return b.tied - a.tied; });
}
function smOpenReorderSheet(){
  var list = smReorder(), over = smOverstock().slice(0, 10);
  var row = function(a, b, c){ return '<div class="row"><div class="main"><div class="title">' + esc(a) + '</div>' + (b ? '<div class="sub">' + esc(b) + '</div>' : '') + '</div><div class="trail num">' + esc(c) + '</div></div>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Smart reorder') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Amounts to last') + ' ' + smCover() + ' ' + tr('days after delivery, from how fast each product sold in the last 4 weeks, with extra for busy days and what is already on order.') + '</div>' +
    (list.length ? '<div class="rowlist">' + list.slice(0, 60).map(function(r){ return row(r.product.name, r.stock + ' ' + tr('in stock') + ', ' + r.why, tr('Order') + ' ' + r.qty); }).join('') + '</div>' : '<div class="empty">' + tr('Nothing needs ordering right now.') + '</div>') +
    (over.length ? '<div class="section-title">' + tr('Too much stock: more than 90 days at today\u2019s pace') + '</div><div class="rowlist">' + over.map(function(o){ return row(o.product.name, o.stock + ' ' + tr('in stock') + ', ' + (isFinite(o.days) ? tr('about') + ' ' + Math.round(o.days) + ' ' + tr('days of sales') : tr('no sales')) + '. ' + tr('Hold back on ordering.'), smM(o.tied)); }).join('') + '</div>' : '') +
    '<div class="actions">' + (list.length && (State.suppliers || []).length ? '<button class="btn btn-primary" id="smRoPo" type="button">' + tr('Draft the order') + '</button>' : '') + '<button class="btn btn-ghost" id="smRoCsv" type="button">' + tr('Download (CSV)') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="smRoX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#smRoX').addEventListener('click', closeModal);
  ov.querySelector('#smRoCsv').addEventListener('click', function(){ btSaveCsv('pesa-smart-reorder-' + todayKey() + '.csv', [['Product', 'In stock', 'Sold per day', 'Delivery days', 'Extra for busy days', 'On order', 'Order']].concat(list.map(function(r){ return [r.product.name, r.stock, (Math.round(r.perDay * 10) / 10), r.lead, r.safety, r.onOrder, r.qty]; }))); });
  var po = ov.querySelector('#smRoPo'); if(po) po.addEventListener('click', function(){ closeModal(); setTimeout(function(){ smDraftOrder(list); }, 220); });
  return ov;
}

/* ============================== 4. PRICE AND MARGIN ADVICE ==============================
 * Pesa remembers each product's cost price on this device and notices when it goes up (an edit, an import, a received order),
 * and also reads cost rises from the received purchase orders. When a cost rise has eaten into the margin, Blaze suggests the
 * price that gives the old margin back. Products below the target margin (25 percent unless the owner sets another) or below
 * cost are listed too. Margin is profit as a share of the selling price, the same as Pesa's profit reports. Prices change only
 * after Confirm, and "undo the price change" puts them back. */
function smCostKey(){ var ws = 'default'; try{ ws = WS.id || 'default'; }catch(e){} return 'pesa_sm_cost_' + ws; }
function smCostStore(){ var o = null; try{ o = JSON.parse(localStorage.getItem(smCostKey()) || 'null'); }catch(e){} if(!o || typeof o !== 'object') o = {}; if(!o.snap || typeof o.snap !== 'object') o.snap = {}; if(!Array.isArray(o.log)) o.log = []; return o; }
function smCostScan(now){
  now = now || new Date();
  var o = smCostStore(), seen = {}, changed = false;
  o.log.forEach(function(e){ seen[e.id + '|' + e.to + '|' + String(e.at).slice(0, 10)] = 1; });
  var add = function(id, name, from, to, at, src){ var k = id + '|' + to + '|' + String(at).slice(0, 10); if(seen[k]) return; seen[k] = 1; o.log.push({ id:id, name:name, from:smN(from), to:smN(to), at:at, src:src }); changed = true; };
  (State.products || []).forEach(function(p){
    if(p.demo) return; var c = Number(p.costPrice) || 0, prev = o.snap[p.id];
    if(prev == null){ o.snap[p.id] = c; changed = true; return; }
    if(Math.abs(c - prev) > 0.004){ if(prev > 0 && c > prev) add(p.id, p.name, prev, c, now.toISOString(), 'cost'); o.snap[p.id] = c; changed = true; }
  });
  var seq = {};
  (State.purchaseOrders || []).filter(function(po){ return po.status === 'received' && po.receivedAt; }).sort(function(a, b){ return String(a.receivedAt).localeCompare(String(b.receivedAt)); }).forEach(function(po){
    (po.items || []).forEach(function(it){ var c = Number(it.cost) || 0; if(!it.productId || !(c > 0)) return; var q = seq[it.productId], last = q && q[q.length - 1]; if(last && c > last.c + 0.004) add(it.productId, it.name || '', last.c, c, po.receivedAt, 'order'); (seq[it.productId] = q || []).push({ c:c }); });
  });
  var cut = now.getTime() - 90 * SM_DAY, n = o.log.length;
  o.log = o.log.filter(function(e){ return new Date(e.at).getTime() >= cut; }).slice(-300); if(o.log.length !== n) changed = true;
  if(changed){ try{ localStorage.setItem(smCostKey(), JSON.stringify(o)); }catch(e){} }
  return o.log;
}
function smTarget(){ try{ var v = parseFloat(localStorage.getItem('pesa_sm_margin')); return v >= 1 && v <= 90 ? v : 25; }catch(e){ return 25; } }
function smRoundUp(x){ return Math.ceil(x * 2 - 1e-9) / 2; }
function smMargin(sell, cost){ return sell > 0 ? (sell - cost) / sell * 100 : null; }
function smPriceFor(cost, pct){ return smRoundUp(cost / (1 - pct / 100)); }
function smPriceAdvice(now){
  var now0 = now; now = now || new Date();
  var log = smCostScan(now), target = smTarget(), since = now.getTime() - 60 * SM_DAY, last = {}, R = smRates(now0), pm = {};
  (State.products || []).forEach(function(p){ pm[p.id] = p; });
  log.forEach(function(e){ if(new Date(e.at).getTime() >= since) last[e.id] = { from:(last[e.id] ? last[e.id].from : e.from), to:e.to, at:e.at }; });
  var rises = [], low = [], inRise = {};
  Object.keys(last).forEach(function(id){
    var p = pm[id], e = last[id]; if(!p) return;
    var sell = Number(p.sellPrice) || 0, cost = Number(p.costPrice) || 0; if(!(sell > 0) || !(cost > e.from)) return;
    var oldM = smMargin(sell, e.from), newM = smMargin(sell, cost); if(oldM == null || newM >= oldM - 0.5) return;
    var keep = oldM >= 1 && oldM <= 90 ? oldM : target, sug = smPriceFor(cost, keep);
    if(!(sug > sell)) return; inRise[id] = 1;
    rises.push({ product:p, from:e.from, cost:cost, sell:sell, oldM:Math.round(oldM * 10) / 10, newM:Math.round(newM * 10) / 10, suggest:sug, at:e.at, sold:R[id] ? R[id].q28 : 0 });
  });
  (State.products || []).forEach(function(p){
    if(p.demo || inRise[p.id]) return; var sell = Number(p.sellPrice) || 0, cost = Number(p.costPrice) || 0; if(!(sell > 0) || !(cost > 0)) return;
    var m = smMargin(sell, cost); if(m >= target) return;
    low.push({ product:p, cost:cost, sell:sell, m:Math.round(m * 10) / 10, suggest:smPriceFor(cost, target), below:sell < cost, sold:R[p.id] ? R[p.id].q28 : 0 });
  });
  rises.sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); });
  low.sort(function(a, b){ return (b.below - a.below) || ((b.suggest - b.sell) * Math.max(1, b.sold) - (a.suggest - a.sell) * Math.max(1, a.sold)); });
  return { target:target, rises:rises, low:low };
}
function smApplyPrices(list){
  var n = 0, undo = [];
  list.forEach(function(x){ var p = x.product; if(!p || !(x.suggest > 0)) return; undo.push({ id:p.id, old:Number(p.sellPrice) || 0 }); refs.products.doc(p.id).update({ sellPrice:x.suggest, updatedAt:new Date().toISOString() }); n++; });
  try{ _docPriceUndo = undo; }catch(e){}
  try{ logAudit('update', 'product', 'prices', 'Price advice applied after Confirm: ' + n + ' selling prices changed'); }catch(e){}
  try{ syncNowSafe(); }catch(e){}
  return n;
}
function smOpenPriceSheet(){
  var A = smPriceAdvice(), rows = A.rises.map(function(r){ return { r:r, t:r.product.name, s:tr('Cost') + ' ' + smM(r.from) + ' \u2192 ' + smM(r.cost) + ', ' + tr('margin') + ' ' + r.oldM + '% \u2192 ' + r.newM + '%', rise:true }; })
    .concat(A.low.slice(0, 100).map(function(r){ return { r:r, t:r.product.name, s:(r.below ? tr('Sells below cost') + '. ' : '') + tr('Cost') + ' ' + smM(r.cost) + ', ' + tr('margin') + ' ' + r.m + '%', rise:false }; }));
  var html = '<div class="sheet-head"><h2>' + tr('Price and margin advice') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Your target margin is') + ' ' + A.target + '%. ' + tr('Margin is the profit as a share of the selling price. After a cost rise the suggested price gives the old margin back; for the others it reaches the target. Prices are rounded up to the next 50 cents.') + '</div>' +
    (rows.length ? '<div class="rowlist">' + rows.map(function(x, i){ return '<label class="row" style="gap:8px;align-items:center;"><input type="checkbox" data-smpr="' + i + '"' + (x.rise ? ' checked' : '') + '><div class="main"><div class="title">' + esc(x.t) + (x.rise ? ' \u00b7 ' + esc(tr('cost went up')) : '') + '</div><div class="sub">' + esc(x.s) + '</div></div><div class="trail num">' + smM(x.r.sell) + ' \u2192 ' + smM(x.r.suggest) + '</div></label>'; }).join('') + '</div>' : '<div class="empty">' + tr('Every product with a cost price earns at least your target margin.') + '</div>') +
    '<div class="actions">' + (rows.length ? '<button class="btn btn-primary" id="smPrGo" type="button">' + tr('Change the ticked prices') + '</button>' : '') + '<button class="btn btn-ghost" id="smPrX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#smPrX').addEventListener('click', closeModal);
  var go = ov.querySelector('#smPrGo'); if(go) go.addEventListener('click', function(){
    var pick = []; ov.querySelectorAll('[data-smpr]').forEach(function(b){ if(b.checked) pick.push(rows[+b.getAttribute('data-smpr')].r); });
    if(!pick.length){ toast(tr('Tick the prices to change first.')); return; }
    confirmSheet(tr('Change') + ' ' + pick.length + ' ' + tr(pick.length === 1 ? 'selling price?' : 'selling prices?'), tr('The new prices are used from the next sale. Say undo the price change to put them back.'), tr('Change prices'), function(){ var n = smApplyPrices(pick); toast(n + ' ' + tr(n === 1 ? 'price changed' : 'prices changed')); });
  });
  return ov;
}

/* ============================== 6. SALES AND CASH FORECAST ==============================
 * Each day ahead is the average of that weekday over the last 8 weeks (counted from the shop's first sale, closed days as nil),
 * moved by half the change between the last 4 weeks and the 4 before (at most 10 percent either way). The range is the usual
 * swing of a week. Cash to month end: the forecast sales not on credit, less what is still to spend if this month's spending
 * is like last month's. Needs at least 14 days with sales. */
function smForecast(now){
  now = now || new Date();
  var today0 = smDay(0, now), first = Infinity, day = {};
  (State.sales || []).forEach(function(s){ var t = saleMs(s); if(t < first) first = t; var k = todayKey(new Date(t)); day[k] = (day[k] || 0) + (Number(s.total) || 0); });
  var startD = isFinite(first) ? smDay(0, new Date(first)) : today0, from56 = smDay(-56, now), hist = [];
  for(var d = new Date(Math.max(from56.getTime(), startD.getTime())); d < today0; d = smDay(1, d)) hist.push({ d:new Date(d), v:day[todayKey(d)] || 0 });
  var daysWithSales = hist.filter(function(h){ return h.v > 0; }).length;
  if(daysWithSales < 14) return { ok:false, days:daysWithSales };
  var wd = [0, 0, 0, 0, 0, 0, 0], wn = [0, 0, 0, 0, 0, 0, 0];
  hist.forEach(function(h){ wd[h.d.getDay()] += h.v; wn[h.d.getDay()]++; });
  var avg = wd.map(function(t, i){ return wn[i] ? t / wn[i] : 0; });
  var sum = function(a, b){ return hist.filter(function(h){ return h.d >= a && h.d < b; }).reduce(function(x, h){ return x + h.v; }, 0); };
  var last4 = sum(smDay(-28, now), today0), prev4 = sum(smDay(-56, now), smDay(-28, now)), trend = 1;
  if(startD <= smDay(-56, now) && prev4 > 0) trend = Math.min(1.1, Math.max(0.9, 1 + (last4 / prev4 - 1) / 2));
  var f = function(dt){ return avg[dt.getDay()] * trend;  };
  var week = 0, days = []; for(var i = 1; i <= 7; i++){ var dd = smDay(i, now), v = f(dd); week += v; days.push({ d:dd, v:smN(v) }); }
  var weeks = []; for(var w = 0; w < 8; w++){ var a = smDay(-7 * (w + 1), now), b = smDay(-7 * w, now); if(a >= startD) weeks.push(sum(a, b)); }
  var mean = weeks.length ? weeks.reduce(function(x, y){ return x + y; }, 0) / weeks.length : week, sd = weeks.length > 1 ? Math.sqrt(weeks.reduce(function(x, y){ return x + (y - mean) * (y - mean); }, 0) / (weeks.length - 1)) : 0;
  var mStart = new Date(now.getFullYear(), now.getMonth(), 1), mEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  var mtd = 0; Object.keys(day).forEach(function(k){ var t = new Date(k + 'T12:00:00'); if(t >= mStart && t < mEnd) mtd += day[k]; });
  var todaySoFar = day[todayKey(now)] || 0, rest = Math.max(0, f(today0) - todaySoFar);
  for(var x = smDay(1, now); x < mEnd; x = smDay(1, x)) rest += f(x);
  var cr = 0, all = 0; smSalesIn(smDay(-28, now), smDay(1, now)).forEach(function(s){ var t = Number(s.total) || 0; all += t; if(s.paymentMethod === 'credit') cr += t; });
  var crShare = all > 0 ? Math.max(0, Math.min(1, cr / all)) : 0;
  var lmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1), expIn = function(a, b){ return (State.expenses || []).filter(function(e){ return smIn(e.createdAt, a, b); }).reduce(function(x, e){ return x + (Number(e.amount) || 0); }, 0); };
  var lastMonthExp = expIn(lmStart, mStart), thisMonthExp = expIn(mStart, smDay(1, now)), toSpend = Math.max(0, lastMonthExp - thisMonthExp);
  var supOwed = Math.max(0, (State.supplierInvoices || []).reduce(function(x, i){ return x + (Number(i.amount) || 0); }, 0) - (State.supplierPayments || []).reduce(function(x, p){ return x + (Number(p.amount) || 0); }, 0));
  var cashIn = rest * (1 - crShare);
  return { ok:true, days:daysWithSales, trend:Math.round((trend - 1) * 100), week:smN(week), low:smN(Math.max(0, week - sd)), high:smN(week + sd), byDay:days, best:days.slice().sort(function(a, b){ return b.v - a.v; })[0],
    mtd:smN(mtd), rest:smN(rest), monthEnd:smN(mtd + rest), cashIn:smN(cashIn), creditShare:Math.round(crShare * 100), toSpend:smN(toSpend), lastMonthExp:smN(lastMonthExp), cashLeft:smN(cashIn - toSpend), supOwed:smN(supOwed), monthName:mStart.toLocaleString('en', { month:'long' }) };
}
function smForecastLines(F){
  var l = [tr('Next 7 days') + ': ' + tr('about') + ' ' + smM(F.week) + ' (' + tr('likely between') + ' ' + smM(F.low) + ' ' + tr('and') + ' ' + smM(F.high) + ')' + (F.best ? ', ' + tr('busiest') + ' ' + tr(smWd(F.best.d)) : '') + '.',
    tr('Month end') + ': ' + tr('about') + ' ' + smM(F.monthEnd) + ' ' + tr('for') + ' ' + F.monthName + ' (' + smM(F.mtd) + ' ' + tr('so far') + ').',
    tr('Cash to month end') + ': ' + tr('about') + ' ' + smM(F.cashIn) + ' ' + tr('in from sales') + (F.creditShare ? ' (' + F.creditShare + '% ' + tr('of sales are on credit and left out') + ')' : '') + ', ' + tr('about') + ' ' + smM(F.toSpend) + ' ' + tr('still to spend if this month is like last month') + ', ' + tr('leaving about') + ' ' + smM(F.cashLeft) + '.'];
  if(F.supOwed > 0) l.push(tr('You also owe suppliers') + ' ' + smM(F.supOwed) + '.');
  if(F.trend) l.push(tr('Sales are') + ' ' + (F.trend > 0 ? tr('up') : tr('down')) + ' ' + tr('on the 4 weeks before, so the forecast is moved') + ' ' + Math.abs(F.trend) + '%.');
  return l;
}
function smOpenForecastSheet(){
  var F = smForecast();
  var html = '<div class="sheet-head"><h2>' + tr('Sales and cash forecast') + '</h2></div>' +
    (F.ok ? '<div class="banner" style="display:block;">' + tr('An estimate from your own sales of the last 8 weeks, not a promise. It gets better as Pesa sees more weeks.') + '</div>' +
      '<div class="rowlist">' + smForecastLines(F).map(function(t){ return '<div class="row"><div class="main"><div class="title">' + esc(t) + '</div></div></div>'; }).join('') + '</div>' +
      '<div class="section-title">' + tr('Day by day') + '</div><div class="rowlist">' + F.byDay.map(function(x){ return '<div class="row"><div class="main"><div class="title">' + esc(tr(smWd(x.d))) + ' ' + esc(fmtDay(x.d.toISOString())) + '</div></div><div class="trail num">' + smM(x.v) + '</div></div>'; }).join('') + '</div>'
      : '<div class="empty">' + tr('Pesa needs at least 14 days with sales to forecast. So far it has') + ' ' + F.days + '.</div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="smFcX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html); ov.querySelector('#smFcX').addEventListener('click', closeModal); return ov;
}

/* ---- the daily job and alerts for 3, 4 and 6 ---- */
function smJobsMore(now){
  now = now || new Date();
  if(!agentCanRun() || !agentReady() || !smPro()) return;
  var day = todayKey(now), A = smPriceAdvice(now), fresh = A.rises.filter(function(r){ return todayKey(new Date(r.at)) === day; });
  if(fresh.length){
    var body = fresh.slice(0, 3).map(function(r){ return r.product.name + ': ' + tr('cost') + ' ' + smM(r.from) + ' \u2192 ' + smM(r.cost) + ', ' + tr('price') + ' ' + smM(r.sell) + ' \u2192 ' + smM(r.suggest); }).join('. ') + '.';
    if(agentNote('sm-price-' + day, { kind:'smart', level:'med', title:fresh.length + ' ' + tr(fresh.length === 1 ? 'cost went up: check the price' : 'costs went up: check the prices'), body:body, status:'done', go:'sm:price', label:'Open price advice' })) agentTellOwner(tr('Costs went up: check the prices'), body, false);
  }
}
function smAlertsMore(){
  var al = []; if(!smStaff() || !smPro()) return al;
  var A = smPriceAdvice(), wk = Date.now() - 7 * SM_DAY, r = A.rises.filter(function(x){ return new Date(x.at).getTime() >= wk; }), below = A.low.filter(function(x){ return x.below; });
  if(r.length) al.push({ id:'sm-price', level:'med', title:r.length + ' ' + tr(r.length === 1 ? 'price earns less after a cost rise' : 'prices earn less after a cost rise'), body:r.slice(0, 3).map(function(x){ return x.product.name + ' ' + smM(x.sell) + ' \u2192 ' + smM(x.suggest); }).join(', '), go:'sm:price', label:'Open price advice' });
  if(below.length) al.push({ id:'sm-below', level:'high', title:below.length + ' ' + tr(below.length === 1 ? 'product sells below cost' : 'products sell below cost'), body:below.slice(0, 3).map(function(x){ return x.product.name + ' ' + smM(x.sell) + ', ' + tr('cost') + ' ' + smM(x.cost); }).join(', '), go:'sm:price', label:'Open price advice' });
  return al;
}
function smGoMore(k){ if(k === 'price') smOpenPriceSheet(); else if(k === 'reorder') smOpenReorderSheet(); else if(k === 'forecast') smOpenForecastSheet(); }
function smParseMore(q){
  var m;
  var gate = function(){ if(!smStaff()) return { text:tr('Only the owner or a manager can see this.') }; if(!smPro()) return smProNo(); return null; };
  if(/^(?:(?:blaze|please)[\s,]+)*(?:smart reorder|reorder amounts?|how much (?:should|must) i (?:order|buy|reorder)(?: of each)?|(?:what|how much) to (?:order|reorder|buy)(?: and how much)?|order amounts?)$/.test(q)){
    var g1 = gate(); if(g1) return g1;
    var list = smReorder();
    if(!list.length) return { text:tr('Nothing needs ordering right now. Every product has enough until the next delivery and a safety amount.') };
    return { text:list.length + ' ' + tr(list.length === 1 ? 'product needs ordering.' : 'products need ordering.') + ' ' + tr('Amounts last') + ' ' + smCover() + ' ' + tr('days after delivery.'), lines:list.slice(0, 4).map(function(r){ return r.product.name + ': ' + tr('order') + ' ' + r.qty + ' (' + r.stock + ' ' + tr('left') + ', ' + r.why + ')'; }), confirmLabel:'Open the list', confirm:function(){ setTimeout(smOpenReorderSheet, 300); return tr('Opening smart reorder.'); } };
  }
  if((m = q.match(/^(?:(?:blaze|please)[\s,]+)*(?:make|set|change)\s+(?:the\s+|my\s+)?(?:orders?|reorders?|stock)\s+(?:to\s+)?last\s+(\d{1,2})\s+days$/))){
    var cv = +m[1]; if(cv < 3 || cv > 90) return { text:tr('Choose between 3 and 90 days.') };
    try{ localStorage.setItem('pesa_sm_cover', String(cv)); }catch(e){} return { text:tr('Done. Reorder amounts now last') + ' ' + cv + ' ' + tr('days after delivery.') };
  }
  if(/^(?:(?:blaze|please)[\s,]+)*(?:(?:show|what is|which (?:products|stock) (?:is|are))\s+)?(?:overstock(?:ed)?|too much stock|over ?stocked(?: products)?|what am i over ?buying|where (?:is|am i keeping) too much stock)$/.test(q)){
    var g2 = gate(); if(g2) return g2;
    var ov = smOverstock();
    if(!ov.length) return { text:tr('No product has more than 90 days of stock at today\u2019s pace.') };
    return { text:ov.length + ' ' + tr(ov.length === 1 ? 'product has' : 'products have') + ' ' + tr('more than 90 days of stock, about') + ' ' + smM(ov.reduce(function(x, o){ return x + o.tied; }, 0)) + ' ' + tr('at cost') + '.', lines:ov.slice(0, 4).map(function(o){ return o.product.name + ': ' + o.stock + ' ' + tr('in stock') + (isFinite(o.days) ? ', ' + tr('about') + ' ' + Math.round(o.days) + ' ' + tr('days') : ''); }), confirmLabel:'Open the list', confirm:function(){ setTimeout(smOpenReorderSheet, 300); return tr('Opening the list.'); } };
  }
  if((m = q.match(/^(?:(?:blaze|please)[\s,]+)*(?:set|make|change)\s+(?:my\s+|the\s+)?target\s+margin\s+(?:to\s+)?(\d{1,2}(?:[.,]\d)?)\s*(?:%|percent)?$/))){
    var tv = parseFloat(m[1].replace(',', '.')); if(!(tv >= 1 && tv <= 90)) return { text:tr('Choose a margin between 1 and 90 percent.') };
    try{ localStorage.setItem('pesa_sm_margin', String(tv)); }catch(e){} return { text:tr('Done. Your target margin is') + ' ' + tv + '%. ' + tr('Say price advice to see which prices earn less.') };
  }
  if(/^(?:(?:blaze|please)[\s,]+)*(?:(?:apply|use|accept)\s+(?:the\s+)?(?:suggested|new|advised)\s+prices|(?:update|fix|change)\s+(?:the\s+)?prices\s+(?:after|for)\s+(?:the\s+)?cost\s+(?:rises?|increases?))$/.test(q)){
    var g3 = gate(); if(g3) return g3;
    var A0 = smPriceAdvice();
    if(!A0.rises.length) return { text:tr('No price needs changing after a cost rise. Say price advice to see products below your target margin.') };
    return { text:tr('Change these') + ' ' + A0.rises.length + ' ' + tr(A0.rises.length === 1 ? 'price so it earns the margin it had before the cost went up?' : 'prices so they earn the margin they had before the cost went up?'), lines:A0.rises.slice(0, 8).map(function(r){ return r.product.name + ': ' + smM(r.sell) + ' \u2192 ' + smM(r.suggest); }),
      confirmLabel:'Change prices', confirm:function(){ var n = smApplyPrices(A0.rises); return n + ' ' + tr(n === 1 ? 'price changed.' : 'prices changed.') + ' ' + tr('Say undo the price change to put them back.'); } };
  }
  if(/^(?:(?:blaze|please)[\s,]+)*(?:(?:show|give|open|get|check)\s+(?:me\s+)?(?:the\s+|my\s+)?)?(?:price (?:and margin )?advice|margin (?:advice|check)|(?:check|show) (?:my )?margins|which (?:prices|products) (?:are too (?:low|cheap)|earn too little|make too little|must go up)|what prices should i (?:change|raise|put up)|(?:cost|price) (?:rises|increases)|did (?:any )?costs? go up|am i selling (?:anything )?below cost|low margins?)$/.test(q)){
    var g4 = gate(); if(g4) return g4;
    var A = smPriceAdvice(), lines = A.rises.slice(0, 3).map(function(r){ return r.product.name + ': ' + tr('cost') + ' ' + smM(r.from) + ' \u2192 ' + smM(r.cost) + ', ' + tr('suggest') + ' ' + smM(r.suggest) + ' (' + tr('now') + ' ' + smM(r.sell) + ')'; })
      .concat(A.low.slice(0, Math.max(1, 4 - A.rises.length)).map(function(r){ return r.product.name + ': ' + (r.below ? tr('below cost') + ', ' : '') + r.m + '% ' + tr('margin') + ', ' + tr('suggest') + ' ' + smM(r.suggest) + ' (' + tr('now') + ' ' + smM(r.sell) + ')'; }));
    if(!A.rises.length && !A.low.length) return { text:tr('Every product with a cost price earns at least your target margin of') + ' ' + A.target + '%.' };
    var bl = A.low.filter(function(x){ return x.below; }).length;
    return { text:((A.rises.length ? A.rises.length + ' ' + tr(A.rises.length === 1 ? 'price earns less after a cost rise' : 'prices earn less after a cost rise') + '. ' : '') + (A.low.length ? A.low.length + ' ' + tr(A.low.length === 1 ? 'product is' : 'products are') + ' ' + tr('below your target margin of') + ' ' + A.target + '%' + (bl ? ', ' + bl + ' ' + tr('below cost') : '') + '.' : '')).trim(), lines:lines, confirmLabel:'Open price advice', confirm:function(){ setTimeout(smOpenPriceSheet, 300); return tr('Opening price advice. Tick the prices to change.'); } };
  }
  if(/^(?:(?:blaze|please)[\s,]+)*(?:(?:show|give|open|get|make|do)\s+(?:me\s+)?(?:a\s+|the\s+|my\s+)?)?(?:(?:sales|cash|money|sales and cash) )?(?:forecast|projection|prediction)s?(?: for (?:next week|the month|month end|this month))?$|^(?:how much|what) (?:will|might|could) (?:i|we) (?:sell|make|take)(?: next week| this month| by month end| this week)?$|^(?:will|do) (?:i|we) have enough (?:cash|money)(?: (?:this month|for the month|at month end))?$|^(?:month end|next week'?s?) (?:sales|forecast)$/.test(q)){
    var g5 = gate(); if(g5) return g5;
    var F = smForecast();
    if(!F.ok) return { text:tr('I need at least 14 days with sales to forecast. So far there are') + ' ' + F.days + '. ' + tr('Ask me again when Pesa has seen more days.') };
    return { text:tr('Forecast from your own sales of the last 8 weeks, an estimate and not a promise.'), lines:smForecastLines(F), confirmLabel:'Day by day', confirm:function(){ setTimeout(smOpenForecastSheet, 300); return tr('Opening the forecast.'); } };
  }
  if(typeof smParseInvoice === 'function') return smParseInvoice(q);
  return null;
}

(function(){
  if(typeof agentTick === 'function'){ var at = agentTick; agentTick = function(){ var r = at.apply(this, arguments); try{ smJobs(); }catch(e){} try{ if(typeof smJobsMore === 'function') smJobsMore(); }catch(e){} return r; }; }
  if(typeof smartAlerts === 'function'){ var sa = smartAlerts; smartAlerts = function(){ var al = sa.apply(this, arguments); try{ al = al.concat(smAlerts()); }catch(e){} try{ if(typeof smAlertsMore === 'function') al = al.concat(smAlertsMore()); }catch(e){} return al; }; }
  if(typeof openSmartSection === 'function'){ var os = openSmartSection; openSmartSection = function(k){ if(typeof k === 'string' && k.indexOf('sm:') === 0){ smGo(k.slice(3)); return; } return os.apply(this, arguments); }; }
  if(typeof reorderSuggestions === 'function'){ var rs0 = reorderSuggestions; SM.oldReorder = rs0; reorderSuggestions = function(){ try{ return smReorder(); }catch(e){ return rs0.apply(this, arguments); } }; }
  if(typeof agentParse === 'function'){ var ap = agentParse; agentParse = function(raw){ var r = null; try{ r = smParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); }; }
  try{ window.PesaSmart = { morning:smMorning, loss:smLoss, reorder:smReorder, overstock:smOverstock, prices:smPriceAdvice, forecast:smForecast, parse:smParse, jobs:smJobs, alerts:smAlerts }; }catch(e){}
})();

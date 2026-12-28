/* Smart tools: every page agent has its own (owner, 2026-12-27: "give all agents there own smart tools").
 * A tool reads the shop's own records on this device and answers at once, with no internet and no model. It changes nothing by itself:
 * its buttons hand a normal sentence to Blaze, or open a page, so every save still shows Confirm.
 * [name, function that gives { text, lines, next:[[button, sentence]], run }]. Pages that only show information have no tools. */
var _atList = null;
function atHot(r, n){ r.hot = n; return r; }      // n things need the owner
function atDays(n){ return smFigures(smDay(-n + 1), smDay(1)); }
function atAgo(iso){ return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000); }
function atSay(text, lines, next, run){ return { text:text, lines:(lines || []).slice(0, 8), next:next || [], run:run || null }; }
function atGroup(list, key, val){
  var m = {}; (list || []).forEach(function(x){ var k = key(x); if(k) m[k] = smN((m[k] || 0) + (Number(val(x)) || 0)); });
  return Object.keys(m).map(function(k){ return { k:k, v:m[k] }; }).sort(function(a, b){ return b.v - a.v; });
}
function atMonth(off){ var d = new Date(); return [new Date(d.getFullYear(), d.getMonth() + off, 1), new Date(d.getFullYear(), d.getMonth() + off + 1, 1)]; }
function atSold(days){ return smSalesIn(smDay(-days + 1), smDay(1)).filter(function(s){ return !s.refundOf; }); }
/* ---- selling ---- */
function atBest(){
  var it = atDays(30).items; if(!it.length) return atSay(tr('Nothing was sold in the last 30 days, so there is nothing to compare yet.'));
  return atSay(tr('Your best sellers in the last 30 days') + ':', it.slice(0, 5).map(function(r, i){ return (i + 1) + '. ' + r.name + ': ' + brQ(r.qty) + ' ' + tr('sold') + ', ' + smM(r.rev) + ', ' + tr('profit') + ' ' + smM(r.profit); }));
}
function atHours(){
  var s = atSold(28); if(s.length < 10) return atSay(tr('I need at least 10 sales in the last 28 days to see your busy hours. There are') + ' ' + s.length + '.');
  var I = computeSalesInsights(s), wd = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], top = function(a){ return a.map(function(v, i){ return { i:i, v:v }; }).filter(function(x){ return x.v > 0; }).sort(function(x, y){ return y.v - x.v; }).slice(0, 3); };
  return atSay(tr('Your busiest times in the last 28 days') + ':', top(I.byHour).map(function(x){ return ('0' + x.i).slice(-2) + ':00: ' + smM(x.v); }).concat(top(I.byDow).map(function(x){ return tr(wd[x.i]) + ': ' + smM(x.v); })));
}
function atTogether(){
  var m = {}, one = {}; atSold(90).forEach(function(s){ var n = {}; (s.items || []).forEach(function(i){ if(i.productId && i.qty > 0) n[i.name] = 1; }); var k = Object.keys(n).sort(); k.forEach(function(a, x){ one[a] = (one[a] || 0) + 1; for(var y = x + 1; y < k.length; y++){ var p = a + '\u0001' + k[y]; m[p] = (m[p] || 0) + 1; } }); });
  var l = Object.keys(m).filter(function(p){ return m[p] >= 2; }).sort(function(a, b){ return m[b] - m[a]; }).slice(0, 5); if(!l.length) return atSay(tr('No two products were bought together more than once in the last 90 days.'));
  return atSay(tr('Bought together most often in the last 90 days. Put them next to each other') + ':', l.map(function(p){ var a = p.split('\u0001'); return a.join(' + ') + ': ' + m[p] + ' ' + tr('times'); }));
}
/* ---- stock ---- */
function atOrder(){
  var l = smReorderList(); if(!l.length) return atSay(tr('Nothing needs ordering right now.'));
  return atHot(atSay(l.length + ' ' + tr(l.length === 1 ? 'product needs ordering.' : 'products need ordering.'), l.slice(0, 6).map(function(r){ return r.product.name + ': ' + tr('order') + ' ' + r.qty + ', ' + tr('In stock now') + ': ' + r.stock + (isFinite(r.daysLeft) ? ', ' + tr('lasts about') + ' ' + Math.max(0, Math.floor(r.daysLeft)) + ' ' + tr('days') : ''); }), (State.suppliers || []).length ? [['Order these', function(){ smDraftOrder(l); }]] : [['Add a supplier', 'add a supplier']]), l.length);
}
function atSlow(){
  var l = smSlow(30); if(!l.length) return atSay(tr('Everything in stock sold in the last 30 days, or is too new to tell.'));
  return atSay(l.length + ' ' + tr(l.length === 1 ? 'product did not sell in 30 days.' : 'products did not sell in 30 days.') + ' ' + tr('Money tied up in it') + ': ' + smM(l.reduce(function(a, x){ return a + x.tied; }, 0)) + '.', l.slice(0, 6).map(function(x){ return x.product.name + ': ' + brQ(x.qty) + ' ' + tr('in stock') + ', ' + smM(x.tied); }), [['Put the first on special', 'put ' + l[0].product.name + ' on special']]);
}
function atPrices(){
  var A = smPriceAdvice(), l = A.rises.concat(A.low); if(!l.length) return atSay(tr('Your prices look healthy. No product is below your target margin of') + ' ' + A.target + '%.');
  return atHot(atSay(l.length + ' ' + tr(l.length === 1 ? 'price to look at.' : 'prices to look at.'), l.slice(0, 6).map(function(x){ return x.product.name + ': ' + smM(x.sell) + ', ' + tr('cost') + ' ' + smM(x.cost) + ', ' + tr('advice') + ' ' + smM(x.suggest); }), [['Change the first price', 'change price of ' + l[0].product.name + ' to ' + l[0].suggest], ['See all prices', function(){ smOpenPriceSheet(); }]]), l.length);
}
function atGaps(){
  var P = (State.products || []).filter(function(p){ return !p.demo; }), c = P.filter(function(p){ return !(Number(p.costPrice) > 0); }), s = P.filter(function(p){ return !(Number(p.sellPrice) > 0); }), b = P.filter(function(p){ return !p.barcode; }), nm = function(l){ return l.slice(0, 4).map(function(p){ return p.name; }).join(', ') + (l.length > 4 ? ' +' + (l.length - 4) : ''); };
  var L = []; if(s.length) L.push(tr('No selling price') + ' (' + s.length + '): ' + nm(s)); if(c.length) L.push(tr('No cost price, so profit is wrong') + ' (' + c.length + '): ' + nm(c)); if(b.length) L.push(tr('No barcode') + ' (' + b.length + '): ' + nm(b));
  return L.length ? atHot(atSay(tr('These products are not complete') + ':', L), P.filter(function(p){ return s.indexOf(p) > -1 || c.indexOf(p) > -1; }).length) : atSay(tr('Every product has a price, a cost and a barcode.'));
}
function atCount(){
  var last = (State.stockTakes || []).filter(function(t){ return t.status === 'posted' && t.postedAt; }).sort(function(a, b){ return String(b.postedAt).localeCompare(String(a.postedAt)); })[0], v = {}; atDays(30).items.forEach(function(r){ v[r.id] = r.qty; });
  var l = (State.products || []).filter(function(p){ return !p.demo && p.stockQty != null; }).map(function(p){ return { p:p, w:(Number(p.stockQty) || 0) * (Number(p.costPrice) || 0) + (v[p.id] || 0) * (Number(p.costPrice) || 0), bad:Number(p.stockQty) < 0 }; }).sort(function(a, b){ return (b.bad - a.bad) || b.w - a.w; }).slice(0, 5);
  return atSay((last ? tr('Your last stock take was') + ' ' + atAgo(last.postedAt) + ' ' + tr('days ago.') : tr('You have not posted a stock take yet.')) + ' ' + tr('Count these first, most money is in them') + ':', l.map(function(x, i){ return (i + 1) + '. ' + x.p.name + ': ' + tr('Pesa says') + ' ' + brQ(x.p.stockQty); }));
}
/* ---- customers ---- */
function atRemind(){
  var l = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }).map(function(c){ return { c:c, d:customerDaysLate(c) || 0 }; }).sort(function(a, b){ return b.c.balance * (1 + b.d / 30) - a.c.balance * (1 + a.d / 30); }); if(!l.length) return atSay(tr('Nobody owes you anything right now.'));
  return atHot(atSay(tr('Remind these customers first') + ':', l.slice(0, 5).map(function(x, i){ return (i + 1) + '. ' + x.c.name + ': ' + smM(x.c.balance) + (x.d > 0 ? ', ' + x.d + ' ' + tr('days') : ''); }), l.slice(0, 2).map(function(x){ return [tr('Remind') + ' ' + x.c.name, 'send ' + x.c.name + ' a reminder']; })), l.filter(function(x){ return x.d >= 30; }).length);
}
function atTop(){
  var l = atGroup(atSold(90), function(s){ return s.customerId ? s.customerName : ''; }, function(s){ return s.total; }); if(!l.length) return atSay(tr('No sale in the last 90 days has a customer name on it. Choose the customer at the till, then I can tell you who buys most.'));
  return atSay(tr('Your best customers in the last 90 days') + ':', l.slice(0, 5).map(function(x, i){ return (i + 1) + '. ' + x.k + ': ' + smM(x.v); }), [[tr('WhatsApp') + ' ' + l[0].k, 'whatsapp ' + l[0].k]]);
}
function atQuiet(){
  var last = {}; (State.sales || []).forEach(function(s){ if(s.customerId && !s.refundOf){ var t = saleMs(s); if(!(last[s.customerId] > t)) last[s.customerId] = t; } });
  var l = (State.customers || []).filter(function(c){ return last[c.id] && Date.now() - last[c.id] > 30 * 86400000; }).map(function(c){ return { c:c, d:Math.floor((Date.now() - last[c.id]) / 86400000) }; }).sort(function(a, b){ return a.d - b.d; }); if(!l.length) return atSay(tr('No regular customer has gone quiet.'));
  return atSay(tr('These customers bought before, but not in the last 30 days') + ':', l.slice(0, 6).map(function(x){ return x.c.name + ': ' + x.d + ' ' + tr('days'); }), [[tr('WhatsApp') + ' ' + l[0].c.name, 'whatsapp ' + l[0].c.name]]);
}
function atLimit(){ var l = overLimitCustomers(); return l.length ? atHot(atSay(tr('Over their credit limit') + ':', l.map(function(c){ return c.name + ': ' + smM(c.balance) + ' / ' + smM(c.creditLimit); }), [[tr('Remind') + ' ' + l[0].name, 'send ' + l[0].name + ' a reminder']]), l.length) : atSay(tr('No customer is over the credit limit.')); }
/* ---- money out ---- */
function atSpend(){
  var a = atMonth(0), b = atMonth(-1), g = function(r){ return atGroup((State.expenses || []).filter(function(e){ return smIn(e.createdAt, r[0], r[1]); }), function(e){ return e.category || tr('Other'); }, function(e){ return e.amount; }); }, A = g(a), B = g(b), sum = function(l){ return l.reduce(function(x, y){ return x + y.v; }, 0); };
  if(!A.length && !B.length) return atSay(tr('No expenses this month or last month yet.'));
  return atSay(tr('This month so far') + ': ' + smM(sum(A)) + '. ' + tr('All of last month') + ': ' + smM(sum(B)) + '.', A.slice(0, 6).map(function(x){ var o = B.find(function(y){ return y.k === x.k; }); return tr(x.k) + ': ' + smM(x.v) + ' (' + tr('last month') + ' ' + smM(o ? o.v : 0) + ')'; }));
}
function atDouble(){
  var l = (State.expenses || []).filter(function(e){ return e.createdAt && atAgo(e.createdAt) <= 60; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); }), out = [];
  l.forEach(function(e, i){ for(var j = i + 1; j < l.length; j++){ var f = l[j]; if(new Date(f.createdAt) - new Date(e.createdAt) > 3 * 86400000) break; if(Number(f.amount) === Number(e.amount) && f.category === e.category){ out.push(tr(e.category) + ': ' + smM(e.amount) + ', ' + fmtDay(e.createdAt) + ' ' + tr('and') + ' ' + fmtDay(f.createdAt)); break; } } });
  return out.length ? atHot(atSay(tr('These may be entered twice. Check them') + ':', out), out.length) : atSay(tr('No expense looks entered twice in the last 60 days.'));
}
/* ---- till, losses, safety ---- */
function atTill(){ var L = smLoss(smDay(-29), smDay(1)); return atHot(atSay(tr('Cash and stock gaps in the last 30 days') + ':', smLossLines(L)), L.flags.length); }
function atDrawer(){
  var l = (State.tillSessions || []).filter(function(t){ return t.status === 'open'; }); if(!l.length) return atSay(tr('No till is open right now.'), [], [['Open the till', 'open the till']]);
  return atSay(tr('This much cash should be in the drawer now') + ':', l.map(function(t){ return smWho(t.cashierName) + ': ' + (tillBlind(t) ? tr('Count first') : smM(tillExpected(t, tillTotals(t.id)))); }));
}
function atLost(){
  var l = (State.wastage || []).filter(function(w){ return smIn(w.createdAt, smDay(-29), smDay(1)); }), v = function(w){ return (Number(w.qty) || 0) * (Number(w.unitCost) || 0); }; if(!l.length) return atSay(tr('No wastage was recorded in the last 30 days.'));
  var p = atGroup(l, function(w){ return w.productName; }, v), r = atGroup(l, function(w){ return w.reason; }, v);
  return atSay(tr('Lost in the last 30 days, at cost') + ': ' + smM(l.reduce(function(a, w){ return a + v(w); }, 0)) + '.', p.slice(0, 5).map(function(x){ return x.k + ': ' + smM(x.v); }).concat(r.slice(0, 3).map(function(x){ return tr('Reason') + ': ' + tr(x.k) + ', ' + smM(x.v); })));
}
function atRisk(){ var l = smartRiskFlags(); return l.length ? atHot(atSay(tr('Worth checking. These are signs, not proof') + ':', l.map(function(f){ return f.title + '. ' + f.body; })), l.length) : atSay(tr('Nothing unusual found in the last 30 days.')); }
function atChanges(){ var l = (State.auditLog || []).filter(function(a){ return a.createdAt && atAgo(a.createdAt) < 7; }); return l.length ? atSay(l.length + ' ' + tr('actions in the last 7 days, by person') + ':', atGroup(l, function(a){ return a.userName || tr('Not recorded'); }, function(){ return 1; }).map(function(x){ return x.k + ': ' + x.v; })) : atSay(tr('No actions in the last 7 days.')); }
/* ---- people ---- */
function atWeekHours(){
  var from = smDay(-6), m = {}; (State.clockLogs || []).forEach(function(l){ if(new Date(l.inAt) >= from) m[l.userName || ''] = (m[l.userName || ''] || 0) + clockMs(l); }); var k = Object.keys(m).sort(function(a, b){ return m[b] - m[a]; }); if(!k.length) return atSay(tr('Nobody clocked in during the last 7 days.'));
  return atSay(tr('Hours worked in the last 7 days') + ':', k.map(function(n){ return n + ': ' + fmtHM(m[n]); }));
}
function atStaffSales(){
  var l = atSold(30), g = atGroup(l, function(s){ return s.cashierName || tr('Not recorded'); }, function(s){ return s.total; }); if(!g.length) return atSay(tr('Nothing was sold in the last 30 days, so there is nothing to compare yet.'));
  return atSay(tr('Sales per person in the last 30 days') + ':', g.map(function(x){ var n = l.filter(function(s){ return (s.cashierName || tr('Not recorded')) === x.k; }).length; return x.k + ': ' + smM(x.v) + ', ' + n + ' ' + tr(n === 1 ? 'sale' : 'sales') + ', ' + smM(x.v / n) + ' ' + tr('each'); }));
}
function atOnNow(){ var l = (State.clockLogs || []).filter(function(x){ return !x.outAt && Date.now() - new Date(x.inAt) < 16 * 3600000; }); return l.length ? atSay(tr('Clocked in right now') + ':', l.map(function(x){ return x.userName + ': ' + fmtHM(clockMs(x)); })) : atSay(tr('Nobody is clocked in right now.')); }
function atUnread(){ var l = unreadMessages(); return l.length ? atHot(atSay(l.length + ' ' + tr(l.length === 1 ? 'message you have not read.' : 'messages you have not read.'), l.slice(0, 5).map(function(m){ return (m.fromName || '') + ': ' + String(m.title || m.body || '').slice(0, 70); })), l.length) : atSay(tr('You have read every message.')); }
/* ---- paper, suppliers, places ---- */
function atOwedInv(){
  var t = todayKey(), l = (State.invoices || []).filter(function(i){ return i.type === 'invoice' && !i.paid && !/^(?:paid|void|cancelled)$/.test(i.status || ''); }).sort(function(a, b){ return String(a.dueDateStr || '9').localeCompare(String(b.dueDateStr || '9')); }); if(!l.length) return atSay(tr('Every invoice is paid.'));
  var late = l.filter(function(i){ return i.dueDateStr && i.dueDateStr < t; });
  return atHot(atSay(l.length + ' ' + tr(l.length === 1 ? 'invoice is not paid' : 'invoices are not paid') + ', ' + smM(l.reduce(function(a, i){ return a + (Number(i.total) || 0); }, 0)) + '. ' + tr('Past the due date') + ': ' + late.length + '.', l.slice(0, 6).map(function(i){ return (i.number || '') + ' ' + (i.billToName || '') + ': ' + smM(i.total) + (i.dueDateStr ? ', ' + tr(i.dueDateStr < t ? 'was due' : 'due') + ' ' + fmtDateNice(i.dueDateStr) : ''); })), late.length);
}
function atOweSup(){
  var l = (State.suppliers || []).map(function(s){ return { s:s, v:rcSupplierData(s.id).owed }; }).filter(function(x){ return x.v > 0.004; }).sort(function(a, b){ return b.v - a.v; }); if(!l.length) return atSay(tr('You owe no supplier anything, from the invoices you entered.'));
  return atSay(tr('You owe your suppliers') + ' ' + smM(l.reduce(function(a, x){ return a + x.v; }, 0)) + '.', l.slice(0, 6).map(function(x){ return x.s.name + ': ' + smM(x.v); }), [[tr('Pay') + ' ' + l[0].s.name, 'pay supplier ' + l[0].s.name + ' ' + l[0].v]]);
}
function atRises(){ var l = smPriceAdvice().rises; return l.length ? atHot(atSay(tr('These cost you more than before') + ':', l.slice(0, 6).map(function(x){ return x.product.name + ': ' + smM(x.from) + ' ' + tr('to') + ' ' + smM(x.cost) + ', ' + tr('advice') + ' ' + smM(x.suggest); }), [['Change the first price', 'change price of ' + l[0].product.name + ' to ' + l[0].suggest]]), l.length) : atSay(tr('No cost price went up in the last 60 days.')); }
function atWaiting(){
  var l = (State.purchaseOrders || []).filter(function(o){ return o.status === 'ordered' || o.status === 'draft'; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); }); if(!l.length) return atSay(tr('No order is waiting.'));
  return atSay(l.length + ' ' + tr(l.length === 1 ? 'order is not finished.' : 'orders are not finished.'), l.slice(0, 6).map(function(o){ return lkSupName(o.supplierId) + ': ' + smM(rcPoTotal(o)) + ', ' + tr(o.status === 'draft' ? 'still a draft' : 'on its way') + ', ' + atAgo(o.createdAt) + ' ' + tr('days'); }));
}
function atBranch(){
  var B = State.branches || []; if(!B.length) return atSay(tr('You have one shop. Add a branch to compare them.'), [], [['Add a branch', 'open branches']]);
  var g = atGroup(atSold(30), function(s){ return s.branchId || '-'; }, function(s){ return s.total; });
  return atSay(tr('Sales per branch in the last 30 days') + ':', B.map(function(b){ var x = g.find(function(y){ return y.k === b.id; }); return b.name + ': ' + smM(x ? x.v : 0); }).concat(g.filter(function(y){ return y.k === '-'; }).map(function(y){ return tr('No branch chosen') + ': ' + smM(y.v); })));
}
function atVouch(){
  var o = voucherSummary().filter(function(p){ return p.owed > 0.004; }), g = (State.giftCards || []).filter(function(x){ return !pwrGiftExpired(x); }).reduce(function(a, x){ return a + Math.max(0, pwrGiftBalance(x.id)); }, 0);
  return atSay(tr('Gift vouchers not used yet') + ': ' + smM(g) + '. ' + (o.length ? tr('Voucher platforms owe you') + ':' : tr('No voucher platform owes you anything.')), o.map(function(p){ return p.platform + ': ' + smM(p.owed); }));
}
/* ---- the whole shop ---- */
function atWeek(){
  var n = new Date(), a = smFigures(smDay(-6), smDay(1)), b = smFigures(smDay(-13), smDay(-6)); if(!a.count && !b.count) return atSay(tr('Nothing was sold in the last 14 days, so there is nothing to compare yet.'));
  return atSay(tr('Last 7 days') + ': ' + smM(a.revenue) + (b.revenue > 0 ? ', ' + smPct(a.revenue, b.revenue) + ' ' + tr('the 7 days before') : '') + '.', [tr('Profit before expenses') + ': ' + smM(a.profit) + ' (' + tr('before') + ' ' + smM(b.profit) + ')', tr('Sales') + ': ' + a.count + ' (' + tr('before') + ' ' + b.count + ')', tr('Each sale') + ': ' + smM(a.count ? a.revenue / a.count : 0) + ' (' + tr('before') + ' ' + smM(b.count ? b.revenue / b.count : 0) + ')']);
}
function atAhead(){ var F = smForecast(); return F.ok ? atSay(tr('What to expect, from your own sales') + ':', smForecastLines(F)) : atSay(tr('I need at least 14 days with sales to look ahead. There are') + ' ' + F.days + '.'); }
function atPromo(){
  var R = {}; atDays(30).items.forEach(function(r){ R[r.id] = r.qty; });
  var l = (State.products || []).filter(function(p){ return !p.demo && Number(p.stockQty) >= 5 && Number(p.costPrice) > 0; }).map(function(p){ return { p:p, m:dpMargin(p, Number(p.sellPrice) || 0, Number(p.costPrice)) || 0, q:R[p.id] || 0 }; }).filter(function(x){ return x.m >= 15; }).sort(function(a, b){ return a.q / a.p.stockQty - b.q / b.p.stockQty || b.m - a.m; }).slice(0, 5);
  return l.length ? atSay(tr('Good to advertise: enough in stock, and room in the price') + ':', l.map(function(x){ return x.p.name + ': ' + brQ(x.p.stockQty) + ' ' + tr('in stock') + ', ' + tr('margin') + ' ' + Math.round(x.m) + '%'; }), [[tr('Special on') + ' ' + l[0].p.name, 'put ' + l[0].p.name + ' on special']]) : atSay(tr('No product has both enough stock and enough margin to advertise.'));
}
function atProfile(){
  var c = State.company || {}, need = [['phone', 'Business phone', 'set my business phone'], ['email', 'Business email', 'set my business email'], ['address', 'Address', 'set my business address']].filter(function(x){ return !String(c[x[0]] || '').trim(); }); if(!(State.settings || {}).logoDataUrl) need.push(['logo', 'Logo', 'upload my logo']);
  return need.length ? atHot(atSay(tr('These go on your invoices and are still empty') + ':', need.map(function(x){ return tr(x[1]); }), need.slice(0, 3).map(function(x){ return [x[1], x[2]]; })), need.length) : atSay(tr('Your business details are complete.'));
}
function atNoMail(){ var l = (State.customers || []).filter(function(c){ return !c.email; }); return (State.customers || []).length ? atSay(l.length + ' / ' + State.customers.length + ' ' + tr('customers have no email address saved.'), l.slice(0, 6).map(function(c){ return c.name; })) : atSay(tr('There are no customers yet.'), [], [['Add a customer', 'add a customer']]); }
function atMine(){
  var me = State.session || {}, l = smSalesIn(smDay(0), smDay(1)).filter(function(s){ return !s.refundOf && s.cashierName === me.name; }), h = (State.clockLogs || []).filter(function(x){ return x.userId === me.userId && new Date(x.inAt) >= smDay(-6); }).reduce(function(a, x){ return a + clockMs(x); }, 0);
  return atSay(tr('Your day') + ':', [tr('Your sales today') + ': ' + l.length + ', ' + smM(l.reduce(function(a, s){ return a + (Number(s.total) || 0); }, 0)), tr('Your hours in the last 7 days') + ': ' + fmtHM(h)]);
}
function atAsk(q){ var f = function(){ var r = docSmartParse(q) || {}; return { text:r.text || '', lines:r.lines || [], next:[], run:r.run || null }; }; f.ask = true; return f; }

/* which tools belong to which agent (the key of its page) */
function atTools(){
  if(_atList) return _atList;
  var best = ['Best sellers', atBest], hours = ['Busy hours', atHours], tog = ['Bought together', atTogether], ord = ['What to order', atOrder], slow = ['Not selling', atSlow], pr = ['Prices to fix', atPrices], gaps = ['Missing product details', atGaps], ahead = ['Look ahead', atAhead], week = ['This week and last week', atWeek], risk = ['Unusual activity', atRisk],
    cnt = ['Count these first', atCount], till = ['Cash and stock gaps', atTill], prof = ['Missing business details', atProfile], wait = ['Orders waiting', atWaiting], own = ['Who I owe', atOweSup], promo = ['What to advertise', atPromo], rem = ['Who to remind', atRemind];
  _atList = { 'tab-sell':[best, hours, tog, promo], terminal:[best, hours, tog], 'tab-stock':[ord, slow, pr, gaps], 'tab-credit':[rem, ['Best customers', atTop], ['Gone quiet', atQuiet], ['Over the limit', atLimit]],
    'tab-expenses':[['Spending this month and last month', atSpend], ['Entered twice', atDouble]], 'tab-till':[['Cash in the drawer', atDrawer], till], 'dept-hr':[['Clocked in now', atOnNow], ['Hours this week', atWeekHours], ['HR to do', atAsk('what needs attention in HR?')]],
    'dept-fin':[ahead, week, own, ['Money to do', atAsk('what needs attention in my books?')]], 'tab-team':[['Sales per person', atStaffSales], ['Hours this week', atWeekHours], ['Clocked in now', atOnNow]], 'tab-invoices':[['Not paid yet', atOwedInv], rem], 'tab-reports':[week, ahead, best],
    'tab-reconcile':[till, own, ['Entered twice', atDouble]], suppliers:[own, ['Costs that went up', atRises], wait], wastage:[['Biggest losses', atLost], till], branches:[['Compare branches', atBranch]], inbox:[['Not read yet', atUnread]], settings:[prof], email:[['No email address', atNoMail], rem],
    pesaad:[promo, best], setup:[prof, gaps], security:[risk, ['Actions per person', atChanges]], audit:[['Actions per person', atChanges], risk], forensic:[['Theft', frnTool('theft')], ['Fraud', frnTool('fraud')], ['Embezzlement', frnTool('embez')], ['Money laundering', frnTool('laundry')], ['Changed records', frnTool('records')]], vouchers:[['Vouchers not used yet', atVouch]], stocktake:[cnt, till], pos:[wait, ord], accountant:[['Month end checklist', atAsk('my month end checklist')], ['Money to do', atAsk('what needs attention in my books?')]],
    vat:[['VAT this period', atAsk('my VAT this period')]], insights:[best, hours, tog, ahead], bizhub:[ord, pr, slow], smart:[ord, risk, ahead], 'tab-me':[['My day', atMine]], 'tab-records':[['My day', atMine]] };
  return _atList;
}
function atFor(a){ var l = (a && (a.id === 'email' ? atTools().email : atTools()[a.key])) || []; return l.filter(function(t){ return t[1] === atMine || smStaff(); }); }
/* one tool's answer, in the shape Blaze shows everywhere: text, lines and buttons */
function atRun(a, t){
  var r; try{ r = t[1](); }catch(e){ r = atSay(tr('That did not work. Nothing was changed.')); }
  _paActive = { name:a.name, at:Date.now() };      // after the tool, which may have asked another agent
  var o = { agent:a, text:a.name + ': ' + r.text, lines:r.lines || [] }, nx = r.next || [];
  if(nx.length){ o.ask = true; o.choices = nx.map(function(n){ return typeof n[1] === 'function' ? [n[0], 'smart tool ' + tr(n[0])] : n; }); _atGo = {}; nx.forEach(function(n){ if(typeof n[1] === 'function') _atGo[('smart tool ' + tr(n[0])).toLowerCase()] = n[1]; }); }
  else if(r.run) o.run = r.run;
  return o;
}
var _atGo = {};
function atMenu(a){
  var l = atFor(a); if(!l.length) return { agent:a, text:a.name + ': ' + tr('this page only shows information, so it has no smart tools.') };
  _paActive = { name:a.name, at:Date.now() };
  return { agent:a, text:a.name + ': ' + tr('my smart tools. Which one?'), lines:[], ask:true, choices:l.map(function(t){ return [t[0], t[0]]; }) };
}
function atParse(raw){
  var q = paLow(raw).replace(/[?!.]+$/, ''); if(!q || !State.session) return null;
  if(_atGo[q]){ var f = _atGo[q], run = function(){ f(); }; run._paSelf = true; return { text:tr('Opening it now.'), run:run }; }
  if(/^(?:show (?:me )?(?:your |the )?|your |open )?(?:smart )?tools(?: here| on this page)?$/.test(q)) return atMenu(paHere().agent);
  var here = paHere().agent, all = [here].concat(paAgents()), n = q.replace(/^(?:please )?(?:show (?:me )?|open |use |run |check )?(?:the |my )?/, '');
  for(var i = 0; i < all.length; i++){ var t = atFor(all[i]).find(function(x){ var e = x[0].toLowerCase(), l = tr(x[0]).toLowerCase(); return q === e || q === l || n === e || n === l; }); if(t) return atRun(all[i], t); }
  return null;
}
(function(){
  if(typeof agentParse === 'function'){ var ap = agentParse; agentParse = function(raw){ var r = null; try{ r = atParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); }; }
  /* "what can you do here" names them too, and tapping an agent in the list shows its tools as buttons */
  if(typeof paHelpAct === 'function'){ var ha = paHelpAct; paHelpAct = function(){ var r = ha.apply(this, arguments); if(r && r.agent){ var l = atFor(r.agent); if(l.length) r.lines = [tr('Smart tools') + ': ' + l.map(function(t){ return tr(t[0]); }).join(', ')].concat(r.lines || []); } return r; }; }
})();

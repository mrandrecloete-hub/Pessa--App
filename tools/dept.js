/* ============================== FINANCE AND HR DEPARTMENTS ==============================
 * Two department pages that gather the money and people tools of the app in one place each, and add what was missing.
 *  Finance: a profit and loss summary for any dates, money position (takings by method, what customers owe, what is owed to suppliers),
 *           monthly budgets against what was really spent, a day by day cash flow, expenses by category, supplier ageing, and one tap
 *           links to the Accountant, VAT, reconciliation, expenses, invoices, reports, payroll and the till.
 *  HR:      an employee directory with an HR profile (title, type, start and contract end dates, contacts, leave days), leave requests with
 *           approval and balances (working days exclude weekends and public holidays), attendance and clock in, payroll, performance,
 *           staff records (notes, training, commendations, warnings), the calendar, and HR reports as CSV.
 * Both apps (Pesa Retail Namibia and Pesa Hospitality Namibia) embed this same file. Everything is saved on the device like the rest of the app.
 * Wording avoids dashes on purpose. Leave days, tax and personal data rules are to be confirmed with the relevant legal bodies, authorities and entities of Namibia. */
var DP = { period:'month', from:'', to:'', leaveYear:0 };
var DP_LEAVE_TYPES = { annual:'Annual leave', sick:'Sick leave', family:'Family responsibility', unpaid:'Unpaid leave', other:'Other leave' };
var DP_REC_KINDS = { note:'Note', training:'Training', commendation:'Commendation', warning:'Warning', review:'Review', contract:'Contract or document' };
var DP_EMP_TYPES = { full:'Full time', part:'Part time', contract:'Contract', casual:'Casual' };
function dpNum(n){ return Math.round((Number(n) || 0) * 100) / 100; }
function dpField(label, inner){ return '<div class="field"><label>' + tr(label) + '</label>' + inner + '</div>'; }
function dpOpts(list, sel, blank){ return (blank ? '<option value="">' + esc(tr(blank)) + '</option>' : '') + list.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
function dpStat(label, val, color){ return '<div class="stat"><div class="lbl">' + tr(label) + '</div><div class="v num small"' + (color ? ' style="color:' + color + ';"' : '') + '>' + val + '</div></div>'; }
function dpBackBtn(id){ return '<div class="actions"><button class="btn btn-ghost btn-block" id="' + (id || 'dpBack') + '" type="button">' + tr('Back') + '</button></div>'; }
function dpMonthStart(d){ return (d || todayKey()).slice(0, 7) + '-01'; }
function dpAddMonths(key, n){ var d = new Date(key.slice(0, 7) + '-01T12:00:00'); d.setMonth(d.getMonth() + n); return todayKey(d).slice(0, 7) + '-01'; }
function dpMonthEnd(key){ var d = new Date(key.slice(0, 7) + '-01T12:00:00'); d.setMonth(d.getMonth() + 1); d.setDate(0); return todayKey(d); }
function dpStaff(){ return (State.users || []).filter(function(u){ return u.role !== 'pending' && !u.disabled && u.active !== false; }); }
function dpUser(id){ return (State.users || []).find(function(u){ return u.id === id; }) || null; }
function dpCanHr(){ return isManagerOrOwner() || secRoleNow() === 'hr'; }
function dpCanFin(){ return isManagerOrOwner() || secRoleNow() === 'finance'; }
function dpCanAcct(){ return typeof acctCanView === 'function' && acctCanView(); }
function openMoneyDept(){ if(dpCanFin() || !dpCanAcct()) openFinanceDept(); else openAccountantSheet(); }
/* the two dashboards of the one department; the switch shows only to people who may open both */
function dpSwitch(on){
  if(!(dpCanFin() && dpCanAcct())) return '';
  var b = function(k, t){ return '<button class="segbtn' + (on === k ? ' active' : '') + '" type="button" data-dpsw="' + k + '" aria-pressed="' + (on === k) + '">' + tr(t) + '</button>'; };
  return '<div class="segbtns dp-switch" style="margin:0 0 12px;">' + b('fin', 'Finance') + b('acct', 'Accounting') + '</div>';
}
function dpSwitchWire(ov, on){ ov.querySelectorAll('[data-dpsw]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-dpsw'); if(k === on) return; closeModal(); if(k === 'fin') openFinanceDept(); else openAccountantSheet(); }); }); }
function dpMe(){ return State.session ? dpUser(State.session.userId) : null; }
function dpDownload(name, rows){ try{ return btSaveCsv(name, rows); }catch(e){ toast(tr('Downloads not available in this view')); } }
function dpMsg(toId, title, body){
  try{ var me = State.session || {}, tu = dpUser(toId);
    refs.messages.add({ to:toId, toName:tu ? tu.name : '', fromId:me.userId || '', fromName:me.name || '', kind:'message', urgent:false, title:title, body:body, readBy:{}, createdAt:new Date().toISOString() }); }catch(e){}
}

/* the full screen dashboard look shared by both departments */
function dpDashStyle(){
  if(document.getElementById('dpDashCss')) return;
  var c = document.createElement('style'); c.id = 'dpDashCss';
  c.textContent = '#modalRoot .overlay .sheet.sheet.dp-dash.dp-dash{width:100% !important;max-width:1100px !important;height:100% !important;max-height:100% !important;border-radius:0 !important;overflow-y:auto;}' +
    '.dp-dash .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;}' +
    '.dp-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:12px;}' +
    '.dp-tile{text-align:left;border:1px solid var(--border);border-top:4px solid var(--primary);border-radius:16px;background:var(--surface);color:inherit;padding:14px 12px;cursor:pointer;font:inherit;}' +
    '.dp-tile b{display:block;font-size:14.5px;margin-bottom:4px;}.dp-tile span{display:block;font-size:12px;color:var(--text-muted);}' +
    '.dp-bars{display:flex;gap:8px;align-items:flex-end;height:110px;padding:8px 4px 0;}.dp-bars>div{flex:1;text-align:center;font-size:11px;color:var(--text-muted);}' +
    '.dp-bars .c{display:flex;gap:3px;align-items:flex-end;justify-content:center;height:80px;}.dp-bars i{display:block;width:40%;max-width:18px;border-radius:4px 4px 0 0;}';
  document.head.appendChild(c);
}
function dpDash(ov){ dpDashStyle(); var sh = ov.querySelector('.sheet'); if(sh) sh.classList.add('dp-dash'); }
function dpTiles(attr, list){ return '<div class="dp-tiles">' + list.map(function(x){ return '<button class="dp-tile" type="button" ' + attr + '="' + x[0] + '"><b>' + tr(x[1]) + '</b><span>' + tr(x[2]) + '</span></button>'; }).join('') + '</div>'; }
/* money in and out for the last seven days */
function dpWeekChart(){
  var t = todayKey(), rows = dpCashFlow(btAddDays(t, -6), t).rows, mx = Math.max.apply(null, rows.map(function(r){ return Math.max(r.inn, r.out); }).concat([1]));
  var bar = function(v, col){ return '<i style="height:' + (v ? Math.max(3, Math.round(v * 80 / mx)) : 0) + 'px;background:' + col + ';"></i>'; };
  return '<div class="section-title">' + tr('Money in and out, last 7 days') + '</div><div class="tillcard"><div class="dp-bars">' + rows.map(function(r){
    return '<div title="' + esc(r.day + ': ' + fmtMoney(r.inn) + ' / ' + fmtMoney(r.out)) + '"><div class="c">' + bar(r.inn, 'var(--success)') + bar(r.out, 'var(--danger)') + '</div>' + esc(r.day.slice(8)) + '</div>'; }).join('') +
    '</div><div style="font-size:12px;color:var(--text-muted);margin-top:8px;">' + tr('Green is money in, red is money out.') + '</div></div>';
}

/* ================================ FINANCE ================================ */
function dpPeriod(){
  var t = todayKey(), key = DP.period, from = dpMonthStart(t), to = t;
  if(key === 'lastmonth'){ from = dpAddMonths(t, -1); to = dpMonthEnd(from); }
  else if(key === 'quarter'){ var q = Math.floor(+t.slice(5, 7) - 1) - ((+t.slice(5, 7) - 1) % 3); from = t.slice(0, 4) + '-' + String(q + 1).padStart(2, '0') + '-01'; }
  else if(key === 'year'){ from = t.slice(0, 4) + '-01-01'; }
  else if(key === 'custom'){ from = DP.from || from; to = DP.to || to; }
  return { from:from, to:to };
}
function dpSalePart(s, m){ return salePayParts(s).filter(function(q){ return q.method === m; }).reduce(function(a, q){ return a + q.amount; }, 0); }
/* 2026.10.552: profit on the Finance dashboard follows the same rules as Profit and Loss. Every sale, expense and wasted item goes through the
   journal the books make for it, so VAT, stock purchases, PAYE paid over and wasted stock are treated the same way in both places. Cents. */
var DP_PL = { sig:[], of:null };
function dpPlOf(rec, make){
  var sig = [State.products, State.settings.taxConfig, State.settings.vatRate, State.company];   // a sale without its own tax record depends on these
  if(!DP_PL.of || sig.some(function(x, i){ return x !== DP_PL.sig[i]; })) DP_PL = { sig:sig, of:new WeakMap() };
  var r = DP_PL.of.get(rec); if(r) return r;
  r = { total:0, rev:0, vat:0, cogs:0, waste:0, run:0 };
  var j = make(); if(j) j.lines.forEach(function(l){
    var cr = l.cr - l.dr, c = l.account;
    if(c === '4000' || c === '4010' || c === '4020' || c === '4030') r.rev += cr; else if(c === '2150') r.vat += cr;
    else if(c === '5000') r.cogs -= cr; else if(c === '5050') r.waste -= cr; else if(ACCT_BY[c] && ACCT_BY[c].group === 'OPEX') r.run -= cr;
  });
  r.total = r.rev + r.vat; DP_PL.of.set(rec, r); return r;
}
/* one entry for each record that changes profit between two days: { k:day, r:its amounts } */
/* one sale, worked out by the same journal as the books: { total, rev (without VAT), vat, cogs } in cents, kept until something it depends on changes */
var DP_CAT = { list:null, id:{}, nm:{} };
function dpProdOf(it){
  if(DP_CAT.list !== State.products){ DP_CAT = { list:State.products, id:{}, nm:{} }; (State.products || []).forEach(function(p){ if(p.isMock) return; DP_CAT.id[p.id] = p; DP_CAT.nm[String(p.name || '').trim().toLowerCase()] = p; }); }
  return (it.productId && DP_CAT.id[it.productId]) || DP_CAT.nm[String(it.name || '').trim().toLowerCase()];
}
function dpSalePl(s){ return dpPlOf(s, function(){
  return acctSaleJournal(Object.assign({}, s, { items:(s.items || []).map(function(it){ return Object.assign({}, it, { taxCategory:it.taxCategory || (dpProdOf(it) || {}).taxCategory || 'STANDARD' }); }) }), { dateKey:acctDK });
}); }
/** Profit on one sale in dollars: what it earned without VAT, less the cost of the goods. */
function dpSaleProfit(s){ var r = dpSalePl(s); return (r.rev - r.cogs) / 100; }
/** The lines of a sale with VAT taken out: { it, qty, gross (what was charged), net (without VAT), profit } */
function dpSaleLines(s){
  var its = (s.items || []).map(function(it){ return it.lineTotal != null ? it : Object.assign({}, it, { lineTotal:(Number(it.unitPrice) || 0) * (Number(it.qty) || 0) }); });
  var v = dpLineVat(Object.assign({}, s, { items:its }), dpProdOf, s);
  return its.map(function(it, i){ var q = Number(it.qty) || 0, g = Number(it.lineTotal) || 0; return { it:it, qty:q, gross:g, net:g - v[i], profit:g - v[i] - (Number(it.cost) || 0) * q }; });
}
/** A selling price without the VAT in it, for a product sold today. */
function dpNetPrice(p, price){ var k = todayKey(); return taxRegisteredOn(k) && (p.taxCategory || 'STANDARD') === 'STANDARD' ? price * 10000 / (10000 + taxRateAt(k).bp) : price; }
/** The other way round: the price on the shelf for an amount the shop wants to keep, with VAT added where the product carries it. */
function dpShelfPrice(p, net){ return net * 1000000 / (dpNetPrice(p, 1000000)); }
/** Margin in percent on what the shop keeps (the price without VAT), or null without a price. Cost is taken as it was entered. */
function dpMargin(p, sell, cost){ var n = dpNetPrice(p, Number(sell) || 0); return n > 0 ? (n - (Number(cost) || 0)) / n * 100 : null; }
function dpPlEntries(from, to, scope){   // scope: one branch only; wastage and pay runs are kept for the whole shop
  var one = scope && scope !== 'all', mine = typeof scope === 'function' ? scope : function(x){ return !one || x.branchId === scope; };
  var ctx = { dateKey:acctDK }, out = [], inR = function(k){ return k >= from && k <= to; };
  btSalesBetween(from, to).filter(mine).forEach(function(s){ out.push({ k:acctDK(s.createdAt), r:dpSalePl(s) }); });
  btExpensesBetween(from, to).filter(mine).forEach(function(e){ out.push({ k:acctDK(e.createdAt), r:dpPlOf(e, function(){ return acctExpenseJournal(e, ctx); }) }); });
  if(!one) (State.wastage || []).forEach(function(w){ var k = acctDK(w.createdAt); if(k && inR(k)) out.push({ k:k, r:dpPlOf(w, function(){ var p = (State.products || []).find(function(x){ return x.id === w.productId; }); return acctWasteJournal(w, p ? Number(p.costPrice) || 0 : 0, ctx); }) }); });
  // invoices put on a customer's account are sales too; the invoice keeps the day it was put there
  (State.invoices || []).forEach(function(i){ var k = i && i.onAccountAt ? acctDK(i.onAccountAt) : ''; if(!k || !inR(k) || !mine(i)) return; out.push({ k:k, inv:true, r:dpPlOf(i, function(){ var t = autoInvTax(i); return acctInvAccountJournal({ id:i.id, amount:i.onAccountAmount || t.amount, tax:t.tax, createdAt:i.onAccountAt }, ctx); }) }); });
  if(!one) (State.payRuns || []).forEach(function(r){ if(!r || r.status !== 'paid' || r.booksDed !== true) return; var j = acctPayDedJournal(r, ctx); if(j && inR(j.date)) out.push({ k:j.date, r:dpPlOf(r, function(){ return j; }) }); });
  return out;
}
/* the VAT inside each line of a sale, in dollars. A discount line carries the rest, so the lines add up to the VAT of the sale */
function dpLineVat(s, prodOf, rec){
  var its = s.items || [], sg = Number(s.total) < 0 ? -1 : 1, dk = acctDK(s.createdAt), snap = s.tax && s.tax.v != null ? s.tax : null;
  if(snap ? !snap.registered : !taxRegisteredOn(dk)) return its.map(function(){ return 0; });
  var bp = snap ? Math.round(Number(snap.rate) * 100) : taxRateAt(dk).bp, tot = snap ? Number(snap.vat) || 0 : dpSalePl(rec || s).vat / 100, sum = 0, off = 0;
  var out = its.map(function(it){
    var g = Number(it.lineTotal) || 0, c = it.taxCategory || (prodOf(it) || {}).taxCategory || 'STANDARD';
    if(g * sg < 0){ off += g; return null; }
    var v = c === 'STANDARD' ? g * bp / (10000 + bp) : 0; sum += v; return v;
  });
  return out.map(function(v, i){ return v == null ? (off ? (tot - sum) * (Number(its[i].lineTotal) || 0) / off : 0) : v; });
}
/* the words that say how profit is worked out: under the tiles, on End of day and in the reports */
function dpPlNoteText(f){
  var stock = Number(f.cats['Stock purchase']) || 0, t = [];
  if(f.vat) t.push(tr('Sales with VAT') + ': ' + fmtMoney(f.takings) + '. ' + tr('VAT in it, which is not your money') + ': ' + fmtMoney(f.vat) + '.');
  if(stock) t.push(tr('Stock you bought') + ': ' + fmtMoney(stock) + '. ' + tr('It counts as a cost when it is sold, not when it is bought.'));
  if(f.wastage) t.push(tr('Cost of sales includes stock lost or wasted') + ': ' + fmtMoney(f.wastage) + '.');
  t.push(tr('Profit is worked out the same way as in Profit and Loss.'));
  return t.join(' ');
}
function dpPlNoteHtml(f){ return '<div class="fx-pnote" style="font-size:12px;line-height:1.5;margin:0 2px 12px;opacity:.9;">' + esc(dpPlNoteText(f)) + '</div>'; }
function dpFinSummary(from, to, scope){
  var mine = function(x){ return !scope || scope === 'all' || x.branchId === scope; }, sales = btSalesBetween(from, to).filter(mine), exps = btExpensesBetween(from, to).filter(mine), by = { cash:0, card:0, wallet:0, credit:0 }, c = { total:0, rev:0, vat:0, cogs:0, waste:0, run:0 };
  var inv = 0;
  sales.forEach(function(s){ salePayParts(s).forEach(function(q){ by[by[q.method] != null ? q.method : 'cash'] += q.amount; }); });
  dpPlEntries(from, to, scope).forEach(function(x){ for(var k in c) c[k] += x.r[k]; if(x.inv){ by.credit += x.r.total / 100; inv += x.r.total / 100; } });
  var rev = c.rev / 100, cost = (c.cogs + c.waste) / 100, run = c.run / 100, net = (c.rev - c.cogs - c.waste - c.run) / 100;
  var expTotal = exps.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0), cats = {}, wages = 0;
  exps.forEach(function(e){ var c = e.category || 'Other'; cats[c] = (cats[c] || 0) + (Number(e.amount) || 0); if(c === 'Wages') wages += Number(e.amount) || 0; });
  var recv = (State.customers || []).reduce(function(a, c){ return a + Math.max(0, Number(c.balance) || 0); }, 0), pay = 0;
  try{ (State.suppliers || []).forEach(function(s){ var o = rcSupplierData(s.id).owed; if(o > 0) pay += o; }); }catch(e){}
  // revenue leaves VAT out; takings is what customers paid. expenses are the running costs; spent is every expense recorded, stock purchases too
  return { from:from, to:to, salesCount:sales.length, takings:dpNum(c.total / 100), invoiced:dpNum(inv), vat:dpNum(c.vat / 100), revenue:dpNum(rev), cost:dpNum(cost), wastage:dpNum(c.waste / 100), gross:dpNum(rev - cost), expenses:dpNum(run), spent:dpNum(expTotal), net:dpNum(net),
    margin:rev ? Math.round(net * 1000 / rev) / 10 : 0, avgSale:sales.length ? dpNum(c.total / 100 / sales.length) : 0, by:by, cats:cats, wages:dpNum(wages), receivables:dpNum(recv), payables:dpNum(pay) };
}
function dpCategories(extra){
  var list = (typeof EXPENSE_CATEGORIES !== 'undefined' ? EXPENSE_CATEGORIES.slice() : ['Other']);
  Object.keys((State.settings && State.settings.finBudgets) || {}).forEach(function(c){ if(list.indexOf(c) < 0) list.push(c); });
  (State.expenses || []).forEach(function(e){ var c = e.category || 'Other'; if(list.indexOf(c) < 0) list.push(c); });
  (extra || []).forEach(function(c){ if(c && list.indexOf(c) < 0) list.push(c); });
  return list;
}
function dpBudgetRows(month){
  var b = (State.settings && State.settings.finBudgets) || {}, from = month + '-01', to = dpMonthEnd(from), act = {};
  btExpensesBetween(from, to).forEach(function(e){ var c = e.category || 'Other'; act[c] = (act[c] || 0) + (Number(e.amount) || 0); });
  return dpCategories().map(function(c){ var bud = Number(b[c]) || 0, a = dpNum(act[c] || 0); return { cat:c, budget:bud, actual:a, left:dpNum(bud - a), pct:bud ? Math.round(a * 100 / bud) : null, over:bud > 0 && a > bud }; });
}
function dpCashFlow(from, to){
  var days = {}, d = from, n = 0;
  while(d <= to && n < 800){ days[d] = { day:d, inn:0, out:0 }; d = btAddDays(d, 1); n++; }
  btSalesBetween(from, to).forEach(function(s){ var k = todayKey(new Date(s.createdAt)); if(!days[k]) return; salePayParts(s).forEach(function(q){ if(q.method === 'cash' || q.method === 'card' || q.method === 'wallet') days[k].inn += q.amount; }); });
  btExpensesBetween(from, to).forEach(function(e){ var k = todayKey(new Date(e.createdAt)); if(days[k]) days[k].out += Number(e.amount) || 0; });
  (State.supplierPayments || []).forEach(function(p){ var k = String(p.date || '').slice(0, 10); if(days[k]) days[k].out += Number(p.amount) || 0; });
  var run = 0, rows = Object.keys(days).sort().map(function(k){ var x = days[k]; x.inn = dpNum(x.inn); x.out = dpNum(x.out); x.net = dpNum(x.inn - x.out); run = dpNum(run + x.net); x.run = run; return x; });
  return { rows:rows, inn:dpNum(rows.reduce(function(a, x){ return a + x.inn; }, 0)), out:dpNum(rows.reduce(function(a, x){ return a + x.out; }, 0)) };
}
/* what is owed to a supplier, with the oldest bills settled first by the payments, then grouped by how old the rest is */
function dpAgeing(supId, asAt){
  asAt = asAt || todayKey();
  var invs = (State.supplierInvoices || []).filter(function(i){ return i.supplierId === supId; }).slice().sort(function(a, b){ return String(a.date).localeCompare(String(b.date)); });
  var paid = (State.supplierPayments || []).filter(function(p){ return p.supplierId === supId; }).reduce(function(a, p){ return a + (Number(p.amount) || 0); }, 0);
  var b = { cur:0, d30:0, d60:0, d90:0 }, total = 0;
  invs.forEach(function(i){
    var amt = Number(i.amount) || 0, take = Math.min(amt, paid); paid -= take; var open = amt - take; if(open <= 0.004) return;
    var age = btDiffDays(String(i.date || asAt).slice(0, 10), asAt); total += open;
    if(age <= 30) b.cur += open; else if(age <= 60) b.d30 += open; else if(age <= 90) b.d60 += open; else b.d90 += open;
  });
  return { cur:dpNum(b.cur), d30:dpNum(b.d30), d60:dpNum(b.d60), d90:dpNum(b.d90), total:dpNum(total), credit:dpNum(Math.max(0, paid)) };
}
var DP_FIN_LINKS = [['tab-expenses', 'Expenses', 'Record and review costs'], ['tab-invoices', 'Invoices', 'Invoices, receipts, quotes'], ['tab-reports', 'Reports', 'Sales and profit reports'], ['payroll', 'Payroll and payslips', 'Monthly pay run (owner)'], ['tab-till', 'Till and cash up', 'Opening and closing counts']];
function dpGo(key){
  closeModal();
  if(key === 'payroll'){ if(isOwner()) openPayrollSheet(); else toast(tr('That page is for the owner.')); return; }
  handleDrawerAction(key);
}
function openFinanceDept(){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  var p = dpPeriod(), f = dpFinSummary(p.from, p.to), bm = todayKey().slice(0, 7), over = dpBudgetRows(bm).filter(function(r){ return r.over; });
  var seg = [['month', 'This month'], ['lastmonth', 'Last month'], ['quarter', 'This quarter'], ['year', 'This year'], ['custom', 'Dates']];
  var SM = sdFinDashHtml(), fp = sdFxPrev(p), prev = dpFinSummary(fp.from, fp.to);
  var html = sdFxHeadHtml() + dpSwitch('fin') + SM.html +
    sdFxPeriodHtml('<select id="fdPeriod">' + dpOpts(seg.map(function(x){ return [x[0], tr(x[1])]; }), DP.period) + '</select>', p, fp,
      DP.period === 'custom' ? '<div class="field-row">' + dpField('From', '<input id="fdFrom" type="date" value="' + p.from + '">') + dpField('To', '<input id="fdTo" type="date" value="' + p.to + '">') + '</div>' : '') +
    sdFxKpisHtml(f, prev, sdFxSeries(p.from, p.to)) + dpPlNoteHtml(f) + sdFxMoneyHtml(f) +
    (over.length ? '<div class="banner" style="display:block;">' + esc(over.length + ' ' + tr('budget lines are over budget this month') + ': ' + over.slice(0, 3).map(function(r){ return r.cat; }).join(', ')) + '</div>' : '') +
    sdFxActHtml() + pchAllHtml(f.cats, p.from + ' ' + tr('to') + ' ' + p.to, 'f:p:') + SM.after +
    '<div class="section-title">' + tr('Finance tools') + '</div>' + dpTiles('data-fd', [['mcal', 'Money calendar', 'Sales, expenses and what is due, day by day'], ['bud', 'Budgets', 'Monthly budget against what you really spent'], ['cash', 'Cash flow', 'Money in and out, day by day'], ['cat', 'Expenses by category', 'Where the money goes, with a six month trend'],
       ['pay', 'Suppliers and ageing', 'What you owe, and how old it is'], ['rec', 'Customers who owe you', 'Balances and credit limits']]) +
    (isManagerOrOwner() ? '<div class="section-title">' + tr('Open another finance page') + '</div>' + dpTiles('data-fg', DP_FIN_LINKS.filter(function(x){ return x[0] !== 'payroll' || isOwner(); })) : '') +
    '<div class="banner" style="display:block;">' + tr('Figures come from the sales, expenses and supplier records saved in the app. They are a working summary, not tax advice. Tax treatment is to be confirmed with the relevant authorities and your accountant.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="fdCsv" type="button">' + tr('Download this summary as CSV') + '</button></div><div class="actions"><button class="btn btn-ghost btn-block" id="fdClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html); dpDash(ov); var fsh = ov.querySelector('.sheet'); if(fsh) fsh.classList.add('fx-dash', 'fin-pride'); dpSwitchWire(ov, 'fin'); sdFinWire(ov, SM); sdFxWire(ov);
  ov.querySelector('#fdClose').addEventListener('click', closeModal);
  ov.querySelector('#fdPeriod').addEventListener('change', function(){ DP.period = this.value; closeModal(); openFinanceDept(); });
  var fr = ov.querySelector('#fdFrom'), tt = ov.querySelector('#fdTo');
  if(fr) fr.addEventListener('change', function(){ if(this.value){ DP.from = this.value; closeModal(); openFinanceDept(); } });
  if(tt) tt.addEventListener('change', function(){ if(this.value){ DP.to = this.value; closeModal(); openFinanceDept(); } });
  ov.querySelectorAll('[data-fd]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-fd'); closeModal();
    if(k === 'mcal') openMoneyCalendar(); else if(k === 'bud') openBudgetSheet(); else if(k === 'cash') openCashFlowSheet(); else if(k === 'cat') openExpenseCatSheet(); else if(k === 'pay') openPayablesSheet(); else openReceivablesSheet(); }); });
  ov.querySelectorAll('[data-fg]').forEach(function(b){ b.addEventListener('click', function(){ dpGo(b.getAttribute('data-fg')); }); });
  ov.querySelector('#fdCsv').addEventListener('click', function(){
    var rows = [['Finance summary', f.from + ' to ' + f.to], ['Sales with VAT', f.takings], ['VAT on sales', f.vat], ['Sales, excluding VAT', f.revenue], ['Cost of sales', f.cost], ['Gross profit', f.gross], ['Running costs', f.expenses], ['Net profit', f.net], ['Margin percent', f.margin],
      ['Cash sales', f.by.cash], ['Card sales', f.by.card], ['Mobile wallet sales', f.by.wallet], ['Credit sales', f.by.credit], ['Customers owe you', f.receivables], ['You owe suppliers', f.payables], [''], ['Expense category', 'Amount']];
    Object.keys(f.cats).sort().forEach(function(c){ rows.push([c, dpNum(f.cats[c])]); });
    dpDownload('finance-summary-' + f.from + '-to-' + f.to + '.csv', rows);
  });
}
function openBudgetSheet(month){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  month = month || todayKey().slice(0, 7);
  var rows = dpBudgetRows(month), totB = rows.reduce(function(a, r){ return a + r.budget; }, 0), totA = rows.reduce(function(a, r){ return a + r.actual; }, 0);
  var html = '<div class="sheet-head"><h2>' + tr('Budgets') + '</h2></div><div class="banner" style="display:block;">' + tr('Set a monthly budget for each kind of expense. The bar shows what was really spent this month against it. A line turns red when it goes over.') + '</div>' +
    '<div class="field"><label>' + tr('Month') + '</label><input id="bgMonth" type="month" value="' + month + '"></div>' +
    '<div class="stats">' + dpStat('Budget', fmtMoney(totB)) + dpStat('Spent', fmtMoney(totA), totB && totA > totB ? 'var(--danger)' : '') + dpStat('Left', fmtMoney(dpNum(totB - totA))) + '</div>' +
    '<div class="rowlist">' + rows.map(function(r, i){
      return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(r.cat) + '</div><div class="sub">' + tr('Spent') + ' ' + fmtMoney(r.actual) + (r.budget ? ' · ' + (r.over ? tr('over by') + ' ' + fmtMoney(-r.left) : tr('left') + ' ' + fmtMoney(r.left)) : '') + '</div></div>' +
        '<div class="trail"><input type="number" min="0" step="0.01" inputmode="decimal" data-bg="' + i + '" value="' + (r.budget || '') + '" placeholder="0.00" style="width:110px;"></div></div>' +
        (r.budget ? btBar(Math.min(100, r.pct), r.over ? 'var(--danger)' : 'var(--primary)') : '') + '</div>'; }).join('') + '</div>' +
    '<div class="section-title">' + tr('Add another category') + '</div><div class="field-row">' + dpField('Category', '<input id="bgNew" placeholder="e.g. Marketing">') + dpField('Monthly budget', '<input id="bgNewAmt" type="number" min="0" step="0.01" inputmode="decimal">') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="bgSave" type="button">' + tr('Save budgets') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="bgCsv" type="button">' + tr('Download as CSV') + '</button></div>' + dpBackBtn('bgBack');
  var ov = openSheet(html);
  ov.querySelector('#bgBack').addEventListener('click', function(){ closeModal(); openFinanceDept(); });
  ov.querySelector('#bgMonth').addEventListener('change', function(){ if(this.value){ closeModal(); openBudgetSheet(this.value); } });
  ov.querySelector('#bgSave').addEventListener('click', function(){
    var b = {}; ov.querySelectorAll('[data-bg]').forEach(function(inp){ var v = parseFloat(inp.value); if(isFinite(v) && v > 0) b[rows[+inp.getAttribute('data-bg')].cat] = dpNum(v); });
    var nc = ov.querySelector('#bgNew').value.trim(), na = parseFloat(ov.querySelector('#bgNewAmt').value); if(nc && isFinite(na) && na > 0) b[nc] = dpNum(na);   // a new category appears in the list once saved with an amount
    btSave({ finBudgets:b }); logAudit('update', 'budget', month, 'Budgets saved'); toast(tr('Saved')); closeModal(); openBudgetSheet(month);
  });
  ov.querySelector('#bgCsv').addEventListener('click', function(){ dpDownload('budget-' + month + '.csv', [['Category', 'Budget', 'Spent', 'Left']].concat(rows.map(function(r){ return [r.cat, r.budget, r.actual, r.left]; }))); });
}
function openCashFlowSheet(from, to){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  to = to || todayKey(); from = from || btAddDays(to, -29);
  var cf = dpCashFlow(from, to);
  var html = '<div class="sheet-head"><h2>' + tr('Cash flow') + '</h2></div><div class="field-row">' + dpField('From', '<input id="cfFrom" type="date" value="' + from + '">') + dpField('To', '<input id="cfTo" type="date" value="' + to + '">') + '</div>' +
    '<div class="stats">' + dpStat('Money in', fmtMoney(cf.inn), 'var(--success)') + dpStat('Money out', fmtMoney(cf.out), 'var(--danger)') + dpStat('Net', fmtMoney(dpNum(cf.inn - cf.out)), cf.inn >= cf.out ? 'var(--success)' : 'var(--danger)') + '</div>' +
    '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><tr style="text-align:right;color:var(--text-muted);"><th style="text-align:left;padding:4px 6px;">' + tr('Day') + '</th><th style="padding:4px 6px;">' + tr('In') + '</th><th style="padding:4px 6px;">' + tr('Out') + '</th><th style="padding:4px 6px;">' + tr('Running') + '</th></tr>' +
      cf.rows.filter(function(x){ return x.inn || x.out; }).map(function(x){ return '<tr style="text-align:right;border-top:1px solid var(--border);"><td style="text-align:left;padding:4px 6px;">' + esc(fmtDateNice(x.day)) + '</td><td style="padding:4px 6px;">' + fmtMoney(x.inn) + '</td><td style="padding:4px 6px;">' + fmtMoney(x.out) + '</td><td style="padding:4px 6px;">' + fmtMoney(x.run) + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="banner" style="display:block;">' + tr('Money in is cash, card and mobile wallet takings. Money out is expenses and payments to suppliers. Credit sales are not money in until the customer pays, and customer payments on account are not included.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="cfCsv" type="button">' + tr('Download as CSV') + '</button></div>' + dpBackBtn('cfBack');
  var ov = openSheet(html);
  ov.querySelector('#cfBack').addEventListener('click', function(){ closeModal(); openFinanceDept(); });
  function again(){ var a = ov.querySelector('#cfFrom').value, b = ov.querySelector('#cfTo').value; if(a && b && b >= a){ closeModal(); openCashFlowSheet(a, b); } }
  ov.querySelector('#cfFrom').addEventListener('change', again); ov.querySelector('#cfTo').addEventListener('change', again);
  ov.querySelector('#cfCsv').addEventListener('click', function(){ dpDownload('cash-flow-' + from + '-to-' + to + '.csv', [['Day', 'Money in', 'Money out', 'Net', 'Running net']].concat(cf.rows.map(function(x){ return [x.day, x.inn, x.out, x.net, x.run]; }))); });
}
function openExpenseCatSheet(){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  var p = dpPeriod(), f = dpFinSummary(p.from, p.to), cats = Object.keys(f.cats).sort(function(a, b){ return f.cats[b] - f.cats[a]; }), months = [];
  for(var i = 5; i >= 0; i--){ var m = dpAddMonths(todayKey(), -i); months.push({ m:m.slice(0, 7), v:dpNum(btExpensesBetween(m, dpMonthEnd(m)).reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0)) }); }
  var mx = Math.max.apply(null, months.map(function(x){ return x.v; }).concat([1]));
  var html = '<div class="sheet-head"><h2>' + tr('Expenses by category') + '</h2></div><div class="banner" style="display:block;">' + esc(fmtDateNice(p.from)) + ' ' + tr('to') + ' ' + esc(fmtDateNice(p.to)) + ' · ' + tr('Total') + ' <b>' + fmtMoney(f.spent) + '</b></div>' +
    (cats.length ? '<div class="rowlist">' + cats.map(function(c){ var pc = f.spent ? Math.round(f.cats[c] * 100 / f.spent) : 0; return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;"><span>' + esc(c) + '</span><span class="num">' + fmtMoney(f.cats[c]) + ' · ' + pc + '%</span></div>' + btBar(pc, 'var(--primary)') + '</div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('No expenses in these dates.') + '</div>') +
    '<div class="section-title">' + tr('Last six months') + '</div><div class="rowlist">' + months.map(function(x){ return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;"><span>' + esc(payMonthLabel(x.m)) + '</span><span class="num">' + fmtMoney(x.v) + '</span></div>' + btBar(Math.round(x.v * 100 / mx), 'var(--accent)') + '</div>'; }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="ecCsv" type="button">' + tr('Download as CSV') + '</button></div>' + dpBackBtn('ecBack');
  var ov = openSheet(html);
  ov.querySelector('#ecBack').addEventListener('click', function(){ closeModal(); openFinanceDept(); });
  ov.querySelector('#ecCsv').addEventListener('click', function(){ dpDownload('expenses-by-category-' + p.from + '-to-' + p.to + '.csv', [['Category', 'Amount', 'Percent']].concat(cats.map(function(c){ return [c, dpNum(f.cats[c]), f.spent ? Math.round(f.cats[c] * 1000 / f.spent) / 10 : 0]; }))); });
}
function openPayablesSheet(){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  var rows = (State.suppliers || []).map(function(s){ var a = dpAgeing(s.id); return { s:s, a:a }; }).filter(function(x){ return x.a.total > 0; }).sort(function(a, b){ return b.a.total - a.a.total; });
  var tot = rows.reduce(function(a, x){ return a + x.a.total; }, 0), col = function(k){ return dpNum(rows.reduce(function(a, x){ return a + x.a[k]; }, 0)); };
  var html = '<div class="sheet-head"><h2>' + tr('Suppliers and ageing') + '</h2></div><div class="stats">' + dpStat('You owe suppliers', fmtMoney(dpNum(tot)), tot > 0 ? 'var(--danger)' : '') + dpStat('0 to 30 days', fmtMoney(col('cur'))) + dpStat('31 to 60 days', fmtMoney(col('d30'))) + dpStat('61 to 90 days', fmtMoney(col('d60'))) + dpStat('Over 90 days', fmtMoney(col('d90')), col('d90') > 0 ? 'var(--danger)' : '') + '</div>' +
    (rows.length ? '<div class="rowlist">' + rows.map(function(x){ return '<div class="row" role="button" tabindex="0" data-pys="' + esc(x.s.id) + '"><div class="main"><div class="title">' + esc(x.s.name) + '</div><div class="sub">' + tr('Current') + ' ' + fmtMoney(x.a.cur) + ' · 31+ ' + fmtMoney(dpNum(x.a.d30 + x.a.d60 + x.a.d90)) + '</div></div><div class="trail num">' + fmtMoney(x.a.total) + '</div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('You owe no supplier anything.') + '</div>') +
    '<div class="banner" style="display:block;">' + tr('Payments are matched to the oldest bills first. Add supplier bills and payments on the Suppliers page.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="pyCsv" type="button">' + tr('Download as CSV') + '</button></div><div class="actions"><button class="btn btn-ghost btn-block" id="pySup" type="button">' + tr('Open suppliers') + '</button></div>' + dpBackBtn('pyBack');
  var ov = openSheet(html);
  ov.querySelector('#pyBack').addEventListener('click', function(){ closeModal(); openFinanceDept(); });
  ov.querySelectorAll('[data-pys]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openSupplierStatementSheet(b.getAttribute('data-pys')); }); });
  ov.querySelector('#pySup').addEventListener('click', function(){ dpGo('suppliers'); });
  ov.querySelector('#pyCsv').addEventListener('click', function(){ dpDownload('suppliers-ageing-' + todayKey() + '.csv', [['Supplier', 'Total owed', '0 to 30 days', '31 to 60 days', '61 to 90 days', 'Over 90 days']].concat(rows.map(function(x){ return [x.s.name, x.a.total, x.a.cur, x.a.d30, x.a.d60, x.a.d90]; }))); });
}
function openReceivablesSheet(){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  var list = (State.customers || []).filter(function(c){ return (Number(c.balance) || 0) > 0; }).sort(function(a, b){ return b.balance - a.balance; }), tot = dpNum(list.reduce(function(a, c){ return a + c.balance; }, 0));
  var html = '<div class="sheet-head"><h2>' + tr('Customers who owe you') + '</h2></div><div class="stats">' + dpStat('Total owed', fmtMoney(tot), tot > 0 ? 'var(--danger)' : '') + dpStat('Customers', String(list.length)) + '</div>' +
    (list.length ? '<div class="rowlist">' + list.map(function(c){ var lim = Number(c.creditLimit) || 0; return '<div class="row" role="button" tabindex="0" data-rvc="' + esc(c.id) + '"><div class="main"><div class="title">' + esc(c.name) + '</div><div class="sub">' + esc(c.phone || '') + (lim ? ' · ' + tr('limit') + ' ' + fmtMoney(lim) + (c.balance > lim ? ' · ' + tr('over the limit') : '') : '') + '</div></div><div class="trail num">' + fmtMoney(c.balance) + '</div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('Nobody owes you anything.') + '</div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="rvCsv" type="button">' + tr('Download as CSV') + '</button></div><div class="actions"><button class="btn btn-ghost btn-block" id="rvCr" type="button">' + tr('Open credit') + '</button></div>' + dpBackBtn('rvBack');
  var ov = openSheet(html);
  ov.querySelector('#rvBack').addEventListener('click', function(){ closeModal(); openFinanceDept(); });
  ov.querySelectorAll('[data-rvc]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openCustomerProfileSheet(b.getAttribute('data-rvc')); }); });
  ov.querySelector('#rvCr').addEventListener('click', function(){ dpGo('tab-credit'); });
  ov.querySelector('#rvCsv').addEventListener('click', function(){ dpDownload('customers-owing-' + todayKey() + '.csv', [['Customer', 'Phone', 'Balance', 'Credit limit']].concat(list.map(function(c){ return [c.name, c.phone || '', dpNum(c.balance), Number(c.creditLimit) || 0]; }))); });
}

/* ================================ HR ================================ */
function dpHrDefaults(){ var d = (State.settings && State.settings.hrDefaults) || {}; return { annual:d.annual != null ? Number(d.annual) : 24, sick:d.sick != null ? Number(d.sick) : 10, family:d.family != null ? Number(d.family) : 5 }; }
function dpHr(u){ return (u && u.hr) || {}; }
function dpEntitlement(u, type){
  var d = dpHrDefaults(), h = dpHr(u);
  if(type === 'annual') return h.annualDays != null && h.annualDays !== '' ? Number(h.annualDays) : d.annual;
  if(type === 'sick') return h.sickDays != null && h.sickDays !== '' ? Number(h.sickDays) : d.sick;
  if(type === 'family') return h.familyDays != null && h.familyDays !== '' ? Number(h.familyDays) : d.family;
  return null;   // unpaid and other leave have no limit
}
/* working days between two dates: Monday to Friday, without public holidays (Saturday counts when the company switches that on) */
function dpWorkDays(from, to){
  if(!from || !to || to < from) return 0;
  var n = 0, d = from, sat = !!(State.settings && State.settings.hrSaturday), guard = 0;
  while(d <= to && guard++ < 800){
    var dt = new Date(d + 'T12:00:00'), wd = dt.getDay(), hol = calHolidays(+d.slice(0, 4))[d];
    if(wd !== 0 && (wd !== 6 || sat) && !hol) n++;
    d = btAddDays(d, 1);
  }
  return n;
}
function dpLeaveDaysInYear(l, year){ var a = l.from < year + '-01-01' ? year + '-01-01' : l.from, b = l.to > year + '-12-31' ? year + '-12-31' : l.to; return dpWorkDays(a, b); }
function dpLeaveUsed(userId, type, year, statuses){
  statuses = statuses || ['approved'];
  return (State.hrLeave || []).filter(function(l){ return l.userId === userId && l.type === type && statuses.indexOf(l.status) > -1 && l.from <= year + '-12-31' && l.to >= year + '-01-01'; })
    .reduce(function(a, l){ return a + dpLeaveDaysInYear(l, year); }, 0);
}
function dpLeaveBalance(u, type, year){
  var ent = dpEntitlement(u, type), used = dpLeaveUsed(u.id, type, year), pend = dpLeaveUsed(u.id, type, year, ['pending']);
  return { entitled:ent, used:used, pending:pend, left:ent == null ? null : ent - used - pend };
}
function dpPendingLeave(){ return (State.hrLeave || []).filter(function(l){ return l.status === 'pending'; }); }
function dpOnLeave(day){ return (State.hrLeave || []).filter(function(l){ return l.status === 'approved' && l.from <= day && l.to >= day; }); }
function dpLeaveConflict(userId, from, to, exceptId){
  return (State.hrLeave || []).find(function(l){ return l.userId === userId && l.id !== exceptId && (l.status === 'approved' || l.status === 'pending') && l.from <= to && l.to >= from; }) || null;
}
function dpRoleLabel(u){ try{ return tr(ROLE_LABELS[u.role] || u.role || ''); }catch(e){ return u.role || ''; } }
function dpHrBadge(){ try{ return dpCanHr() ? (dpPendingLeave().length || null) : null; }catch(e){ return null; } }

function openHrDept(){
  if(!dpCanHr()){ openMyHr(); return; }
  var staff = dpStaff(), t = todayKey(), pend = dpPendingLeave(), onLeave = dpOnLeave(t), on = (State.clockLogs || []).filter(function(l){ return !l.outAt && Date.now() - new Date(l.inAt) < 16 * 3600000; }).length;
  var soon = staff.filter(function(u){ var e = dpHr(u).contractEnd; return e && e >= t && e <= btAddDays(t, 30); });
  var tools = [['onb', 'Add employee', 'Onboarding: invite staff or set their PIN'], ['emp', 'Employees', 'Directory and HR profiles'], ['leave', 'Leave', pend.length ? pend.length + ' ' + tr('waiting for a decision') : 'Requests, approvals and balances'], ['att', 'Attendance and clock in', 'Who is on shift, hours and timesheets'],
    ['pay', 'Payroll and payslips', 'Monthly pay run (owner)'], ['perf', 'Performance', 'Staff performance and ratings'], ['rec', 'Staff records', 'Notes, training, commendations, warnings'],
    ['cal', 'Calendar', 'Public holidays, events and leave'], ['rep', 'HR reports', 'Downloads as CSV'], ['set', 'HR settings', 'Leave days for each year']];
  var shift = (State.clockLogs || []).filter(function(l){ return !l.outAt && Date.now() - new Date(l.inAt) < 16 * 3600000; });
  var names = function(list){ return list.map(function(l){ var u = dpUser(l.userId); return (u && u.name) || l.userName || ''; }).filter(Boolean).join(', ') || tr('Nobody'); };
  var SM = sdHrDashHtml();
  var newLook = typeof sdHrNewHtml === 'function', nh = '';   // 2026.10.411: the HR dashboard in the new look; the page below it is the fallback
  if(newLook){ try{ nh = sdHrNewHtml({ SM:SM, staff:staff.length, on:on, onLeave:onLeave.length, pend:pend.length, tools:tools, shift:shift, onLeaveList:onLeave, pendList:pend, names:names }); }catch(e){ newLook = false; } }
  var legal = '<div class="banner" style="display:block;">' + tr('Personal data, leave days and how long records are kept are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="hdClose" type="button">' + tr('Close') + '</button></div>';
  var html = newLook ? nh + legal :
    '<div class="sheet-head"><h2>' + tr('HR dashboard') + '</h2></div><div class="stats">' + dpStat('Staff', String(staff.length)) + dpStat('On shift now', String(on)) + dpStat('On leave today', String(onLeave.length)) + dpStat('Leave to decide', String(pend.length), pend.length ? 'var(--warn,#d98e2b)' : '') + '</div>' +
    SM.html +
    '<div class="section-title">' + tr('Today') + '</div><div class="tillcard"><div class="tillrow"><span class="l">' + tr('On shift now') + '</span><span class="v">' + esc(names(shift)) + '</span></div>' +
      '<div class="tillrow"><span class="l">' + tr('On leave today') + '</span><span class="v">' + esc(names(onLeave)) + '</span></div>' +
      '<div class="tillrow"><span class="l">' + tr('Leave waiting for a decision') + '</span><span class="v">' + esc(names(pend)) + '</span></div></div>' +
    SM.after +
    '<div class="section-title">' + tr('HR tools') + '</div>' + dpTiles('data-hd', tools.filter(function(x){ return (x[0] !== 'pay' || isOwner()) && (x[0] !== 'perf' || isManagerOrOwner()); })) +
    '<div class="banner" style="display:block;">' + tr('Personal data, leave days and how long records are kept are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="hdClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html); dpDash(ov); var hsh = ov.querySelector('.sheet'); if(hsh) hsh.classList.add('fin-pride', 'hr-pride'); sdHrWire(ov, SM);
  if(newLook){ try{ sdHrNewWire(ov, SM); }catch(e){} var hb = ov.querySelector('#hdBack'); if(hb) hb.addEventListener('click', closeModal); }
  ov.querySelector('#hdClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-hd]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-hd'); closeModal();
    if(k === 'onb') openStaffSheet(null); else if(k === 'emp') openEmployeesSheet(); else if(k === 'leave') openLeaveSheet(); else if(k === 'att') openAttendanceSheet(); else if(k === 'pay') openPayrollSheet(); else if(k === 'perf') openStaffPerfSheet();
    else if(k === 'rec') openRecordsSheet(); else if(k === 'cal') openCalendarSheet(); else if(k === 'rep') openHrReportsSheet(); else openHrSettingsSheet(); }); });
}
function openEmployeesSheet(){
  if(!dpCanHr()){ toast(tr('That page is for owners and managers.')); return; }
  var staff = dpStaff().slice().sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  var html = '<div class="sheet-head"><h2>' + tr('Employees') + '</h2></div>' +
    '<div class="rowlist">' + staff.map(function(u){ var h = dpHr(u); return '<button class="row" type="button" data-eu="' + u.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(u.name) + '</div><div class="sub">' + esc(u.jobTitle || dpRoleLabel(u)) + (h.empType ? ' · ' + esc(tr(DP_EMP_TYPES[h.empType] || '')) : '') + (h.startDate ? ' · ' + tr('since') + ' ' + esc(h.startDate) : '') + '</div></div><div class="trail"><span class="rolebadge">' + esc(dpRoleLabel(u)) + '</span></div></button>'; }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="emAdd" type="button">' + tr('Add a staff member') + '</button></div>' + dpBackBtn('emBack');
  var ov = openSheet(html);
  ov.querySelector('#emBack').addEventListener('click', function(){ closeModal(); openHrDept(); });
  ov.querySelector('#emAdd').addEventListener('click', function(){ closeModal(); openStaffSheet(null); });
  ov.querySelectorAll('[data-eu]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openEmployeeProfile(b.getAttribute('data-eu')); }); });
}
function openEmployeeProfile(id){
  var u = dpUser(id); if(!u) return;
  var canEdit = isOwner() || (isManagerOrOwner() && u.role !== 'owner' && u.role !== 'manager') || (secRoleNow() === 'hr' && ['owner', 'manager', 'hr', 'finance', 'accountant'].indexOf(u.role) < 0) || (State.session && State.session.userId === u.id && false);
  var h = dpHr(u), year = new Date().getFullYear(), ro = canEdit ? '' : ' disabled';
  var bal = ['annual', 'sick', 'family'].map(function(k){ var b = dpLeaveBalance(u, k, year); return tr(DP_LEAVE_TYPES[k]) + ': ' + b.left + ' ' + tr('days left of') + ' ' + b.entitled; }).join(' · ');
  var html = '<div class="sheet-head"><h2>' + esc(u.name) + '</h2></div><div class="banner" style="display:block;">' + esc(dpRoleLabel(u)) + (u.employeeNo ? ' · ' + esc(u.employeeNo) : '') + '<br>' + esc(bal) + '</div>' +
    dpField('Job title', '<input id="epTitle" value="' + esc(u.jobTitle || '') + '"' + ro + '>') +
    '<div class="field-row">' + dpField('Employment type', '<select id="epType"' + ro + '>' + dpOpts(Object.keys(DP_EMP_TYPES).map(function(k){ return [k, tr(DP_EMP_TYPES[k])]; }), h.empType || 'full', '') + '</select>') + dpField('Department', '<input id="epDept" value="' + esc(h.department || '') + '" placeholder="e.g. Front desk"' + ro + '>') + '</div>' +
    '<div class="field-row">' + dpField('Start date', '<input id="epStart" type="date" value="' + esc(h.startDate || '') + '"' + ro + '>') + dpField('Contract ends (optional)', '<input id="epEnd" type="date" value="' + esc(h.contractEnd || '') + '"' + ro + '>') + '</div>' +
    '<div class="field-row">' + dpField('Phone', '<input id="epPhone" inputmode="tel" value="' + esc(h.phone || '') + '"' + ro + '>') + dpField('Email', '<input id="epMail" type="email" value="' + esc(h.email || u.email || '') + '"' + ro + '>') + '</div>' +
    '<div class="field-row">' + dpField('Emergency contact', '<input id="epEm" value="' + esc(h.emergencyName || '') + '"' + ro + '>') + dpField('Emergency phone', '<input id="epEmP" inputmode="tel" value="' + esc(h.emergencyPhone || '') + '"' + ro + '>') + '</div>' +
    dpField('ID number (optional, only owners and managers see it)', '<input id="epId" value="' + esc(h.idNumber || '') + '"' + ro + '>') +
    '<div class="field-row" style="flex-wrap:wrap;">' + dpField('Usual start time', '<input id="epStartT" type="time" value="' + esc(h.startTime || '') + '"' + ro + '>') + dpField('Probation ends (optional)', '<input id="epProb" type="date" value="' + esc(h.probationEnd || '') + '"' + ro + '>') + dpField('Birthday (optional)', '<input id="epBday" type="date" value="' + esc(h.birthday || '') + '"' + ro + '>') + '</div>' +
    '<div class="field"><label style="display:flex;gap:8px;align-items:center;"><input id="epDocC" type="checkbox"' + (h.contractOnFile ? ' checked' : '') + ro + ' style="width:auto;"> ' + tr('Signed contract on file') + '</label><label style="display:flex;gap:8px;align-items:center;margin-top:6px;"><input id="epDocI" type="checkbox"' + (h.idOnFile ? ' checked' : '') + ro + ' style="width:auto;"> ' + tr('Copy of ID on file') + '</label></div>' +
    '<div class="section-title">' + tr('Leave days each year') + '</div><div class="field-row">' + dpField('Annual', '<input id="epAnn" type="number" min="0" step="0.5" value="' + esc(h.annualDays != null ? h.annualDays : '') + '" placeholder="' + dpHrDefaults().annual + '"' + ro + '>') + dpField('Sick', '<input id="epSick" type="number" min="0" step="0.5" value="' + esc(h.sickDays != null ? h.sickDays : '') + '" placeholder="' + dpHrDefaults().sick + '"' + ro + '>') + dpField('Family', '<input id="epFam" type="number" min="0" step="0.5" value="' + esc(h.familyDays != null ? h.familyDays : '') + '" placeholder="' + dpHrDefaults().family + '"' + ro + '>') + '</div>' +
    '<div id="epErr"></div><div class="actions">' + (canEdit ? '<button class="btn btn-primary" id="epSave" type="button">' + tr('Save') + '</button>' : '') + '<button class="btn btn-ghost" id="epRec" type="button">' + tr('Staff records') + '</button><button class="btn btn-ghost" id="epBack" type="button">' + tr('Back') + '</button></div>' +
    (typeof staffCanDelete === 'function' && staffCanDelete(u) ? '<div class="actions" style="margin-top:14px;"><button class="btn btn-danger btn-block" id="epDel" type="button" style="background:#B3261E;color:#fff !important;border-color:#B3261E;">' + tr('Delete employee') + '</button></div>' : '');
  var ov = openSheet(html, { center:true });
  ov.querySelector('#epBack').addEventListener('click', function(){ closeModal(); openEmployeesSheet(); });
  var ed = ov.querySelector('#epDel'); if(ed) ed.addEventListener('click', function(){ staffDeleteAsk(u, function(){ closeModal(); openEmployeesSheet(); }); });
  ov.querySelector('#epRec').addEventListener('click', function(){ closeModal(); openRecordsSheet(u.id); });
  var sv = ov.querySelector('#epSave'); if(sv) sv.addEventListener('click', function(){
    var v = function(i){ return ov.querySelector(i).value.trim(); }, num = function(i){ var x = parseFloat(ov.querySelector(i).value); return isFinite(x) && x >= 0 ? x : ''; };
    var start = v('#epStart'), end = v('#epEnd');
    if(start && end && end < start){ ov.querySelector('#epErr').innerHTML = '<div class="banner">' + esc(tr('The contract cannot end before it starts.')) + '</div>'; return; }
    var hr = Object.assign({}, h, { empType:v('#epType'), department:v('#epDept'), startDate:start, contractEnd:end, phone:v('#epPhone'), email:v('#epMail'), emergencyName:v('#epEm'), emergencyPhone:v('#epEmP'), idNumber:v('#epId'), annualDays:num('#epAnn'), sickDays:num('#epSick'), familyDays:num('#epFam'),
      startTime:v('#epStartT'), probationEnd:v('#epProb'), birthday:v('#epBday'), contractOnFile:ov.querySelector('#epDocC').checked, idOnFile:ov.querySelector('#epDocI').checked });
    var patch = { hr:hr, jobTitle:v('#epTitle') };
    refs.users.doc(u.id).update(patch); Object.assign(u, patch); logAudit('update', 'hr', u.id, 'HR profile saved for ' + u.name);
    toast(tr('Saved')); closeModal(); openEmployeesSheet();
  });
}

/* ---- leave ---- */
function openLeaveSheet(){
  if(!dpCanHr()){ openMyHr(); return; }
  var year = DP.leaveYear || new Date().getFullYear(), staff = dpStaff(), pend = dpPendingLeave().sort(function(a, b){ return String(a.requestedAt).localeCompare(String(b.requestedAt)); }), t = todayKey();
  var upcoming = (State.hrLeave || []).filter(function(l){ return l.status === 'approved' && l.to >= t; }).sort(function(a, b){ return a.from.localeCompare(b.from); }).slice(0, 12);
  function lrow(l, acts){ return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(l.userName) + '</div><div class="sub">' + esc(tr(DP_LEAVE_TYPES[l.type] || l.type)) + ' · ' + esc(l.from) + (l.to !== l.from ? ' ' + tr('to') + ' ' + esc(l.to) : '') + ' · ' + l.days + ' ' + tr('working days') + (l.reason ? ' · ' + esc(l.reason) : '') + '</div></div></div>' + (acts || '') + '</div>'; }
  var html = '<div class="sheet-head"><h2>' + tr('Leave') + '</h2></div>' +
    '<div class="section-title" style="margin-top:0;">' + tr('Waiting for a decision') + ' (' + pend.length + ')</div>' +
    (pend.length ? '<div class="rowlist">' + pend.map(function(l){ var own = State.session && l.userId === State.session.userId, can = !own || isOwner();
      return lrow(l, '<div class="actions" style="margin-top:6px;flex-wrap:wrap;">' + (can ? '<button class="btn btn-primary" data-lv="approved|' + l.id + '" type="button">' + tr('Approve') + '</button><button class="btn btn-ghost" data-lv="declined|' + l.id + '" type="button">' + tr('Decline') + '</button>' : '<span class="sub">' + tr('The owner decides your own request') + '</span>') + '</div>'); }).join('') + '</div>' : '<div class="empty" style="padding:10px 8px;">' + tr('No requests are waiting.') + '</div>') +
    '<div class="section-title">' + tr('Coming up') + '</div>' + (upcoming.length ? '<div class="rowlist">' + upcoming.map(function(l){ return lrow(l, ''); }).join('') + '</div>' : '<div class="empty" style="padding:10px 8px;">' + tr('Nobody has approved leave coming up.') + '</div>') +
    '<div class="section-title">' + tr('Balances for') + ' ' + year + '</div><div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><tr style="color:var(--text-muted);text-align:right;"><th style="text-align:left;padding:4px 6px;">' + tr('Employee') + '</th><th style="padding:4px 6px;">' + tr('Annual left') + '</th><th style="padding:4px 6px;">' + tr('Sick left') + '</th><th style="padding:4px 6px;">' + tr('Family left') + '</th></tr>' +
      staff.map(function(u){ var a = dpLeaveBalance(u, 'annual', year), s = dpLeaveBalance(u, 'sick', year), f = dpLeaveBalance(u, 'family', year); return '<tr style="text-align:right;border-top:1px solid var(--border);"><td style="text-align:left;padding:4px 6px;">' + esc(u.name) + '</td><td style="padding:4px 6px;' + (a.left < 0 ? 'color:var(--danger);' : '') + '">' + a.left + '</td><td style="padding:4px 6px;' + (s.left < 0 ? 'color:var(--danger);' : '') + '">' + s.left + '</td><td style="padding:4px 6px;' + (f.left < 0 ? 'color:var(--danger);' : '') + '">' + f.left + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="actions" style="flex-wrap:wrap;margin-top:10px;"><button class="btn btn-primary" id="lvNew" type="button">' + tr('Record or request leave') + '</button><button class="btn btn-ghost" id="lvCal" type="button">' + tr('Who is off') + '</button><button class="btn btn-ghost" id="lvAll" type="button">' + tr('All requests') + '</button></div>' + dpBackBtn('lvBack');
  var ov = openSheet(html);
  ov.querySelector('#lvBack').addEventListener('click', function(){ closeModal(); openHrDept(); });
  ov.querySelector('#lvNew').addEventListener('click', function(){ closeModal(); openLeaveForm(null); });
  ov.querySelector('#lvCal').addEventListener('click', function(){ closeModal(); openLeaveCalendarSheet(); });
  ov.querySelector('#lvAll').addEventListener('click', function(){ closeModal(); openLeaveRegisterSheet(); });
  ov.querySelectorAll('[data-lv]').forEach(function(b){ b.addEventListener('click', function(){ var p = b.getAttribute('data-lv').split('|'); dpDecideLeave(p[1], p[0]); closeModal(); openLeaveSheet(); }); });
}
function dpDecideLeave(id, status, note){
  var l = (State.hrLeave || []).find(function(x){ return x.id === id; }); if(!l || l.status !== 'pending') return false;
  var me = State.session || {}, own = l.userId === me.userId;
  if(!dpCanHr() || (own && !isOwner())){ toast(tr('You cannot decide this request.')); return false; }
  var patch = { status:status, decidedBy:me.name || '', decidedAt:new Date().toISOString(), decisionNote:note || '' };
  refs.hrLeave.doc(id).update(patch); Object.assign(l, patch);
  logAudit('update', 'leave', id, (status === 'approved' ? 'Approved ' : 'Declined ') + l.userName + ' leave ' + l.from + ' to ' + l.to);
  if(!own) dpMsg(l.userId, tr('Your leave request') + ': ' + tr(status === 'approved' ? 'approved' : 'declined'), tr(DP_LEAVE_TYPES[l.type] || l.type) + ' ' + l.from + ' ' + tr('to') + ' ' + l.to + (note ? '. ' + note : ''));
  return true;
}
function openLeaveForm(forId, pre){
  pre = pre || {}; var me = dpMe(), mgr = dpCanHr(), staff = mgr ? dpStaff() : (me ? [me] : []), t = todayKey();
  if(!staff.length){ toast(tr('Sign in first.')); return; }
  var uid0 = forId || (me ? me.id : staff[0].id);
  var html = '<div class="sheet-head"><h2>' + tr(mgr ? 'Record or request leave' : 'Request leave') + '</h2></div>' +
    dpField('Employee', '<select id="lfWho"' + (mgr ? '' : ' disabled') + '>' + dpOpts(staff.map(function(u){ return [u.id, u.name]; }), uid0) + '</select>') +
    dpField('Type of leave', '<select id="lfType">' + dpOpts(Object.keys(DP_LEAVE_TYPES).map(function(k){ return [k, tr(DP_LEAVE_TYPES[k])]; }), pre.type || 'annual') + '</select>') +
    '<div class="field-row">' + dpField('From', '<input id="lfFrom" type="date" value="' + (pre.from || t) + '">') + dpField('To', '<input id="lfTo" type="date" value="' + (pre.to || pre.from || t) + '">') + '</div>' +
    dpField('Reason (optional)', '<textarea id="lfWhy" rows="2">' + esc(pre.reason || '') + '</textarea>') +
    '<div class="banner" style="display:block;" id="lfInfo"></div><div id="lfErr"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="lfSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="lfBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  function calc(){
    var f = ov.querySelector('#lfFrom').value, to = ov.querySelector('#lfTo').value, who = dpUser(ov.querySelector('#lfWho').value), ty = ov.querySelector('#lfType').value, days = dpWorkDays(f, to);
    var b = who && f ? dpLeaveBalance(who, ty, +f.slice(0, 4)) : null, info = days + ' ' + tr('working days') + (b && b.entitled != null ? ' · ' + tr('left before this') + ' ' + b.left + ' ' + tr('of') + ' ' + b.entitled : '');
    var others = f && to ? dpStaff().filter(function(u){ return who && u.id !== who.id && dpOnLeaveRange(u.id, f, to); }).map(function(u){ return u.name; }) : [];
    ov.querySelector('#lfInfo').textContent = info + (others.length ? ' · ' + tr('also off') + ': ' + others.join(', ') : '');
    return days;
  }
  ['#lfFrom', '#lfTo', '#lfWho', '#lfType'].forEach(function(i){ ov.querySelector(i).addEventListener('change', calc); }); calc();
  ov.querySelector('#lfBack').addEventListener('click', function(){ closeModal(); if(mgr) openLeaveSheet(); else openMyHr(); });
  ov.querySelector('#lfSave').addEventListener('click', function(){
    var f = ov.querySelector('#lfFrom').value, to = ov.querySelector('#lfTo').value, who = dpUser(ov.querySelector('#lfWho').value), ty = ov.querySelector('#lfType').value, days = dpWorkDays(f, to);
    function fail(m){ ov.querySelector('#lfErr').innerHTML = '<div class="banner">' + esc(tr(m)) + '</div>'; }
    if(!who) return fail('Choose the employee.'); if(!f || !to || to < f) return fail('The last day cannot be before the first day.'); if(days < 1) return fail('Those dates have no working days.');
    if(dpLeaveConflict(who.id, f, to)) return fail('This employee already has leave on some of those dates.');
    var res = dpSubmitLeave(who, ty, f, to, ov.querySelector('#lfWhy').value.trim());
    if(res.error) return fail(res.error);
    toast(tr(res.leave.status === 'approved' ? 'Leave recorded' : 'Request sent')); closeModal(); if(mgr) openLeaveSheet(); else openMyHr();
  });
}
function dpOnLeaveRange(userId, from, to){ return (State.hrLeave || []).some(function(l){ return l.userId === userId && l.status === 'approved' && l.from <= to && l.to >= from; }); }
/* saves a request. A manager or owner recording leave for someone else is approved at once, a request for yourself waits for approval (the owner's own request is approved at once) */
function dpSubmitLeave(who, type, from, to, reason){
  var me = State.session || {}, mgr = dpCanHr(), days = dpWorkDays(from, to), own = who.id === me.userId;
  if(!mgr && !own) return { error:'You can only request your own leave.' };
  if(!DP_LEAVE_TYPES[type]) return { error:'Choose the type of leave.' };
  var b = dpLeaveBalance(who, type, +from.slice(0, 4));
  if(b.entitled != null && days > b.left + 1e-9 && type !== 'unpaid') return { error:'That is more than the days left (' + b.left + '). Choose unpaid leave or fewer days.' };
  var auto = mgr && (!own || isOwner()), id = uid('lv'), now = new Date().toISOString();
  var doc = { userId:who.id, userName:who.name, type:type, from:from, to:to, days:days, reason:reason || '', status:auto ? 'approved' : 'pending', requestedBy:me.name || '', requestedAt:now,
    decidedBy:auto ? (me.name || '') : '', decidedAt:auto ? now : '', decisionNote:'' };
  refs.hrLeave.doc(id).set(doc); State.hrLeave = (State.hrLeave || []).filter(function(x){ return x.id !== id; }).concat([Object.assign({ id:id }, doc)]);
  logAudit('create', 'leave', id, (auto ? 'Leave recorded for ' : 'Leave requested by ') + who.name + ', ' + from + ' to ' + to + ', ' + days + ' days');
  if(!auto){ dpStaff().filter(function(u){ return u.role === 'owner' || u.role === 'manager' || u.role === 'hr'; }).forEach(function(m){ if(m.id !== me.userId) dpMsg(m.id, tr('Leave request') + ': ' + who.name, tr(DP_LEAVE_TYPES[type]) + ' ' + from + ' ' + tr('to') + ' ' + to + ' (' + days + ' ' + tr('working days') + ')'); }); }
  return { leave:Object.assign({ id:id }, doc) };
}
function openLeaveCalendarSheet(month){
  month = month || todayKey().slice(0, 7);
  var first = new Date(month + '-01T12:00:00'), dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), hol = calHolidays(first.getFullYear());
  var rows = []; for(var d = 1; d <= dim; d++){ var k = month + '-' + String(d).padStart(2, '0'), off = dpOnLeave(k), wd = new Date(k + 'T12:00:00').getDay();
    if(off.length || hol[k]) rows.push('<div class="row"><div class="main"><div class="title">' + esc(k.slice(8)) + ' ' + esc(new Date(k + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'short' })) + (hol[k] ? ' · ' + esc(hol[k]) : '') + '</div><div class="sub">' + (off.length ? esc(off.map(function(l){ return l.userName; }).join(', ')) : '') + '</div></div></div>'); }
  var html = '<div class="sheet-head"><h2>' + tr('Who is off') + '</h2></div><div class="field"><label>' + tr('Month') + '</label><input id="lcMonth" type="month" value="' + month + '"></div>' +
    (rows.length ? '<div class="rowlist">' + rows.join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('Nobody is off this month.') + '</div>') + dpBackBtn('lcBack');
  var ov = openSheet(html);
  ov.querySelector('#lcMonth').addEventListener('change', function(){ if(this.value){ closeModal(); openLeaveCalendarSheet(this.value); } });
  ov.querySelector('#lcBack').addEventListener('click', function(){ closeModal(); openLeaveSheet(); });
}
function openLeaveRegisterSheet(){
  var list = (State.hrLeave || []).slice().sort(function(a, b){ return String(b.from).localeCompare(String(a.from)); });
  var html = '<div class="sheet-head"><h2>' + tr('All leave requests') + '</h2></div>' + (list.length ? '<div class="rowlist">' + list.slice(0, 80).map(function(l){ return '<div class="row"><div class="main"><div class="title">' + esc(l.userName) + ' · ' + esc(tr(DP_LEAVE_TYPES[l.type] || l.type)) + '</div><div class="sub">' + esc(l.from) + ' ' + tr('to') + ' ' + esc(l.to) + ' · ' + l.days + ' ' + tr('days') + '</div></div><div class="trail"><span class="rolebadge">' + esc(tr(l.status)) + '</span></div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('No leave has been recorded.') + '</div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="lrCsv" type="button">' + tr('Download as CSV') + '</button></div>' + dpBackBtn('lrBack');
  var ov = openSheet(html);
  ov.querySelector('#lrBack').addEventListener('click', function(){ closeModal(); openLeaveSheet(); });
  ov.querySelector('#lrCsv').addEventListener('click', function(){ dpDownload('leave-register.csv', [['Employee', 'Type', 'From', 'To', 'Working days', 'Status', 'Reason', 'Decided by']].concat(list.map(function(l){ return [l.userName, DP_LEAVE_TYPES[l.type] || l.type, l.from, l.to, l.days, l.status, l.reason || '', l.decidedBy || '']; }))); });
}
/* ---- an employee's own page: leave, clock in and hours ---- */
function openMyHr(){
  var me = dpMe(); if(!me){ toast(tr('Sign in first.')); return; }
  var year = new Date().getFullYear(), mine = (State.hrLeave || []).filter(function(l){ return l.userId === me.id; }).sort(function(a, b){ return String(b.from).localeCompare(String(a.from)); }).slice(0, 10);
  var month = todayKey().slice(0, 7), tot = clockMonthTotals(me.id, month), open = clockOpenLog(me.id);
  var html = '<div class="sheet-head"><h2>' + tr('My leave and attendance') + '</h2></div>' +
    '<div class="stats">' + ['annual', 'sick', 'family'].map(function(k){ var b = dpLeaveBalance(me, k, year); return dpStat(DP_LEAVE_TYPES[k], b.left + ' / ' + b.entitled); }).join('') + dpStat('Hours this month', fmtHM(tot.ms)) + '</div>' +
    '<div class="actions"><button class="btn ' + (open ? 'btn-danger' : 'btn-primary') + ' btn-block" id="mhClock" type="button">' + tr(open ? 'Clock out' : 'Clock in') + '</button></div>' +
    '<div class="section-title">' + tr('My leave requests') + '</div>' + (mine.length ? '<div class="rowlist">' + mine.map(function(l){ return '<div class="row"><div class="main"><div class="title">' + esc(tr(DP_LEAVE_TYPES[l.type] || l.type)) + '</div><div class="sub">' + esc(l.from) + ' ' + tr('to') + ' ' + esc(l.to) + ' · ' + l.days + ' ' + tr('days') + '</div></div><div class="trail"><span class="rolebadge">' + esc(tr(l.status)) + '</span>' + (l.status === 'pending' ? ' <button class="btn btn-ghost" data-mc="' + l.id + '" type="button">' + tr('Cancel') + '</button>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:10px 8px;">' + tr('You have not asked for leave yet.') + '</div>') +
    '<div class="actions"><button class="btn btn-primary btn-block" id="mhNew" type="button">' + tr('Request leave') + '</button></div><div class="actions"><button class="btn btn-ghost btn-block" id="mhHours" type="button">' + tr('My clock in records') + '</button></div><div class="actions"><button class="btn btn-ghost btn-block" id="mhClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#mhClose').addEventListener('click', closeModal);
  ov.querySelector('#mhNew').addEventListener('click', function(){ closeModal(); openLeaveForm(me.id); });
  ov.querySelector('#mhHours').addEventListener('click', function(){ closeModal(); openAttendanceSheet(); });
  ov.querySelector('#mhClock').addEventListener('click', function(){ if(open) clockOut(me, false); else clockIn(me); closeModal(); openMyHr(); });
  ov.querySelectorAll('[data-mc]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-mc'), l = (State.hrLeave || []).find(function(x){ return x.id === id; }); if(l && l.status === 'pending' && l.userId === me.id){ refs.hrLeave.doc(id).update({ status:'cancelled' }); l.status = 'cancelled'; logAudit('update', 'leave', id, 'Leave request cancelled by ' + me.name); } closeModal(); openMyHr(); }); });
}
/* ---- staff records ---- */
function openRecordsSheet(userId){
  if(!dpCanHr()){ toast(tr('That page is for owners and managers.')); return; }
  var staff = dpStaff(), uid0 = userId || DP.recUser || (staff[0] && staff[0].id) || '';
  var list = (State.hrNotes || []).filter(function(n){ return !uid0 || n.userId === uid0; }).sort(function(a, b){ return String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
  var html = '<div class="sheet-head"><h2>' + tr('Staff records') + '</h2></div><div class="banner" style="display:block;">' + tr('Notes, training, commendations and warnings for each person. Only owners and managers can see these. Training here is for internal staff development, as records, not certificates.') + '</div>' +
    dpField('Employee', '<select id="rcWho">' + dpOpts(staff.map(function(u){ return [u.id, u.name]; }), uid0) + '</select>') +
    (list.length ? '<div class="rowlist">' + list.map(function(n){ return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(n.title) + '</div><div class="sub">' + esc(n.date) + ' · ' + esc(tr(DP_REC_KINDS[n.kind] || n.kind)) + ' · ' + esc(n.by || '') + '</div></div><div class="trail"><button class="btn btn-ghost" data-rd="' + n.id + '" type="button">' + tr('Delete') + '</button></div></div>' + (n.text ? '<div style="font-size:13px;margin-top:4px;">' + esc(n.text) + '</div>' : '') + '</div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 8px;">' + tr('No records for this person.') + '</div>') +
    '<div class="section-title">' + tr('Add a record') + '</div><div class="field-row">' + dpField('Kind', '<select id="rcKind">' + dpOpts(Object.keys(DP_REC_KINDS).map(function(k){ return [k, tr(DP_REC_KINDS[k])]; }), 'note') + '</select>') + dpField('Date', '<input id="rcDate" type="date" value="' + todayKey() + '">') + '</div>' +
    dpField('Title', '<input id="rcTitle" placeholder="e.g. First aid course">') + dpField('Details (optional)', '<textarea id="rcText" rows="3"></textarea>') + '<div id="rcErr"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="rcSave" type="button">' + tr('Save record') + '</button></div>' + dpBackBtn('rcBack');
  var ov = openSheet(html);
  ov.querySelector('#rcBack').addEventListener('click', function(){ closeModal(); openHrDept(); });
  ov.querySelector('#rcWho').addEventListener('change', function(){ DP.recUser = this.value; closeModal(); openRecordsSheet(this.value); });
  ov.querySelector('#rcSave').addEventListener('click', function(){
    var who = dpUser(ov.querySelector('#rcWho').value), title = ov.querySelector('#rcTitle').value.trim();
    if(!who || !title){ ov.querySelector('#rcErr').innerHTML = '<div class="banner">' + esc(tr('Choose the employee and write a title.')) + '</div>'; return; }
    var id = uid('hn'), doc = { userId:who.id, userName:who.name, kind:ov.querySelector('#rcKind').value, date:ov.querySelector('#rcDate').value || todayKey(), title:title, text:ov.querySelector('#rcText').value.trim(), by:(State.session && State.session.name) || '', createdAt:new Date().toISOString() };
    refs.hrNotes.doc(id).set(doc); State.hrNotes = (State.hrNotes || []).filter(function(x){ return x.id !== id; }).concat([Object.assign({ id:id }, doc)]);
    logAudit('create', 'hrRecord', id, doc.kind + ' record for ' + who.name); toast(tr('Saved')); closeModal(); openRecordsSheet(who.id);
  });
  ov.querySelectorAll('[data-rd]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-rd'); withRemoval('a staff record', function(){ refs.hrNotes.doc(id).delete(); State.hrNotes = (State.hrNotes || []).filter(function(x){ return x.id !== id; }); logAudit('delete', 'hrRecord', id, 'Staff record deleted'); closeModal(); openRecordsSheet(uid0); }); }); });
}
function openHrReportsSheet(){
  var year = new Date().getFullYear(), month = todayKey().slice(0, 7), staff = dpStaff();
  var html = '<div class="sheet-head"><h2>' + tr('HR reports') + '</h2></div><div class="banner" style="display:block;">' + tr('Each report downloads as a spreadsheet file (CSV).') + '</div><div class="rowlist">' +
    [['dir', 'Employee directory'], ['bal', 'Leave balances for ' + year], ['reg', 'Leave register'], ['hrs', 'Hours worked this month']].map(function(x){ return '<button class="row" type="button" data-hr="' + x[0] + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + tr(x[1]) + '</div></div></button>'; }).join('') + '</div>' + dpBackBtn('hrBack');
  var ov = openSheet(html);
  ov.querySelector('#hrBack').addEventListener('click', function(){ closeModal(); openHrDept(); });
  ov.querySelectorAll('[data-hr]').forEach(function(b){ b.addEventListener('click', function(){
    var k = b.getAttribute('data-hr');
    if(k === 'dir') dpDownload('employee-directory.csv', [['Name', 'Role', 'Job title', 'Type', 'Department', 'Start date', 'Contract ends', 'Phone', 'Email', 'Emergency contact', 'Emergency phone']].concat(staff.map(function(u){ var h = dpHr(u); return [u.name, dpRoleLabel(u), u.jobTitle || '', DP_EMP_TYPES[h.empType] || '', h.department || '', h.startDate || '', h.contractEnd || '', h.phone || '', h.email || u.email || '', h.emergencyName || '', h.emergencyPhone || '']; })));
    else if(k === 'bal') dpDownload('leave-balances-' + year + '.csv', [['Employee', 'Annual entitled', 'Annual used', 'Annual left', 'Sick entitled', 'Sick used', 'Sick left', 'Family entitled', 'Family used', 'Family left']].concat(staff.map(function(u){ var a = dpLeaveBalance(u, 'annual', year), s = dpLeaveBalance(u, 'sick', year), f = dpLeaveBalance(u, 'family', year); return [u.name, a.entitled, a.used, a.left, s.entitled, s.used, s.left, f.entitled, f.used, f.left]; })));
    else if(k === 'reg') dpDownload('leave-register.csv', [['Employee', 'Type', 'From', 'To', 'Working days', 'Status']].concat((State.hrLeave || []).map(function(l){ return [l.userName, DP_LEAVE_TYPES[l.type] || l.type, l.from, l.to, l.days, l.status]; })));
    else dpDownload('hours-' + month + '.csv', [['Employee', 'Days worked', 'Hours']].concat(staff.map(function(u){ var t = clockMonthTotals(u.id, month); return [u.name, t.days, t.hours]; })));
  }); });
}
function openHrSettingsSheet(){
  if(!isOwner()){ toast(tr('That page is for the owner.')); return; }
  var d = dpHrDefaults(), sat = !!(State.settings && State.settings.hrSaturday);
  var html = '<div class="sheet-head"><h2>' + tr('HR settings') + '</h2></div><div class="banner" style="display:block;">' + tr('These are starting values for the days of leave each person gets every year. You can change any one person in their profile. The rules that apply are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.') + '</div>' +
    '<div class="field-row">' + dpField('Annual leave days', '<input id="hsAnn" type="number" min="0" step="0.5" value="' + d.annual + '">') + dpField('Sick leave days', '<input id="hsSick" type="number" min="0" step="0.5" value="' + d.sick + '">') + dpField('Family days', '<input id="hsFam" type="number" min="0" step="0.5" value="' + d.family + '">') + '</div>' +
    '<div class="field"><label><input type="checkbox" id="hsSat"' + (sat ? ' checked' : '') + ' style="width:auto;margin-right:8px;">' + tr('Saturdays count as working days') + '</label></div>' +
    dpField('Pay day (day of the month, empty means the last day)', '<input id="hsPay" type="number" min="1" max="31" step="1" inputmode="numeric" value="' + esc(String((State.settings && State.settings.hrPayDay) || '')) + '" placeholder="' + tr('Last day') + '">') +
    '<div class="actions"><button class="btn btn-primary btn-block" id="hsSave" type="button">' + tr('Save') + '</button></div>' + dpBackBtn('hsBack');
  var ov = openSheet(html);
  ov.querySelector('#hsBack').addEventListener('click', function(){ closeModal(); openHrDept(); });
  ov.querySelector('#hsSave').addEventListener('click', function(){
    var n = function(i, dflt){ var x = parseFloat(ov.querySelector(i).value); return isFinite(x) && x >= 0 ? x : dflt; };
    var pd = parseInt(ov.querySelector('#hsPay').value, 10); pd = pd >= 1 && pd <= 31 ? pd : 0;
    btSave({ hrDefaults:{ annual:n('#hsAnn', 24), sick:n('#hsSick', 10), family:n('#hsFam', 5) }, hrSaturday:ov.querySelector('#hsSat').checked, hrPayDay:pd }); logAudit('update', 'hr', 'settings', 'HR settings saved'); toast(tr('Saved')); closeModal(); openHrDept();
  });
}

/* ================================ MENU, TILES, CALENDAR ================================ */
(function(){
  try{
    var _had = handleDrawerAction;
    handleDrawerAction = function(key){
      if(key === 'dept-fin'){ openMoneyDept(); return; }
      if(key === 'dept-hr'){ openHrDept(); return; }
      return _had(key);
    };
    var _mrh = menuRowsHtml;
    menuRowsHtml = function(){
      var html = _mrh(), mgr = dpCanHr(), hr = drawerRowHtml('dept-hr', DEPT_ICON_HTML('hr'), mgr ? 'HR department' : 'My leave and attendance', dpHrBadge());
      var fin = (dpCanFin() || dpCanAcct()) ? drawerRowHtml('dept-fin', DEPT_ICON_HTML('finance'), 'Finance and Accounting', null) : '';
      return '<div class="drawer-sub">Departments</div>' + fin + hr + html;
    };
    // approved leave shows on the calendar for managers
    var _cif = calItemsFor;
    calItemsFor = function(key){
      var items = _cif(key);
      try{ if(isManagerOrOwner()) dpOnLeave(key).forEach(function(l){ items.push({ kind:'leave', title:l.userName + ' ' + tr('is on leave'), sub:tr(DP_LEAVE_TYPES[l.type] || l.type), color:'#E8A21E' }); }); }catch(e){}
      return items;
    };
  }catch(e){}
})();
function DEPT_ICON_HTML(k){ return (typeof ICON3D !== 'undefined' && ICON3D[k]) ? ico3(k) : ''; }

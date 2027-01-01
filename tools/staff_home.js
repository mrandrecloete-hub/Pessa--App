/* ---- Staff dashboards: who I am and my shift, the next thing to do, my buttons, my own figures. One layout for every job. ---- */
function shJob(u, role){ var j = String((u && u.jobTitle) || '').trim(); return j ? tr(j.charAt(0).toUpperCase() + j.slice(1)) : tr(ROLE_LABELS[role] || role); }
function cntWord(n, one, many){ return (n || 0) + ' ' + tr(Number(n) === 1 ? one : many); }
function cutWords(t, n){ t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '').replace(/[ ,.:;]+$/, '') + '…'; }
function shIco(name, svg){ var i = ico3(name); return '<span class="sh-ico">' + (i || svg || '') + '</span>'; }
function shBtn(k, ico, label, n){ return '<button class="sh-act" type="button" ' + (k === 'calendar' ? 'data-tm' : 'data-me') + '="' + k + '">' + shIco(ico) + '<span class="sh-al">' + tr(label) + '</span>' + (n ? '<b class="sh-n">' + n + '</b>' : '') + '</button>'; }
function shLow(){ return State.products.filter(function(p){ return p.stockQty != null && p.stockQty <= (p.lowStock != null ? p.lowStock : State.settings.lowStockDefault); }).sort(function(a,b){ return a.stockQty - b.stockQty; }); }
function shHero(me, role){
  var h = new Date().getHours(), hi = h < 12 ? tr('Good morning') : (h < 18 ? tr('Good afternoon') : tr('Good evening')), log = clockOpenLog(me.id), brk = log && entOnBreak(log);
  return '<div class="me-hero sh-hero"><div class="sh-top"><div class="me-av">' + userAvatarInner(me.photo ? me : { name:State.session.name }) + '</div><div class="me-hi"><div class="hi">' + hi + '</div><div class="nm">' + esc(State.session.name) + '</div><div class="meta">' + esc(shJob(me, role)) + (me.employeeNo ? ' · ' + esc(me.employeeNo) : '') + '</div></div></div>' +
    (me.id ? '<div class="sh-shift' + (log ? (brk ? ' brk' : ' on') : '') + '"><div class="sh-st"><span class="l"><i></i>' + (log ? (brk ? tr('On a break, shift since') : tr('On shift since')) : tr('Not clocked in')) + '</span>' + (log ? '<span class="v num" data-clocktimer="' + log.inAt + '">' + fmtClock(log.inAt) + ' (' + fmtHM(clockMs(log)) + ')</span>' : '<span class="v">' + tr('Your hours start when you clock in.') + '</span>') + '</div>' +
      '<div class="sh-sb">' + (log ? '<button class="sh-cb quiet" type="button" data-tm="break">' + (brk ? tr('End break') : tr('Start break')) + '</button>' : '') + '<button class="sh-cb' + (log ? ' out' : '') + '" type="button" data-tm="clock">' + (log ? tr('Clock out') : tr('Clock in')) + '</button></div></div>' : '') + '</div>';
}
/** What this person should do now, most important first. Only from records this job may see. Each is [button, icon, title, line, colour]. */
function shSteps(me, role, low){
  var out = [], um = unreadMessages(), urgent = um.some(function(m){ return m.urgent; }), till = State.till.current, outN = low.filter(function(p){ return p.stockQty <= 0; }).length;
  var names = low.slice(0, 3).map(function(p){ return p.name; }).join(', ') + (low.length > 3 ? '…' : '');
  if(um.length){ var m0 = um[0]; out.push(['inbox', 'messages', um.length + ' ' + tr(um.length === 1 ? 'new message' : 'new messages'), msgFromName(m0) + ': ' + cutWords(m0.title || msgPreview(m0), 90), urgent ? 'red' : 'gold']); }
  if(role === 'cashier' && !till) out[urgent ? 'push' : 'unshift'](['till-open', 'till', tr('Open your till'), tr('Count the float first, then start selling.'), 'gold']);
  if(low.length && (role === 'cashier' || role === 'stockclerk')) out.push([role === 'cashier' ? 'lowlist' : 'stock', 'stock', tr('Stock alert') + ': ' + low.length + ' ' + tr(low.length === 1 ? 'product needs stock' : 'products need stock') + (outN ? ' (' + outN + ' ' + tr('out of stock') + ')' : ''), names, outN ? 'red' : 'gold']);
  if(role === 'hr'){ var pl = dpPendingLeave(); if(pl.length) out.push(['hrdash', 'hr', pl.length + ' ' + tr(pl.length === 1 ? 'leave request is waiting' : 'leave requests are waiting'), pl.slice(0, 3).map(function(l){ return (dpUser(l.userId) || {}).name || ''; }).filter(Boolean).join(', '), 'gold']); }
  if(!out.length || roleDesk(role) || (role === 'cashier' && till && !urgent)){
    var go = role === 'cashier' ? (me.posAccess === false ? ['sell', 'sell', tr('Ready to sell'), tr('Start the next sale.')] : ['pos', 'pos', tr('Ready to sell'), tr('Open the point of sale and serve the next customer.')]) :
      role === 'stockclerk' ? ['stock', 'stock', tr('Shelves look good'), tr('Nothing is running low.')] : role === 'hr' ? ['hrdash', 'hr', tr('HR dashboard'), tr('Staff, leave and hours in one place.')] : role === 'finance' ? ['findash', 'finance', tr('Finance dashboard'), tr('Money in, money out and bills in one place.')] : ['acctdash', 'accountant', tr('Accounting dashboard'), tr('Books, VAT and reports in one place.')];
    out[roleDesk(role) ? 'push' : 'unshift'](go.concat(['green']));
  }
  return out;
}
function shNextHtml(steps){
  return '<div class="sh-next">' + steps.slice(0, 4).map(function(s, i){ return '<button class="sh-step ' + s[4] + (i ? '' : ' first') + '" type="button" data-me="' + s[0] + '">' + shIco(s[1]) + '<span class="sh-tx">' + (i ? '' : '<span class="sh-k">' + tr(s[4] === 'green' ? 'Start here' : 'Do this next') + '</span>') + '<span class="sh-t">' + esc(s[2]) + '</span><span class="sh-s">' + esc(s[3]) + '</span></span><span class="sh-go" aria-hidden="true">›</span></button>'; }).join('') + '</div>';
}
function shKpis(list){ return '<div class="sh-kpis">' + list.map(function(x){ return '<' + (x[3] ? 'button type="button" data-me="' + x[3] + '"' : 'div') + ' class="sh-kpi' + (x[2] ? ' ' + x[2] : '') + '"><span class="l">' + tr(x[0]) + '</span><span class="v num">' + x[1] + '</span></' + (x[3] ? 'button' : 'div') + '>'; }).join('') + '</div>'; }
function shBars(days, cls){ var mx = Math.max.apply(null, days.map(function(d){ return d.t; }).concat([1])); return '<div class="sh-bars' + (cls ? ' ' + cls : '') + '">' + days.map(function(d, i){ return '<div class="c' + (i === 6 ? ' now' : '') + '" title="' + esc(d.l + ': ' + d.s) + '"><em class="num">' + (d.t && (i === 6 || d.t === mx) ? esc(d.b) : '') + '</em><span><i class="lc-auto" style="height:' + (d.t ? Math.max(5, Math.round(d.t / mx * 100)) : 0) + '%"></i></span><b>' + esc(d.l) + '</b></div>'; }).join('') + '</div>'; }
function shDays(fn){ var out = []; for(var i = 6; i >= 0; i--){ var d = new Date(); d.setDate(d.getDate() - i); out.push(Object.assign({ l:d.toLocaleDateString(uiLocale(), { weekday:'short' }).slice(0, 2) }, fn(todayKey(d)))); } return out; }
/** My own hours: the last 7 days as bars, this month, tips, and the three buttons. */
function tmCardHtml(){
  var me = tmMe(); if(!me) return '';
  var month = todayKey().slice(0, 7), tot = clockMonthTotals(me.id, month), tp = tipsOf(me.id, month), tipsOn = !isRestricted() || (State.session||{}).role === 'cashier', wk = 0;
  var logs = State.clockLogs.filter(function(l){ return l.userId === me.id && Date.now() - new Date(l.inAt) < 8 * 864e5; }), days = shDays(function(k){ var t = logs.filter(function(l){ return todayKey(new Date(l.inAt)) === k; }).reduce(function(a, l){ return a + clockMs(l); }, 0); wk += t; return { t:t, s:fmtHM(t), b:fmtHM(t) }; });
  return '<div class="sh-card tm-card"><div class="sh-h"><span class="section-title">' + tr('My hours') + '</span><b class="num">' + tr('This month') + ': ' + fmtHM(tot.ms) + '</b></div>' +
    (wk ? shBars(days, 'hrs') : '<div class="sh-empty">' + tr('No hours in the last 7 days.') + '</div>') +
    '<div class="sh-line"><span>' + tr('Days worked this month') + '</span><b class="num">' + tot.days + '</b></div>' + (tipsOn || tp > 0 ? '<div class="sh-line"><span>' + tr('Tips this month') + '</span><b class="num">' + fmtMoney(tp) + '</b></div>' : '') +
    '<div class="sh-chips"><button type="button" data-tm="mytimes">' + tr('My hours') + '</button><button type="button" data-tm="calendar">' + tr('Calendar') + '</button>' + (tipsOn ? '<button type="button" data-tm="tip">' + tr('Record a tip') + '</button>' : '') + '</div></div>';
}
var shFin = { at:0, key:'', v:null };
function shFinNow(){ var key = [WS.id, todayKey(), State.sales.length, State.expenses.length, State.invoices.length].join('|'); if(shFin.key !== key || Date.now() - shFin.at > 15000) shFin = { at:Date.now(), key:key, v:dpFinSummary(dpMonthStart(), todayKey()) }; return shFin.v; }
function shSalesHtml(me, all, till){
  var tk = todayKey(), day = function(s){ return todayKey(new Date(s.createdAt)); }, mine = all.filter(function(s){ return day(s) === tk; }), total = posSum(mine), blind = till && tillBlind(till), by = { cash:0, card:0, wallet:0, credit:0 }, best = 0, wk = 0;
  mine.forEach(function(s){ salePayParts(s).forEach(function(q){ by[q.method] = (by[q.method] || 0) + q.amount; }); });
  var days = shDays(function(k){ var t = posSum(all.filter(function(s){ return day(s) === k; })); wk += t; if(k !== tk) best = Math.max(best, t); return { t:t, s:fmtMoney(t), b:fmtMoney(t).replace(/[.,]\d\d$/, '') }; }), sum = by.cash + by.card + by.wallet + by.credit;
  var M = [['cash', 'Cash'], ['card', 'Card'], ['wallet', 'Mobile wallet'], ['credit', 'Credit']];
  var out = '<div class="sh-card sh-sales"><span class="section-title">' + tr('Your sales today') + '</span><div class="sh-big num">' + fmtMoney(total) + '</div><div class="sh-sub">' + (mine.length ? mine.length + ' ' + tr(mine.length === 1 ? 'sale' : 'sales') + ' · ' + tr('average') + ' ' + fmtMoney(total / mine.length) : tr('No sales yet today. Your first sale shows here.')) + '</div>';
  if(!blind && sum > 0) out += '<div class="sh-split">' + M.map(function(m){ return by[m[0]] > 0 ? '<i class="p-' + m[0] + '" style="flex:' + by[m[0]] + '"></i>' : ''; }).join('') + '</div><div class="sh-leg">' + M.map(function(m){ return by[m[0]] > 0 ? '<span><i class="p-' + m[0] + '"></i>' + tr(m[1]) + ' <b class="num">' + fmtMoney(by[m[0]]) + '</b></span>' : ''; }).join('') + '</div>';
  if((best > 0 || total > 0) && me.showGoal !== false){
    var won = total >= best && total > 0, pct = best > 0 ? Math.min(100, Math.round(total / best * 100)) : 100;
    out += '<div class="me-goal sh-goal"><div class="gt"><span>' + (won ? tr('New best day!') : tr('Beat your best day')) + '</span><b class="num">' + pct + '%</b></div><div class="gbar"><i style="width:' + pct + '%"></i></div><div class="gs">' + (won ? tr('Well done, keep going!') : fmtMoney(Math.max(0, best - total)) + ' ' + tr('to go')) + '</div></div>';
  }
  out += '</div>';
  out += '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr('My till') + '</span><em class="sh-pill' + (till ? ' on' : '') + '">' + (till ? tr('Open') : tr('Closed')) + '</em></div>' + (till
    ? '<div class="sh-line"><span>' + tr('Open since') + '</span><b>' + fmtDateTime(till.openedAt) + '</b></div><div class="sh-line"><span>' + tr('Opening float') + '</span><b class="num">' + fmtMoney(till.openingFloat || 0) + '</b></div>' + (blind ? '<div class="sh-empty">' + tr('Count the cash first. Pesa shows the amounts after your count.') + '</div>' : (function(){ var tt = tillTotals(till.id); return '<div class="sh-line big"><span>' + tr('Cash expected in drawer') + '</span><b class="num">' + fmtMoney((till.openingFloat || 0) + tt.totals.cash - (tt.cashBack || 0)) + '</b></div>'; })())
    : '<div class="sh-empty">' + tr('Your till is closed. Open it before you start selling.') + '</div>') + '</div>';
  if(wk > 0) out += '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr('My last 7 days') + '</span><b class="num">' + fmtMoney(wk) + '</b></div>' + shBars(days) + '</div>';
  if(all.length) out += '<div class="section-title">' + tr('My recent sales') + '</div><div class="rowlist">' + all.slice(0, 5).map(function(s){ return '<div class="row" role="button" tabindex="0" data-me-sale="' + s.id + '"><div class="main"><div class="title">' + esc(posSaleWho(s)) + '</div><div class="sub">' + esc(fmtDateTime(s.createdAt)) + ' · ' + tr(saleIsSplit(s) ? 'Split payment' : s.paymentMethod === 'wallet' ? 'Mobile wallet' : (s.paymentMethod || 'cash').charAt(0).toUpperCase() + (s.paymentMethod || 'cash').slice(1)) + '</div></div><div class="trail"><div class="amt num">' + fmtMoney(s.total) + '</div></div></div>'; }).join('') + '</div>';
  return out;
}
function renderMe(){
  var me = State.users.find(function(x){ return x.id === (State.session||{}).userId; }) || {}, role = State.session.role, desk = roleDesk(role), low = shLow(), um = unreadMessages().length, till = State.till.current, mid = '', acts = '';
  var lowHtml = '<div class="section-title" data-lowlist="1">' + tr('Running low') + ' (' + low.length + ')</div>' + (low.length ? '<div class="rowlist">' + low.slice(0, 6).map(function(p){
    return '<div class="row"><div class="main"><div class="title">' + esc(p.name) + '</div></div><div class="trail"><div class="amt num" style="color:' + (p.stockQty <= 0 ? 'var(--danger)' : 'inherit') + '">' + (p.stockQty <= 0 ? tr('Out') : p.stockQty + ' ' + esc(p.unit || tr('left'))) + '</div></div></div>'; }).join('') + '</div>' : '<div style="font-size:13px;color:var(--text-muted);">' + tr('Nothing is running low.') + '</div>');
  var rec = !desk || meHasRecords() ? shBtn('records', 'stocktake', 'My records') : '', tail = (desk ? '' : shBtn('report', 'reports', 'Work report')) + rec + shBtn('myhr', 'hr', 'My leave') + (role === 'stockclerk' ? '' : shBtn('calendar', 'reconcile', 'Calendar')) + shBtn('profile', 'team', 'My profile');
  if(role === 'cashier'){
    acts = (me.posAccess === false ? shBtn('sell', 'sell', 'New sale') : shBtn('pos', 'pos', 'Point of sale')) + shBtn(till ? 'till-close' : 'till-open', 'till', till ? 'Close till' : 'Open till');
    mid = shSalesHtml(me, State.sales.filter(function(s){ return s.cashierName === State.session.name; }), till);
  } else if(role === 'stockclerk'){
    acts = shBtn('stock', 'stock', 'Open stock') + shBtn('waste', 'wastage', 'Record wastage') + shBtn('addprod', 'purchase', 'Add a product');
    var outN = low.filter(function(p){ return p.stockQty <= 0; }).length, good = State.products.length - low.length, pct = State.products.length ? Math.round(good / State.products.length * 100) : 0;
    mid = '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr('My shelves') + '</span>' + (State.products.length ? '<b class="num">' + pct + '% ' + tr('well stocked') + '</b>' : '') + '</div>' + (State.products.length ? '<div class="sh-meter"><i style="flex:' + good + '"></i><i class="lo" style="flex:' + (low.length - outN) + '"></i><i class="no" style="flex:' + outN + '"></i></div>' : '') +
      shKpis([['Products', State.products.length, '', 'stock'], ['Running low', low.length - outN, low.length - outN ? 'gold' : '', 'stock'], ['Out of stock', outN, outN ? 'red' : '', 'stock'], ['Wastage logged', State.wastage.filter(function(w){ return w.userName === State.session.name || w.recordedBy === State.session.name; }).length, '', 'waste']]) + '</div>' + (low.length ? lowHtml : '');
  } else if(role === 'hr'){
    var on = State.clockLogs.filter(function(l){ return !l.outAt && Date.now() - new Date(l.inAt) < 16 * 3600000; }).length, pl = dpPendingLeave().length;
    mid = '<div class="sh-card"><span class="section-title">' + tr('The team today') + '</span>' + shKpis([['Staff', dpStaff().length, '', 'hrdash'], ['On shift now', on, '', 'hrdash'], ['On leave today', dpOnLeave(todayKey()).length, '', 'hrdash'], ['Leave requests', pl, pl ? 'gold' : '', 'hrdash']]) + '</div>';
  } else if(role === 'finance' || role === 'accountant'){
    var fin = role === 'finance', f = null;
    try{ f = (fin ? dpCanFin() : dpCanAcct()) ? shFinNow() : null; }catch(e){}
    if(f) mid = '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr('This month') + '</span></div>' + shKpis(fin ? [['Takings', fmtMoney(f.takings), '', 'findash'], ['Spent', fmtMoney(f.spent), 'gold', 'findash'], ['Customers owe', fmtMoney(f.receivables), '', 'findash'], ['You owe suppliers', fmtMoney(f.payables), f.payables > 0 ? 'gold' : '', 'findash']]
      : [['Income', fmtMoney(f.revenue), '', 'acctdash'], ['Costs', fmtMoney(dpNum(f.cost + f.expenses)), 'gold', 'acctdash'], ['Profit', fmtMoney(f.net), f.net < 0 ? 'red' : '', 'acctdash'], ['VAT on sales', fmtMoney(f.vat), '', 'acctdash']]) + '</div>';
  }
  acts += shBtn('inbox', 'messages', 'Messages', um);
  return '<div class="sh">' + shHero(me, role) + shNextHtml(shSteps(me, role, low)) +
    (bsOn() ? '<button class="sh-blaze" type="button" data-me="blaze"><img src="' + BZ_FACE + '" alt=""><span><b>' + tr('Ask Blaze') + '</b><em>' + tr('Prices, stock, how to do things and your own hours.') + '</em></span><span class="sh-go" aria-hidden="true">›</span></button>' : '') +
    '<div class="sh-dock">' + acts + tail + '</div><div class="sh-cols">' + mid + tmCardHtml() + '</div>' + (role === 'cashier' ? '<div data-lowbox="1" style="display:none;">' + lowHtml + '</div>' : '') +
    (!isInstalledApp() && me.showHints !== false ? '<div class="me-msg" data-me="install"><div class="t">' + ICONS.info + '<span>' + tr('Install Pesa on this device') + '</span></div><div class="s">' + tr('Opens in its own window and works offline.') + '</div></div>' : '') + meEndHtml() + '</div>';
}

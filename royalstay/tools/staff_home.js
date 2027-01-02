/* ---- Staff dashboards: who I am and my shift, the next thing to do, my buttons, my own work. Every lodge job has its own. ---- */
function shJob(u, role){ var j = String((u && u.jobTitle) || '').trim(); return j ? tr(j.charAt(0).toUpperCase() + j.slice(1)) : tr(ROLE_LABELS[role] || role); }
function cntWord(n, one, many){ return (n || 0) + ' ' + tr(Number(n) === 1 ? one : many); }
function cutWords(t, n){ t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '').replace(/[ ,.:;]+$/, '') + '…'; }
var SH_KINDS = ['house', 'wait', 'cook', 'spa', 'guide', 'fix', 'shop', 'stores'];   // the same order as VH_JOBS
/** Which dashboard: by job title; without one a front desk person (cashier role) or a stock clerk. */
function shKind(me, role){
  if(bizType() !== 'hospitality') return role === 'stockclerk' ? 'stores' : 'desk';
  var t = String(me.jobTitle || ''), i = vJobOf(t) ? VH_JOBS.findIndex(function(j){ return j.re.test(t); }) : -1;
  return i > -1 ? SH_KINDS[i] : role === 'stockclerk' ? 'stock' : 'desk';
}
var SH_LABEL = { 'v-tasks':'Tasks', 'v-maint':'Maintenance', 'v-news':'News', 'v-house':'Room cleaning', 'v-day':'Day sheet', 'v-stores':'Stores', 'v-lost':'Lost and found', 'v-tabs':'Tabs', 'v-resv':'Table reservations', 'v-kds':'Kitchen board', 'v-bar':'Bar', 'v-yield':'Kitchen weights', 'v-spa':'Spa', 'v-activities':'Activities', 'v-shops':'Lodge shops', 'v-stall':'Farmstall', 'v-curio':'Curio shop', 'v-bookings':'Bookings', 'v-rooms':'Rooms', 'v-guests':'Guests' };
var SH_PIC = { inbox:'inbox', report:'tab-reports', records:'tab-invoices', profile:'my-account', stock:'tab-stock', pos:'v-stall', till:'v-stall' };
var SH_SVG = { pos:'till', sell:'cart', 'till-open':'clock', 'till-close':'clock', waste:'trash', addprod:'plus', calendar:'clock', newstay:'plus' };
function shIco(k){ var key = SH_PIC[k] || k; return '<span class="sh-ico">' + (SH_SVG[k] ? '<span class="vhd-ico">' + (ICONS[SH_SVG[k]] || ICONS.clipboard) + '</span>' : vPicIco(key)) + '</span>'; }
/** A press is a lodge page (v-...), a lodge action (q:...), or one of the staff actions. */
function shAct(k){ return k.indexOf('v-') === 0 ? 'data-lgo="' + k + '"' : k.indexOf('q:') === 0 ? 'data-vq="' + k.slice(2) + '"' : k === 'calendar' ? 'data-tm="calendar"' : 'data-me="' + k + '"'; }
/* long Afrikaans and German words break at a good place on a small phone */
function shShy(t){ return String(t).replace(/^(Instand|Tafel|Kamer|Kombuis|Zimmer|Küchen|Tisch|Aandenkings|Andenken|Nachrichten)(?=[a-zäöü]{5})/, '$1\u00AD'); }
function shBtn(k, label, n){ return '<button class="sh-act" type="button" ' + shAct(k) + '>' + shIco(k.replace('q:', '')) + '<span class="sh-al">' + shShy(tr(label || SH_LABEL[k])) + '</span>' + (n ? '<b class="sh-n">' + n + '</b>' : '') + '</button>'; }
function shLow(){ return State.products.filter(function(p){ return !p.isService && p.stockQty != null && p.stockQty <= (p.lowStock != null ? p.lowStock : State.settings.lowStockDefault); }).sort(function(a, b){ return a.stockQty - b.stockQty; }); }
function shHero(me, role){
  var h = new Date().getHours(), hi = h < 12 ? tr('Good morning') : (h < 18 ? tr('Good afternoon') : tr('Good evening')), log = clockOpenLog(me.id), brk = log && entOnBreak(log);
  return '<div class="me-hero sh-hero"><div class="sh-top"><div class="me-av">' + userAvatarInner(me.photo ? me : { name:State.session.name }) + '</div><div class="me-hi"><div class="hi">' + hi + '</div><div class="nm">' + esc(State.session.name) + '</div><div class="meta">' + esc(shJob(me, role)) + (me.employeeNo ? ' · ' + esc(me.employeeNo) : '') + '</div></div></div>' +
    (me.id ? '<div class="sh-shift' + (log ? (brk ? ' brk' : ' on') : '') + '"><div class="sh-st"><span class="l"><i></i>' + (log ? (brk ? tr('On a break, shift since') : tr('On shift since')) : tr('Not clocked in')) + '</span>' + (log ? '<span class="v num" data-clocktimer="' + log.inAt + '">' + fmtClock(log.inAt) + ' (' + fmtHM(clockMs(log)) + ')</span>' : '<span class="v">' + tr('Your hours start when you clock in.') + '</span>') + '</div>' +
      '<div class="sh-sb">' + (log ? '<button class="sh-cb quiet" type="button" data-tm="break">' + (brk ? tr('End break') : tr('Start break')) + '</button>' : '') + '<button class="sh-cb' + (log ? ' out' : '') + '" type="button" data-tm="clock">' + (log ? tr('Clock out') : tr('Clock in')) + '</button></div></div>' : '') + '</div>';
}
/** Today's work of this job, read from the lodge's own records. */
function shData(kind, me){
  var t = todayKey(), nm = vMe(), d = { t:t, mine:function(x){ return !x || x === nm; } }, now = new Date().toTimeString().slice(0, 5), tk = entList('kitchenTickets').filter(function(x){ return x.status !== 'served'; });
  d.now = now;
  d.tasks = vList('hosTasks').filter(function(x){ return x.status === 'open' && d.mine(x.assignee) && String(x.due || t) <= t; }).sort(function(a, b){ return (b.assignee ? 1 : 0) - (a.assignee ? 1 : 0) || String(a.due).localeCompare(String(b.due)); });
  d.news = vList('hosNews').filter(function(x){ return x.active !== false && Date.now() - new Date(x.createdAt) < 3 * 864e5; }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); })[0];
  if(kind === 'wait' || kind === 'cook'){
    var bar = /bar|kroeg/i.test(String(me.jobTitle || '')), long = function(x){ return x.status !== 'ready' && Date.now() - new Date(x.createdAt) > 15 * 60000; };
    if(kind === 'cook') tk = tk.filter(function(x){ return x.dept !== 'Bar'; }); else if(bar && !/wait|kelner|kellner/i.test(String(me.jobTitle || ''))) d.bar = true;
    d.ready = tk.filter(function(x){ return x.status === 'ready'; }); d.open = tk.filter(function(x){ return x.status !== 'ready'; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); }); d.late = d.open.filter(long);
    d.resv = vList('hosTableRes').filter(function(x){ return x.status === 'booked' && x.date === t; }).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); });
    d.tabs = vList('hosTabs').filter(function(x){ return x.status === 'open'; });
  }
  if(kind === 'cook') d.day = lgDay(t);
  if(kind === 'house' || kind === 'stock'){ d.work = hkWork().filter(function(x){ return kind === 'stock' || d.mine(x.r.cleaner); }); d.clean = d.work.filter(function(x){ return x.r.status === 'dirty'; }); d.rooms = vRooms(); }
  if(kind === 'desk'){
    var bk = vList('hosBookings'); d.arr = bk.filter(function(b){ return b.status === 'reserved' && !b.hold && b.checkIn === t; }); d.inn = bk.filter(function(b){ return b.status === 'in'; }); d.dep = d.inn.filter(function(b){ return b.checkOut <= t; }); d.over = d.inn.filter(function(b){ return b.checkOut < t; }); d.rooms = vRooms();
    d.wait = d.arr.filter(function(b){ var r = d.rooms.find(function(x){ return x.id === b.roomId; }); return r && !lgReady(r); });
  }
  if(kind === 'guide'){ var ac = vList('hosActivities').filter(function(a){ return a.status === 'booked' && a.date >= t && d.mine(a.guide); }).sort(function(a, b){ return String(a.date + a.time).localeCompare(String(b.date + b.time)); }); d.trips = ac.filter(function(a){ return a.date === t; }); d.tom = ac.filter(function(a){ return a.date === vAddDays(t, 1); }); d.next = d.trips.find(function(a){ return String(a.time || '') >= now; }); }
  if(kind === 'fix'){ var fx = vList('hosMaint'); d.fix = fx.filter(function(x){ return x.status === 'open'; }).sort(function(a, b){ return (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || String(a.createdAt).localeCompare(String(b.createdAt)); }); d.urg = d.fix.filter(function(x){ return x.urgent; }); }
  if(kind === 'spa'){ d.appts = vApptsOn(t).filter(function(a){ return (!a.stylistId || a.stylistId === me.id) && a.status !== 'noshow'; }).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); }); d.todo = d.appts.filter(function(a){ return a.status !== 'done'; }); d.next = d.todo[0]; }
  return d;
}
/** What this person should do now, most important first: [press, title, line, colour, picture]. */
function shSteps(me, role, kind, d, low, sells){
  var out = [], um = unreadMessages(), urgent = um.some(function(m){ return m.urgent; }), till = State.till.current, outN = low.filter(function(p){ return p.stockQty <= 0; }).length, names = function(l){ return l.slice(0, 3).join(', ') + (l.length > 3 ? '…' : ''); };
  var msg = um.length ? ['inbox', cntWord(um.length, 'new message', 'new messages'), um[0].fromName + ': ' + cutWords(um[0].title || msgPreview(um[0]), 90), urgent ? 'red' : 'gold'] : null;
  if(msg && urgent) out.push(msg);
  if(sells && !till && role === 'cashier') out.push(['till-open', tr('Open your till'), tr('Count the float first, then start selling.'), 'gold']);
  if(kind === 'desk' && d.arr){
    if(d.over.length) out.push(['q:inh', cntWord(d.over.length, 'guest should have left already', 'guests should have left already'), names(d.over.map(function(b){ return b.roomName; })), 'red', 'v-bookings']);
    if(d.wait.length) out.push(['v-house', cntWord(d.wait.length, 'room is not ready for a guest arriving today', 'rooms are not ready for guests arriving today'), names(d.wait.map(function(b){ return b.roomName; })), 'gold']);
    if(d.arr.length) out.push(['q:arr', cntWord(d.arr.length, 'guest arrives today', 'guests arrive today'), names(d.arr.map(function(b){ return b.roomName; })), 'green', 'v-bookings']);
    if(d.dep.length > d.over.length) out.push(['q:inh', cntWord(d.dep.length - d.over.length, 'guest leaves today', 'guests leave today'), names(d.dep.filter(function(b){ return b.checkOut === d.t; }).map(function(b){ return b.roomName; })), 'green', 'v-rooms']);
  }
  if(kind === 'wait'){
    if(d.ready.length) out.push(['v-kds', cntWord(d.ready.length, 'order is ready to serve', 'orders are ready to serve'), names(d.ready.map(function(x){ return x.table; })), 'gold']);
    var nr = d.resv.find(function(x){ return String(x.time) >= d.now; }); if(nr) out.push(['v-resv', tr('Next table') + ': ' + (nr.time || ''), (nr.table ? nr.table + ', ' : '') + nr.people + ' ' + tr('people'), 'green']);
  }
  if(kind === 'cook'){
    if(d.late.length) out.push(['v-kds', cntWord(d.late.length, 'order is waiting long', 'orders are waiting long'), names(d.late.map(function(x){ return x.table; })), 'red']);
    else if(d.open.length) out.push(['v-kds', cntWord(d.open.length, 'order to prepare', 'orders to prepare'), names(d.open.map(function(x){ return x.table; })), 'gold']);
    if(d.day.diet.length) out.push(['v-day', cntWord(d.day.diet.length, 'guest has a food need or allergy', 'guests have food needs or allergies'), tr('Read them before you cook.'), 'gold']);
  }
  if(kind === 'house' && d.work.length){ var f = d.work[0]; out.push(['v-house', tr(f.p < 3 ? 'Daily service' : 'Clean') + ' ' + f.r.name + (f.first ? ' ' + tr('first') : ''), f.first ? tr('A guest arrives in this room today.') : d.work.length > 1 ? cntWord(d.work.length - 1, 'more room after this one', 'more rooms after this one') : tr('This is the last one.'), f.first ? 'red' : 'gold']); }
  if(kind === 'guide' && d.next) out.push(['v-activities', tr('Next trip') + ': ' + (d.next.time || '') + ' ' + lgActName(d.next), d.next.people + ' ' + tr('people'), 'gold']);
  if(kind === 'fix' && d.fix.length) out.push(['v-maint', d.fix[0].place + ': ' + cutWords(d.fix[0].problem, 60), d.fix[0].urgent ? tr('Urgent') : tr('Reported') + ' ' + vDayLabel(String(d.fix[0].createdAt).slice(0, 10)), d.fix[0].urgent ? 'red' : 'gold']);
  if(kind === 'spa' && d.next) out.push(['v-spa', tr('Next appointment') + ': ' + (d.next.time || ''), (d.next.serviceNames || []).join(', '), 'gold']);
  if(d.tasks.length) out.push(['v-tasks', cntWord(d.tasks.length, 'task for today', 'tasks for today'), cutWords((d.tasks[0].roomName ? d.tasks[0].roomName + ': ' : '') + d.tasks[0].title, 90), 'gold']);
  if(msg && !urgent) out.push(msg);
  if(low.length && (kind === 'stores' || kind === 'stock')) out.push(['stock', tr('Stock alert') + ': ' + cntWord(low.length, 'product needs stock', 'products need stock') + (outN ? ' (' + outN + ' ' + tr('out of stock') + ')' : ''), names(low.map(function(p){ return p.name; })), outN ? 'red' : 'gold']);
  if(low.length && sells && role === 'cashier') out.push(['lowlist', tr('Stock alert') + ': ' + cntWord(low.length, 'product needs stock', 'products need stock') + (outN ? ' (' + outN + ' ' + tr('out of stock') + ')' : ''), names(low.map(function(p){ return p.name; })), outN ? 'red' : 'gold', 'stock']);
  if(d.news) out.push(['v-news', tr('News') + ': ' + cutWords(d.news.title, 60), cutWords(d.news.body, 90), 'green']);
  if(!out.length && kind === 'desk' && !d.arr) out.push(['pos', tr('Ready to sell'), tr('Open the point of sale and serve the next customer.'), 'green']);
  if(!out.length) out.push({ desk:['v-bookings', tr('The front desk is up to date'), tr('Open the bookings for the days ahead.')], wait:['v-tabs', tr('Ready to serve'), tr('Open a tab for the next table.')], cook:['v-kds', tr('No orders waiting'), tr('New orders show on the kitchen board.')], house:['v-house', tr('All rooms are done'), tr('Nothing to clean right now.')], guide:['v-activities', tr('No more trips today'), d.tom && d.tom.length ? cntWord(d.tom.length, 'trip tomorrow', 'trips tomorrow') : tr('Nothing booked for tomorrow yet.')], fix:['v-maint', tr('Nothing waiting for repair'), tr('New reports show here.')], spa:['v-spa', tr('No more appointments today'), tr('Open the calendar for the days ahead.')], shop:['v-shops', tr('Ready to sell'), tr('Open the shop till and serve the next customer.')], stores:['stock', tr('Shelves look good'), tr('Nothing is running low.')], stock:['stock', tr('Shelves look good'), tr('Nothing is running low.')] }[kind].concat(['green']));
  return out;
}
function shNextHtml(steps){
  return '<div class="sh-next">' + steps.slice(0, 4).map(function(s, i){ return '<button class="sh-step ' + s[3] + (i ? '' : ' first') + '" type="button" ' + shAct(s[0]) + '>' + shIco(s[4] || s[0]) + '<span class="sh-tx">' + (i ? '' : '<span class="sh-k">' + tr(s[3] === 'green' ? 'Start here' : 'Do this next') + '</span>') + '<span class="sh-t">' + esc(s[1]) + '</span><span class="sh-s">' + esc(s[2]) + '</span></span><span class="sh-go" aria-hidden="true">›</span></button>'; }).join('') + '</div>';
}
/* figures: [label, value, colour, press] */
function shKpis(list){ return '<div class="sh-kpis">' + list.map(function(x){ return '<' + (x[3] ? 'button type="button" ' + shAct(x[3]) : 'div') + ' class="sh-kpi' + (x[2] ? ' ' + x[2] : '') + '"><span class="l">' + tr(x[0]) + '</span><span class="v num">' + x[1] + '</span></' + (x[3] ? 'button' : 'div') + '>'; }).join('') + '</div>'; }
/* a short list: [press, left, title, line, pill, colour] */
function shList(list){ return '<div class="sh-list">' + list.slice(0, 5).map(function(x){ return '<button type="button" class="sh-li" ' + (x[0].charAt(0) === '#' ? 'data-vq="stay" data-id="' + esc(x[0].slice(1)) + '"' : shAct(x[0])) + '>' + (x[1] ? '<b class="num">' + esc(x[1]) + '</b>' : '') + '<span><em>' + esc(x[2]) + '</em>' + (x[3] ? '<small>' + esc(x[3]) + '</small>' : '') + '</span>' + (x[4] ? '<i class="' + (x[5] || '') + '">' + esc(x[4]) + '</i>' : '') + '</button>'; }).join('') + '</div>'; }
function shCard(title, side, inner){ return '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr(title) + '</span>' + (side ? '<b class="num">' + side + '</b>' : '') + '</div>' + inner + '</div>'; }
function shMeter(parts){ return '<div class="sh-meter">' + parts.map(function(p){ return p[0] ? '<i class="' + p[1] + '" style="flex:' + p[0] + '"></i>' : ''; }).join('') + '</div>'; }
function shBars(days, cls){ var mx = Math.max.apply(null, days.map(function(d){ return d.t; }).concat([1])); return '<div class="sh-bars' + (cls ? ' ' + cls : '') + '">' + days.map(function(d, i){ return '<div class="c' + (i === 6 ? ' now' : '') + '" title="' + esc(d.l + ': ' + d.s) + '"><em class="num">' + (d.t && (i === 6 || d.t === mx) ? esc(d.b) : '') + '</em><span><i style="height:' + (d.t ? Math.max(5, Math.round(d.t / mx * 100)) : 0) + '%"></i></span><b>' + esc(d.l) + '</b></div>'; }).join('') + '</div>'; }
function shDays(fn){ var out = []; for(var i = 6; i >= 0; i--){ var d = new Date(); d.setDate(d.getDate() - i); out.push(Object.assign({ l:d.toLocaleDateString(uiLocale(), { weekday:'short' }).slice(0, 2) }, fn(todayKey(d)))); } return out; }
/** My own hours: the last 7 days as bars, this month, tips, and the three buttons. */
function tmCardHtml(){
  var me = tmMe(); if(!me) return '';
  var month = todayKey().slice(0, 7), tot = clockMonthTotals(me.id, month), tp = tipsOf(me.id, month), wk = 0;
  var logs = State.clockLogs.filter(function(l){ return l.userId === me.id && Date.now() - new Date(l.inAt) < 8 * 864e5; }), days = shDays(function(k){ var t = logs.filter(function(l){ return todayKey(new Date(l.inAt)) === k; }).reduce(function(a, l){ return a + clockMs(l); }, 0); wk += t; return { t:t, s:fmtHM(t), b:fmtHM(t) }; });
  return '<div class="sh-card tm-card"><div class="sh-h"><span class="section-title">' + tr('My hours') + '</span><b class="num">' + tr('This month') + ': ' + fmtHM(tot.ms) + '</b></div>' +
    (wk ? shBars(days, 'hrs') : '<div class="sh-empty">' + tr('No hours in the last 7 days.') + '</div>') +
    '<div class="sh-line"><span>' + tr('Days worked this month') + '</span><b class="num">' + tot.days + '</b></div>' + ('<div class="sh-line"><span>' + tr('Tips this month') + '</span><b class="num">' + fmtMoney(tp) + '</b></div>') +
    '<div class="sh-chips"><button type="button" data-tm="mytimes">' + tr('My hours') + '</button><button type="button" data-tm="calendar">' + tr('Calendar') + '</button>' + '<button type="button" data-tm="tip">' + tr('Record a tip') + '</button>' + '</div></div>';
}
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
    ? '<div class="sh-line"><span>' + tr('Open since') + '</span><b>' + fmtDateTime(till.openedAt) + '</b></div><div class="sh-line"><span>' + tr('Opening float') + '</span><b class="num">' + fmtMoney(till.openingFloat || 0) + '</b></div>' + (blind ? '<div class="sh-empty">' + tr('Count the cash first. RoyalStay shows the amounts after your count.') + '</div>' : (function(){ var tt = tillTotals(till.id); return '<div class="sh-line big"><span>' + tr('Cash expected in drawer') + '</span><b class="num">' + fmtMoney(tillExpected(State.tillSessions.find(function(x){ return x.id === till.id; }) || till, tt)) + '</b></div>'; })())
    : '<div class="sh-empty">' + tr('Your till is closed. Open it before you start selling.') + '</div>') + '</div>';
  if(wk > 0) out += '<div class="sh-card"><div class="sh-h"><span class="section-title">' + tr('My last 7 days') + '</span><b class="num">' + fmtMoney(wk) + '</b></div>' + shBars(days) + '</div>';
  if(all.length) out += '<div class="section-title">' + tr('My recent sales') + '</div><div class="rowlist">' + all.slice(0, 5).map(function(s){ return '<div class="row" role="button" tabindex="0" data-me-sale="' + s.id + '"><div class="main"><div class="title">' + esc(posSaleWho(s)) + '</div><div class="sub">' + esc(fmtDateTime(s.createdAt)) + ' · ' + tr(s.paymentMethod === 'wallet' ? 'Mobile wallet' : (s.paymentMethod || 'cash').charAt(0).toUpperCase() + (s.paymentMethod || 'cash').slice(1)) + '</div></div><div class="trail"><div class="amt num">' + fmtMoney(s.total) + '</div></div></div>'; }).join('') + '</div>';
  return out;
}
/** The cards with this job's own work. */
function shWorkHtml(kind, d, low){
  var h = '';
  if(kind === 'desk' && d.arr){
    var ready = d.rooms.filter(function(r){ return lgReady(r) && !d.inn.some(function(b){ return b.roomId === r.id; }); }).length, off = d.rooms.filter(function(r){ return r.status === 'maintenance'; }).length;
    h += shCard('Front desk today', d.rooms.length ? d.inn.length + ' ' + tr('of') + ' ' + d.rooms.length + ' ' + tr('rooms in use') : '', (d.rooms.length ? shMeter([[d.inn.length, ''], [ready, 'ok'], [Math.max(0, d.rooms.length - d.inn.length - ready), 'lo']]) : '') + shKpis([['Arriving today', d.arr.length, d.arr.length ? 'gold' : '', 'q:arr'], ['Leaving today', d.dep.length, d.over.length ? 'red' : '', 'q:inh'], ['Rooms ready', ready, '', 'v-rooms'], ['Open tabs', vList('hosTabs').filter(function(x){ return x.status === 'open'; }).length, '', 'v-tabs']]));
    var ad = d.arr.map(function(b){ return ['#' + b.id, '', b.guestName, (b.roomName || '') + ' · ' + nightsTxt(vNights(b.checkIn, b.checkOut)), tr('Arriving'), 'gold']; }).concat(d.dep.map(function(b){ return ['#' + b.id, '', b.guestName, b.roomName || '', tr('Leaving'), b.checkOut < d.t ? 'red' : '']; }));
    if(ad.length) h += shCard('Arrivals and departures', '', shList(ad));
  }
  if(kind === 'wait'){
    h += shCard('My section today', '', shKpis([['Open tabs', d.tabs.length, '', 'v-tabs'], ['Ready to serve', d.ready.length, d.ready.length ? 'gold' : '', 'v-kds'], ['In the kitchen', d.open.length, d.late.length ? 'red' : '', 'v-kds'], ['Tables reserved', d.resv.length, '', 'v-resv']]));
    if(d.resv.length) h += shCard('Tables reserved today', '', shList(d.resv.map(function(x){ return ['v-resv', x.time || '', (x.table ? x.table + ', ' : '') + (x.name || x.guestName || ''), x.people + ' ' + tr('people')]; })));
  }
  if(kind === 'cook'){
    h += shCard('The kitchen today', d.day.pax + ' ' + tr(d.day.pax === 1 ? 'guest tonight' : 'guests tonight'), shKpis([['Orders waiting', d.open.length, d.late.length ? 'red' : d.open.length ? 'gold' : '', 'v-kds'], ['Breakfasts', d.day.breakfast, '', 'v-day'], ['Lunches', d.day.lunch, '', 'v-day'], ['Dinners', d.day.dinner, '', 'v-day']]));
    if(d.day.diet.length) h += shCard('Food needs and allergies', '', shList(d.day.diet.map(function(b){ return ['v-day', '', b.diet, b.roomName || '']; })));
    if(d.open.length) h += shCard('Orders waiting', '', shList(d.open.map(function(x){ return ['v-kds', fmtClock(x.createdAt), x.table, x.items.map(function(i){ return i.qty + ' x ' + i.name; }).join(', '), d.late.indexOf(x) > -1 ? tr('waiting long') : '', 'red']; })));
  }
  if((kind === 'house' || kind === 'stock') && d.rooms.length){
    var good = d.rooms.filter(function(r){ return lgReady(r); }).length, bad = d.rooms.filter(function(r){ return r.status === 'dirty'; }).length, serve = d.work.filter(function(x){ return x.r.status !== 'dirty' && x.p < 3; }).length;
    h += shCard('Rooms today', good + ' ' + tr('of') + ' ' + d.rooms.length + ' ' + tr('ready'), shMeter([[good, 'ok'], [bad, 'lo'], [d.rooms.length - good - bad, 'off']]) + shKpis([['To clean', d.clean.length, d.clean.length ? 'gold' : '', 'v-house'], ['Guests arriving', vList('hosBookings').filter(function(b){ return b.status === 'reserved' && !b.hold && b.checkIn === d.t; }).length, '', 'v-house'], ['Daily service', serve, '', 'v-house'], ['Lost and found', lfOpen().length, '', 'v-lost']]));
    if(kind === 'house' && d.work.length) h += shCard('My rooms', String(d.work.length), shList(d.work.map(function(x){ return ['v-house', '', x.r.name, x.r.status === 'dirty' ? tr('Needs cleaning') : x.p >= 3 ? tr('Guest leaves today') : tr('Daily service'), x.first ? tr('Do first') : '', 'gold']; })));
  }
  if(kind === 'guide'){
    h += shCard('My trips', '', shKpis([['Trips today', d.trips.length, '', 'v-activities'], ['People today', vSum(d.trips, function(a){ return a.people; }), '', 'v-activities'], ['Trips tomorrow', d.tom.length, '', 'v-activities'], ['People tomorrow', vSum(d.tom, function(a){ return a.people; }), '', 'v-activities']]));
    var tl = d.trips.concat(d.tom); if(tl.length) h += shCard('Today and tomorrow', '', shList(tl.map(function(a){ return ['v-activities', a.time || '', lgActName(a), a.guestName + ', ' + a.people + ' ' + tr('people'), a.date === d.t ? tr('Today') : tr('Tomorrow'), a.date === d.t ? 'gold' : '']; })));
  }
  if(kind === 'fix'){
    h += shCard('Repairs', '', shKpis([['Waiting', d.fix.length, d.fix.length ? 'gold' : '', 'v-maint'], ['Urgent', d.urg.length, d.urg.length ? 'red' : '', 'v-maint'], ['Rooms out of order', vRooms().filter(function(r){ return r.status === 'maintenance'; }).length, '', 'v-maint'], ['My tasks', d.tasks.length, '', 'v-tasks']]));
    if(d.fix.length) h += shCard('Waiting for repair', '', shList(d.fix.map(function(x){ return ['v-maint', '', x.place, x.problem, x.urgent ? tr('Urgent') : '', 'red']; })));
  }
  if(kind === 'spa'){
    h += shCard('My appointments today', '', shKpis([['Booked', d.appts.length, '', 'v-spa'], ['Still to come', d.todo.length, d.todo.length ? 'gold' : '', 'v-spa']]) + (d.todo.length ? shList(d.todo.map(function(a){ return ['v-spa', a.time || '', a.clientName, (a.serviceNames || []).join(', '), tr(VS_STATUS[a.status] || a.status)]; })) : ''));
  }
  if(kind === 'stores' || kind === 'stock'){
    var n = State.products.filter(function(p){ return !p.isService; }).length, outN = low.filter(function(p){ return p.stockQty <= 0; }).length, g = n - low.length;
    h += shCard('My shelves', n ? Math.round(g / n * 100) + '% ' + tr('well stocked') : '', (n ? shMeter([[g, 'ok'], [low.length - outN, 'lo'], [outN, 'no']]) : '') + shKpis([['Products', n, '', 'stock'], ['Running low', low.length - outN, low.length - outN ? 'gold' : '', 'stock'], ['Out of stock', outN, outN ? 'red' : '', 'stock'], ['Wastage logged', State.wastage.filter(function(w){ return w.userName === State.session.name || w.recordedBy === State.session.name; }).length, '', 'waste']]) + (low.length ? shList(low.map(function(p){ return ['stock', '', p.name, '', p.stockQty <= 0 ? tr('Out') : p.stockQty + ' ' + (p.unit || tr('left')), p.stockQty <= 0 ? 'red' : 'gold']; })) : ''));
  }
  if(d.tasks.length && kind !== 'fix' || d.tasks.length > 1) h += shCard('My tasks', String(d.tasks.length), shList(d.tasks.map(function(x){ return ['v-tasks', '', x.title, [x.roomName, x.assignee ? '' : tr('Not assigned')].filter(Boolean).join(', '), x.due < d.t ? tr('Late') : '', 'red']; })));
  return h;
}
function shDock(kind, role, me, sells){
  var till = State.till.current, a = '', job = vJobOf(String(me.jobTitle || '')), um = unreadMessages().length, seen = {}, page = function(k){ if(!seen[k] && SH_LABEL[k] && vJobMay(k)){ seen[k] = 1; a += shBtn(k); } };
  if(role === 'cashier' && sells){ a += (me.posAccess === false ? '' : shBtn('pos', 'Point of sale')) + shBtn('sell', 'New sale') + shBtn(till ? 'till-close' : 'till-open', till ? 'Close till' : 'Open till'); }
  if(kind === 'stores' || kind === 'stock') a += shBtn('stock', 'Open stock') + shBtn('waste', 'Record wastage') + shBtn('addprod', 'Add a product');
  if(bizType() === 'hospitality'){
    if(job) job.p.slice(3).forEach(function(k){ if(!(role === 'stockclerk' && (k === 'v-stall' || k === 'v-curio'))) page(k); });
    else if(kind === 'desk'){ a += shBtn('q:newstay', 'New booking'); ['v-bookings', 'v-rooms', 'v-guests', 'v-tabs', 'v-day'].forEach(page); }
    else ['v-house', 'v-day', 'v-stores'].forEach(page);
    ['v-tasks', 'v-maint', 'v-news'].forEach(page);
  }
  return a + shBtn('inbox', 'Messages', um) + shBtn('report', 'Work report') + shBtn('records', 'My records') + shBtn('profile', 'My profile');
}
function renderMe(){
  var me = State.users.find(function(x){ return x.id === (State.session||{}).userId; }) || {}, role = State.session.role, kind = shKind(me, role), low = shLow(), lodge = bizType() === 'hospitality', sells = role === 'cashier' && vJobSells(), d = lodge ? shData(kind, me) : { tasks:[] }, till = State.till.current, mid = '';
  try{ mid = lodge || kind === 'stores' ? shWorkHtml(kind, d, low) : vertMeHtml(); }catch(e){ console.error(e); }
  if(sells) mid += shSalesHtml(me, State.sales.filter(function(s){ return s.cashierName === State.session.name; }), till);
  var lowHtml = '<div class="sh-card" data-lowlist="1"><div class="sh-h"><span class="section-title">' + tr('Running low') + '</span><b class="num">' + low.length + '</b></div>' + shList(low.map(function(p){ return ['sell', '', p.name, '', p.stockQty <= 0 ? tr('Out') : p.stockQty + ' ' + (p.unit || tr('left')), p.stockQty <= 0 ? 'red' : 'gold']; })) + '</div>';
  return '<div class="sh">' + shHero(me, role) + shNextHtml(shSteps(me, role, kind, d, low, sells)) +
    (agentOn() ? '<button class="sh-blaze" type="button" data-me="blaze"><img src="./max-ai-s.webp" alt=""><span><b>' + tr('Ask Blaze') + '</b><em>' + tr('How to do things, your work today and your own hours.') + '</em></span><span class="sh-go" aria-hidden="true">›</span></button>' : '') +
    '<div class="sh-dock">' + shDock(kind, role, me, sells) + '</div><div class="sh-cols">' + mid + tmCardHtml() + (sells && low.length ? lowHtml : '') + '</div>' +
    (!isInstalledApp() && me.showHints !== false ? '<div class="me-msg" data-me="install"><div class="t">' + ICONS.info + '<span>' + tr('Install RoyalStay on this device') + '</span></div><div class="s">' + tr('Opens in its own window and works offline.') + '</div></div>' : '') + meEndHtml() + '</div>';
}
/* the feedback card, and the connection line only when there is a connection to tell about: staff cannot switch it on */
function meEndHtml(){ var off = true; try{ off = Sync.status().state === 'off'; }catch(e){} return pilotCardHtml() + (off ? '' : syncStripHtml()); }

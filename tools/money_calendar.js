/* ================================ MONEY CALENDAR (2026-12-22) ================================
 * The owner sent a budget calendar and asked for such a calendar in Pesa colours: a month of days, each with its sales, expenses,
 * supplier payments, what is expected and a running balance, with tick boxes by expense category. Read only, from the shop's own
 * records. The balance is money recorded in Pesa (cash, card and wallet sales less expenses and supplier payments), not a bank
 * balance. Days after today add only what is already known to be coming. Class names start with pchart so the classic look keeps them. */
var MCAL = { off:{} };
var MCAL_COL = ['#2F9E72', '#B7822A', '#1C7C8C', '#6B8F23', '#A4562F', '#3E6FA3', '#7A5C9E', '#8C7A3D', '#4F7F74', '#6E7F6A'];
function mcalColor(cat){ var i = dpCategories().indexOf(cat); return MCAL_COL[(i < 0 ? 0 : i) % MCAL_COL.length]; }
function mcalSum(list, f){ return list.reduce(function(a, x){ return a + (Number(f(x)) || 0); }, 0); }
function mcalOpening(from){
  var v = 0;
  (State.sales || []).forEach(function(s){ if(todayKey(new Date(s.createdAt)) < from) salePayParts(s).forEach(function(q){ if(q.method !== 'credit') v += q.amount; }); });
  (State.expenses || []).forEach(function(e){ if(todayKey(new Date(e.createdAt)) < from) v -= Number(e.amount) || 0; });
  (State.supplierPayments || []).forEach(function(p){ var k = String(p.date || '').slice(0, 10); if(k && k < from) v -= Number(p.amount) || 0; });
  return dpNum(v);
}
/* what is already known to be coming, from today to the end of the month */
function mcalExpected(from, to){
  var t = todayKey(), out = {}, add = function(k, text, amt){ if(k >= t && k >= from && k <= to) (out[k] || (out[k] = [])).push({ text:text, amt:dpNum(amt) }); };
  (State.invoices || []).forEach(function(i){ if(sdInvOpen(i) && i.dueDateStr) add(i.dueDateStr, tr('Invoice due') + ' ' + (i.billToName || i.number || ''), Number(i.total) || 0); });
  var month = from.slice(0, 7);
  var series = function(list, sup){
    autoRepeatSeries(list || [], sup ? autoSupDate : null).forEach(function(s){
      var h = s.head, hd = new Date(s.at); if(h.repeat !== 'monthly' || isNaN(hd.getTime()) || !(todayKey(hd).slice(0, 7) < month)) return;
      if(((State.settings && State.settings.autoRepeatSkip) || {})[s.id + '|' + month]) return;
      var day = Math.min(Number(h.repeatDay) || hd.getDate(), Number(dpMonthEnd(from).slice(8)));
      add(month + '-' + (day < 10 ? '0' : '') + day, sup ? tr('Supplier bill') + ' ' + autoSupName(h.supplierId) : tr(h.category || 'Other'), -(Number(h.amount) || 0));
    });
  };
  series(State.expenses); series(State.supplierInvoices, true);
  if(isOwner()){ var P = sdPayInfo(); if(P.run && P.run.status !== 'paid' && Number(P.run.totalNet) > 0) add(P.payDay, tr('Pay day'), -Number(P.run.totalNet)); }
  return out;
}
/* one month: a list of days with their entries and the balance at the end of each */
function mcalMonth(y, m){
  var from = todayKey(new Date(y, m, 1)), to = dpMonthEnd(from), t = todayKey(), exp = mcalExpected(from, to);
  var sales = btSalesBetween(from, to), costs = btExpensesBetween(from, to), run = mcalOpening(from), days = [], cats = {}, d = from;
  while(d <= to){
    var day = { key:d, items:[] }, k = d;
    var sold = 0; sales.forEach(function(s){ if(todayKey(new Date(s.createdAt)) === k) salePayParts(s).forEach(function(q){ if(q.method !== 'credit') sold += q.amount; }); });
    if(sold) day.items.push({ type:'in', text:tr('Sales'), amt:dpNum(sold), color:'#12A35C' });
    costs.forEach(function(e){ if(todayKey(new Date(e.createdAt)) !== k) return; var c = e.category || 'Other'; cats[c] = (cats[c] || 0) + (Number(e.amount) || 0); day.items.push({ type:'out', cat:c, text:tr(c), note:e.note || '', amt:-dpNum(e.amount), color:mcalColor(c) }); });
    (State.supplierPayments || []).forEach(function(p){ if(String(p.date || '').slice(0, 10) === k) day.items.push({ type:'out', text:tr('Paid') + ' ' + autoSupName(p.supplierId), amt:-dpNum(p.amount), color:'#8A4B2A' }); });
    run = dpNum(run + mcalSum(day.items, function(x){ return x.amt; }));
    (exp[d] || []).forEach(function(x){ day.items.push({ type:'due', text:x.text, amt:x.amt, color:'#F2C25A' }); run = dpNum(run + x.amt); });
    calItemsFor(d).forEach(function(x){ if(x.kind === 'holiday' || x.kind === 'event') day.items.push({ type:'note', text:x.title, amt:null, color:x.kind === 'holiday' ? '#C2414B' : '#2E6F5A' }); });
    day.bal = run; days.push(day); d = btAddDays(d, 1);
  }
  return { from:from, to:to, days:days, cats:cats };
}
function mcalStyle(){
  if(document.getElementById('pchartCalCss')) return;
  var S = 'html body #modalRoot .overlay .sheet.pchart-cal', c = document.createElement('style'); c.id = 'pchartCalCss';
  c.textContent = S + '{max-width:1180px !important;width:100% !important;background:linear-gradient(170deg,#063326 0%,#04241B 60%,#031A14 100%) !important;color:#EAFBF3 !important;}' +
    /* the faint Pesa logo (owner, 2026-12-27): on wide screens it sits in the free space under the side column. The :not ids outrank the page looks */
    S + ':not(#v1):not(#v2):not(#v3){background:linear-gradient(rgba(3,32,23,.8),rgba(3,32,23,.8)),var(--logo-img) center 62%/min(70%,380px) no-repeat,linear-gradient(170deg,#0A4A36 0%,#053024 46%,#031C15 100%) !important;}' +
    '@media (min-width:900px){' + S + ':not(#v1):not(#v2):not(#v3){background:linear-gradient(rgba(3,32,23,.8),rgba(3,32,23,.8)),var(--logo-img) right 20px center/220px no-repeat,linear-gradient(170deg,#0A4A36 0%,#053024 46%,#031C15 100%) !important;}}' +
    S + ' h2{color:#FFFFFF;margin:0;}' + S + ' h2 span{color:#F2C25A;}' +
    '.pchart-bar2{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0;}.pchart-bar2 button,.pchart-bar2 select{border:1px solid rgba(150,255,214,.35) !important;background:#0B4A35 !important;color:#EAFBF3 !important;border-radius:10px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}' +
    '.pchart-wrap{display:flex;flex-direction:column;gap:10px;}@media (min-width:900px){.pchart-wrap{flex-direction:row-reverse;align-items:flex-start;}.pchart-side{flex:0 0 230px;}.pchart-main{flex:1;min-width:0;}}' +
    '.pchart-side{border:1px solid rgba(130,235,190,.22);border-radius:12px;background:#05291F;padding:8px 10px;font-size:12.5px;}.pchart-side label{display:flex;gap:7px;align-items:center;padding:3px 0;margin:0;color:#EAFBF3;font-weight:600;}' +
    '.pchart-side label i{width:12px;height:12px;border-radius:3px;flex:0 0 12px;}.pchart-side label span{flex:1;}.pchart-side label b{color:#FFE3A3;}.pchart-side .hd{display:flex;justify-content:space-between;color:#F2C25A;font-weight:800;margin:4px 0;}' +
    '.pchart-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-left:1px solid rgba(150,255,214,.18);border-top:1px solid rgba(150,255,214,.18);}' +
    '.pchart-dn{padding:5px 2px;text-align:center;font-size:11.5px;font-weight:800;color:#F2C25A;background:#0B4A35;border-right:1px solid rgba(150,255,214,.18);border-bottom:1px solid rgba(150,255,214,.18);}' +
    'html body .pchart-day{display:block;min-width:0;min-height:84px;padding:3px;text-align:left;border:0;border-right:1px solid rgba(150,255,214,.18);border-bottom:1px solid rgba(150,255,214,.18);border-radius:0;background:#06291F;color:#EAFBF3;font:inherit;cursor:pointer;overflow:hidden;}' +
    'html body .pchart-day.out{background:#041B14;cursor:default;}html body .pchart-day.today{background:#3B3310;box-shadow:inset 0 0 0 2px #F2C25A;}html body .pchart-day.pick{box-shadow:inset 0 0 0 2px #7CF0C4;}' +
    '.pchart-top{display:flex;justify-content:space-between;gap:2px;flex-wrap:wrap;font-size:11px;}.pchart-top b{color:#FFFFFF;}.pchart-top em{font-style:normal;font-weight:700;color:#9FFFCB;}.pchart-top em.neg{color:#FF9AA8;}' +
    '.pchart-chip{display:block;height:5px;margin-top:3px;border-radius:3px;font-size:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#FFFFFF;}.pchart-chip.due{color:#2A1B00;}.pchart-more{display:block;font-size:9.5px;color:#B9DCCB;}' +
    '@media (min-width:700px){.pchart-chip{height:auto;font-size:10.5px;line-height:1.5;padding:0 4px;}.pchart-day{min-height:104px !important;}.pchart-top{font-size:12px;}}' +
    '.pchart-list .r{display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(150,255,214,.16);font-size:13px;}.pchart-list .r i{width:10px;height:10px;border-radius:3px;flex:0 0 10px;}.pchart-list .r span{flex:1;}' +
    '.pchart-foot{font-size:11.5px;color:#B9DCCB;margin:8px 0;}';
  document.head.appendChild(c);
}
function openMoneyCalendar(y, m, pick){
  if(!dpCanFin()){ toast(tr('That page is for owners and managers.')); return; }
  mcalStyle();
  var now = new Date(), t = todayKey(); if(y == null){ y = now.getFullYear(); m = now.getMonth(); pick = t; }
  var M = mcalMonth(y, m), lead = (new Date(y, m, 1).getDay() + 6) % 7, budgets = {};
  dpBudgetRows(M.from.slice(0, 7)).forEach(function(r){ if(r.budget) budgets[r.cat] = r.left; });
  var names = Object.keys(M.cats); Object.keys(budgets).forEach(function(c){ if(names.indexOf(c) < 0) names.push(c); });
  var shown = function(x){ return !(x.cat && MCAL.off[x.cat]); };
  var money = function(v){ return (v < 0 ? '-' : '') + fmtMoney(Math.abs(v)); };
  var short = function(v){ return (v < 0 ? '-' : '') + sdFxShort(Math.abs(v)); };
  var cells = '', i;
  for(i = 0; i < lead; i++) cells += '<div class="pchart-day out"></div>';
  M.days.forEach(function(d){
    var list = d.items.filter(shown);
    cells += '<button type="button" class="pchart-day' + (d.key === t ? ' today' : '') + (d.key === pick ? ' pick' : '') + '" data-mcd="' + d.key + '" aria-label="' + esc(fmtDayKey(d.key) + ', ' + money(d.bal)) + '"><span class="pchart-top"><b>' + Number(d.key.slice(8)) + '</b><em class="' + (d.bal < 0 ? 'neg' : '') + '">' + esc(short(d.bal)) + '</em></span>' +
      list.slice(0, 3).map(function(x){ return '<span class="pchart-chip' + (x.type === 'due' ? ' due' : '') + '" style="background:' + x.color + ';">' + esc(x.text + (x.amt != null ? ' ' + short(x.amt) : '')) + '</span>'; }).join('') +
      (list.length > 3 ? '<span class="pchart-more">+' + (list.length - 3) + ' ' + esc(tr('more')) + '</span>' : '') + '</button>';
  });
  var tail = (7 - (lead + M.days.length) % 7) % 7; for(i = 0; i < tail; i++) cells += '<div class="pchart-day out"></div>';
  var all = []; M.days.forEach(function(d){ all = all.concat(d.items); });
  var inn = mcalSum(all.filter(function(x){ return x.type === 'in'; }), function(x){ return x.amt; }), out = -mcalSum(all.filter(function(x){ return x.type === 'out'; }), function(x){ return x.amt; });
  var side = '<div class="pchart-side"><div class="hd"><span>' + esc(tr('Money in')) + '</span><span>' + esc(money(inn)) + '</span></div><div class="hd"><span>' + esc(tr('Money out')) + '</span><span>' + esc(money(out)) + '</span></div>' +
    (names.length ? '<label><input type="checkbox" id="mcAll"' + (names.some(function(c){ return MCAL.off[c]; }) ? '' : ' checked') + '><span>' + esc(tr('Select all')) + '</span></label>' +
      names.map(function(c){ return '<label><input type="checkbox" data-mcc="' + esc(c) + '"' + (MCAL.off[c] ? '' : ' checked') + '><i style="background:' + mcalColor(c) + '"></i><span>' + esc(tr(c)) + '</span><b>' + esc(budgets[c] != null ? money(budgets[c]) + ' ' + tr('left') : money(M.cats[c] || 0)) + '</b></label>'; }).join('')
      : '<div class="pchart-foot">' + esc(tr('No expenses this month yet.')) + '</div>') + '</div>';
  var day = M.days.filter(function(d){ return d.key === pick; })[0];
  var detail = !day ? '' : '<div class="section-title">' + esc(fmtDayKey(day.key)) + ' · ' + esc(tr('Balance') + ' ' + money(day.bal)) + '</div><div class="pchart-list">' +
    (day.items.length ? day.items.map(function(x){ return '<div class="r"><i style="background:' + x.color + '"></i><span>' + esc(x.text + (x.note ? ', ' + x.note : '') + (x.type === 'due' ? ' (' + tr('expected') + ')' : '')) + '</span><b>' + (x.amt != null ? esc(money(x.amt)) : '') + '</b></div>'; }).join('') : '<div class="pchart-foot">' + esc(tr('Nothing recorded for this day.')) + '</div>') + '</div>';
  var months = [0,1,2,3,4,5,6,7,8,9,10,11].map(function(k){ return '<option value="' + k + '"' + (k === m ? ' selected' : '') + '>' + esc(new Date(2000, k, 1).toLocaleDateString(uiLocale(), { month:'long' })) + '</option>'; }).join('');
  var html = '<div class="sheet-head"><h2>' + esc(tr('Money')) + ' <span>' + esc(tr('calendar')) + '</span></h2></div>' +
    '<div class="pchart-bar2"><button type="button" id="mcExp">+ ' + esc(tr('Add expense')) + '</button><button type="button" id="mcToday">' + esc(tr('Today')) + '</button><button type="button" id="mcPrev" aria-label="' + esc(tr('Previous month')) + '">‹</button><button type="button" id="mcNext" aria-label="' + esc(tr('Next month')) + '">›</button><select id="mcMonth" aria-label="' + esc(tr('Month')) + '">' + months + '</select><b>' + y + '</b><button type="button" id="mcRem">' + esc(tr('Reminders')) + '</button></div>' +
    '<div class="pchart-wrap">' + side + '<div class="pchart-main"><div class="pchart-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function(x){ return '<div class="pchart-dn">' + esc(tr(x)) + '</div>'; }).join('') + cells + '</div>' + detail + '</div></div>' +
    '<div class="pchart-foot">' + esc(tr('The balance is money recorded in Pesa, not your bank balance. Days ahead include only what is already expected.')) + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="mcClose" type="button">' + esc(tr('Close')) + '</button></div>';
  var ov = openSheet(html), sh = ov.querySelector('.sheet'); sh.classList.add('pchart-cal');
  var go = function(yy, mm, p){ var top = sh.scrollTop; closeModal(); openMoneyCalendar(yy, mm, p); var n = document.querySelector('#modalRoot .sheet.pchart-cal'); if(n) n.scrollTop = top; };
  var move = function(n){ var x = new Date(y, m + n, 1); go(x.getFullYear(), x.getMonth(), ''); };
  ov.querySelector('#mcPrev').addEventListener('click', function(){ move(-1); });
  ov.querySelector('#mcNext').addEventListener('click', function(){ move(1); });
  ov.querySelector('#mcToday').addEventListener('click', function(){ go(now.getFullYear(), now.getMonth(), t); });
  ov.querySelector('#mcMonth').addEventListener('change', function(){ go(y, Number(this.value), ''); });
  ov.querySelector('#mcExp').addEventListener('click', function(){ closeModal(); openExpenseSheet(); });
  ov.querySelector('#mcRem').addEventListener('click', function(){ closeModal(); openCalendarSheet(y, m, pick || null); });
  ov.querySelector('#mcClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-mcd]').forEach(function(b){ b.addEventListener('click', function(){ go(y, m, b.getAttribute('data-mcd')); }); });
  ov.querySelectorAll('[data-mcc]').forEach(function(b){ b.addEventListener('change', function(){ MCAL.off[b.getAttribute('data-mcc')] = !b.checked; go(y, m, pick); }); });
  var sa = ov.querySelector('#mcAll'); if(sa) sa.addEventListener('change', function(){ names.forEach(function(c){ MCAL.off[c] = !sa.checked; }); go(y, m, pick); });
}

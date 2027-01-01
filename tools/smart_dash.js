/* ---- Smart dashboards (2026-12-17) ----
 * The HR dashboard, the Finance dashboard and the Accounting page open with what needs the owner today, instead of only counts:
 * a Needs attention box (each line opens the page that fixes it), a payroll countdown, labour hours and wage cost against sales,
 * what is coming up in the next 14 days, and money trends. Everything is read from the shop's own records. Where a detail is
 * not recorded yet (usual start time, probation end, birthday, documents on file) the box says so instead of guessing.
 * The HR agent and the Finance agent for Blaze live here too (sdHrAgentAct, sdFinAgentAct), listed in tools/page_agents.js.
 * Nothing in this block saves anything by itself: the agents ask for Confirm before deciding leave, clocking someone out or
 * filing months, the same rule as every other page agent. */
var SD_LATE_MIN = 15;     // minutes after the usual start time before a clock in counts as late
var SD_SOON = 14;         // days ahead for Coming up

function sdStyle(){
  if(document.getElementById('sdCss')) return;
  var c = document.createElement('style'); c.id = 'sdCss';
  c.textContent = '.sd-box{border:1px solid var(--border);border-left:4px solid #E8A21E;border-radius:16px;background:var(--surface);padding:6px 14px;margin:4px 0 14px;}' +
    '.sd-box.ok{border-left-color:var(--success);}' +
    '.sd-it{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px dashed var(--border);}.sd-it:first-child{border-top:0;}' +
    '.sd-it b.d{flex:0 0 22px;height:22px;border-radius:50%;color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center;margin-top:1px;}' +
    '.sd-it .tx{flex:1;font-size:13.5px;line-height:1.35;}.sd-it .tx small{display:block;color:var(--text-muted);font-size:12px;margin-top:2px;}' +
    '.sd-it .btn{padding:5px 12px;flex:0 0 auto;font-size:12.5px;}' +
    '.sd-row{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px dashed var(--border);font-size:13.5px;}.sd-row:first-child{border-top:0;}.sd-row .w{color:var(--text-muted);white-space:nowrap;}' +
    '.sd-big{font-size:26px;font-weight:700;line-height:1.1;}.sd-sub{font-size:12.5px;color:var(--text-muted);margin-top:4px;}' +
    '.sd-tbl{width:100%;border-collapse:collapse;font-size:12.5px;}.sd-tbl th{color:var(--text-muted);font-weight:600;text-align:right;padding:4px 6px;}.sd-tbl td{text-align:right;padding:5px 6px;border-top:1px solid var(--border);}.sd-tbl th:first-child,.sd-tbl td:first-child{text-align:left;}' +
    '.sd-up{color:var(--success);}.sd-down{color:var(--danger);}';
  document.head.appendChild(c);
}
var SD_COL = { bad:'var(--danger)', warn:'#c47f00', info:'#6b7b8c', ok:'var(--success)' }, SD_MARK = { bad:'!', warn:'!', info:'i', ok:'✓' };
function sdItem(level, text, sub, go, label){ return { level:level, text:text, sub:sub || '', go:go || '', label:label || '' }; }
function sdOrder(list){ var w = { bad:0, warn:1, info:2, ok:3 }; return list.slice().sort(function(a, b){ return w[a.level] - w[b.level]; }); }
/* the Needs attention box; attr is the data attribute the page wires to its own handler */
function sdBoxHtml(title, items, attr, emptyText){
  sdStyle();
  if(!items.length) return '<div class="section-title">' + tr(title) + '</div><div class="sd-box ok"><div class="sd-it"><b class="d" style="background:var(--success);">✓</b><div class="tx">' + esc(tr(emptyText || 'Nothing needs you right now.')) + '</div></div></div>';
  return '<div class="section-title">' + tr(title) + ' (' + items.length + ')</div><div class="sd-box">' + items.map(function(x, i){
    return '<div class="sd-it"><b class="d" style="background:' + SD_COL[x.level] + ';">' + SD_MARK[x.level] + '</b><div class="tx">' + esc(i18nSay(x.text)) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' +
      (x.go ? '<button class="btn btn-ghost" type="button" ' + attr + '="' + i + '">' + esc(tr(x.label || 'Fix')) + '</button>' : '') + '</div>';
  }).join('') + '</div>';
}
function sdRowsHtml(title, rows, emptyText){
  sdStyle();
  return '<div class="section-title">' + tr(title) + '</div><div class="tillcard">' + (rows.length ? rows.map(function(r){ return '<div class="sd-row"><span>' + esc(r.text) + '</span><span class="w">' + esc(r.when) + '</span></div>'; }).join('') :
    '<div class="sd-row"><span style="color:var(--text-muted);">' + esc(tr(emptyText)) + '</span></div>') + '</div>';
}
function sdDays(n){ return n === 1 ? tr('1 day') : n + ' ' + tr('days'); }
function sdWhen(key, t){ var n = btDiffDays(t || todayKey(), key); return n === 0 ? tr('Today') : n === 1 ? tr('Tomorrow') : fmtDateNice(key + 'T00:00:00'); }
function sdPct(now, before){ if(!(before > 0)) return null; return Math.round((now - before) * 100 / before); }   // only against a positive figure, so a loss last month never gives a strange percentage
function sdVs(p, before, money){ return p != null ? (p > 0 ? '+' : '') + p + '%' : !before ? tr('nothing last month') : tr('last month') + ' ' + money(before); }
function sdNames(list, n){ n = n || 3; var s = list.slice(0, n).join(', '); return list.length > n ? s + ' ' + tr('and') + ' ' + (list.length - n) + ' ' + tr('more') : s; }

/* ================================ HR ================================ */
function sdHm(s){ var m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null; }
function sdMins(d){ return d.getHours() * 60 + d.getMinutes(); }
function sdWorkDay(key){ var wd = new Date(key + 'T12:00:00').getDay(), sat = !!(State.settings && State.settings.hrSaturday); return wd !== 0 && (wd !== 6 || sat) && !calHolidays(+key.slice(0, 4))[key]; }
/* staff HR looks after: everyone except the owner, who is not tracked for lateness or documents */
function sdTracked(){ var t = todayKey(); return dpStaff().filter(function(u){ var h = dpHr(u); return u.role !== 'owner' && (!h.startDate || h.startDate <= t); }); }
function sdOnLeaveIds(day){ var m = {}; dpOnLeave(day).forEach(function(l){ m[l.userId] = 1; }); return m; }
/* who clocked in late today and who has not clocked in yet, for staff with a usual start time on their profile */
function sdAttendance(now){
  now = now || new Date();
  var day = todayKey(now), work = sdWorkDay(day), off = sdOnLeaveIds(day), out = { late:[], missing:[], withTime:0, open:[], auto:[] };
  sdTracked().forEach(function(u){
    var st = sdHm(dpHr(u).startTime); if(st == null) return; out.withTime++;
    if(!work || off[u.id]) return;
    var logs = (State.clockLogs || []).filter(function(l){ return l.userId === u.id && todayKey(new Date(l.inAt)) === day; }).sort(function(a, b){ return new Date(a.inAt) - new Date(b.inAt); });
    if(logs.length){ var m = sdMins(new Date(logs[0].inAt)) - st; if(m > SD_LATE_MIN) out.late.push({ u:u, mins:m, at:logs[0].inAt }); }
    else if(sdMins(now) > st + SD_LATE_MIN) out.missing.push({ u:u, start:dpHr(u).startTime });
  });
  var weekAgo = btAddDays(day, -7);
  (State.clockLogs || []).forEach(function(l){
    if(!l.outAt && now - new Date(l.inAt) >= 12 * 3600000) out.open.push(l);
    if(l.auto && todayKey(new Date(l.inAt)) >= weekAgo) out.auto.push(l);
  });
  return out;
}
function sdPayDay(month){
  var d = Number(State.settings && State.settings.hrPayDay) || 0, end = dpMonthEnd(month + '-01');
  return d >= 1 && d <= 31 ? month + '-' + String(Math.min(d, +end.slice(8))).padStart(2, '0') : end;
}
/* the next pay day, the pay run for that month and what is still missing before it */
function sdPayInfo(){
  var t = todayKey(), m = t.slice(0, 7), pd = sdPayDay(m);
  if(pd < t){ m = dpAddMonths(t, 1).slice(0, 7); pd = sdPayDay(m); }
  var run = (State.payRuns || []).find(function(r){ return r.month === m; }) || null, staff = payStaff().filter(function(u){ return u.role !== 'owner'; }), owner = isOwner(), warn = [];
  var noRate = staff.filter(function(u){ return !(payProfile(u).rate > 0); });
  var noHours = staff.filter(function(u){ var p = payProfile(u); return p.rate > 0 && p.type !== 'monthly' && !(payClockUnits(u, m, p.type) > 0); });
  var open = (State.clockLogs || []).filter(function(l){ return !l.outAt; });
  var pendLeave = dpPendingLeave().filter(function(l){ return l.from <= dpMonthEnd(m + '-01') && l.to >= m + '-01'; });
  if(noHours.length) warn.push(sdItem('warn', tr('Paid by the hour or day, no hours this month') + ': ' + sdNames(noHours.map(function(u){ return u.name; })), 'Their pay comes from clock ins, so check their timesheets.', 'att', 'Timesheets'));
  if(open.length) warn.push(sdItem('info', tr('Still clocked in') + ': ' + sdNames(open.map(function(l){ return l.userName || ''; })), 'Open shifts are not counted until they clock out.', 'att', 'Open'));
  if(pendLeave.length) warn.push(sdItem('info', tr('Leave in this pay month not decided yet') + ': ' + sdNames(pendLeave.map(function(l){ return l.userName; })), '', 'leave', 'Decide'));
  if(owner && noRate.length) warn.push(sdItem('warn', tr('No pay set up') + ': ' + sdNames(noRate.map(function(u){ return u.name; })), '', 'pay', 'Set pay'));
  if(owner && !run && btDiffDays(t, pd) <= 5 && staff.some(function(u){ return payProfile(u).rate > 0; })) warn.push(sdItem('warn', tr('The pay run for') + ' ' + payMonthLabel(m) + ' ' + tr('is not prepared yet.'), '', 'pay', 'Prepare'));
  return { month:m, payDay:pd, days:btDiffDays(t, pd), run:run, set:!!(State.settings && State.settings.hrPayDay), warn:warn };
}
/* hours worked, wage cost (owner only) and sales for each of the last 7 days */
function sdLabour(days){
  days = days || 7;
  var t = todayKey(), from = btAddDays(t, -(days - 1)), rows = [], owner = isOwner(), d = from, rate = {};
  payStaff().forEach(function(u){ rate[u.id] = payProfile(u); });
  while(d <= t){ rows.push({ day:d, ms:0, wage:0, sales:0, people:{} }); d = btAddDays(d, 1); }
  var byDay = {}; rows.forEach(function(r){ byDay[r.day] = r; });
  (State.clockLogs || []).forEach(function(l){
    var k = todayKey(new Date(l.inAt)), r = byDay[k]; if(!r) return;
    var ms = clockMs(l), p = rate[l.userId]; r.ms += ms; r.people[l.userId] = 1;
    if(p && p.rate > 0){ if(p.type === 'hourly') r.wage += p.rate * ms / 3600000; else if(p.type === 'daily' && !r['d' + l.userId]){ r['d' + l.userId] = 1; r.wage += p.rate; } }
  });
  rows.forEach(function(r){
    r.sales = dpFinSummary(r.day, r.day).takings;
    payStaff().forEach(function(u){ var p = rate[u.id]; if(p.type === 'monthly' && p.rate > 0 && u.role !== 'owner') r.wage += p.rate * 12 / 365; });
    r.hours = Math.round(r.ms / 360000) / 10; r.wage = dpNum(r.wage); r.perHour = r.hours ? dpNum(r.sales / r.hours) : null; r.staff = Object.keys(r.people).length;
  });
  var hours = rows.reduce(function(a, r){ return a + r.hours; }, 0), sales = dpNum(rows.reduce(function(a, r){ return a + r.sales; }, 0)), wage = dpNum(rows.reduce(function(a, r){ return a + r.wage; }, 0));
  var paySet = payStaff().some(function(u){ return u.role !== 'owner' && rate[u.id].rate > 0; });
  var worked = rows.filter(function(r){ return r.hours > 0 && r.perHour != null; }), avg = hours ? sales / hours : 0;
  var slow = worked.length >= 3 ? worked.slice().sort(function(a, b){ return a.perHour - b.perHour; })[0] : null;
  if(slow && !(slow.perHour < avg * 0.6)) slow = null;
  if(State.session && State.session.role === 'hr') slow = null;   // HR works with hours, not with the shop's takings
  return { rows:rows, hours:Math.round(hours * 10) / 10, sales:sales, wage:wage, pct:sales && paySet ? Math.round(wage * 100 / sales) : null, owner:owner, hr:!!(State.session && State.session.role === 'hr'), paySet:paySet, slow:slow };
}
/* everything that needs HR now */
function sdHrAttention(now){
  now = now || new Date();
  var t = todayKey(now), items = [], staff = sdTracked(), year = now.getFullYear();
  var pend = dpPendingLeave();
  if(pend.length) items.push(sdItem('warn', tr('Leave waiting for a decision') + ': ' + sdNames(pend.map(function(l){ return l.userName; })), 'Oldest asked on ' + String(pend.map(function(l){ return l.requestedAt || l.from; }).sort()[0] || '').slice(0, 10), 'leave', 'Decide'));
  var a = sdAttendance(now);
  if(a.late.length) items.push(sdItem('warn', tr('Clocked in late today') + ': ' + sdNames(a.late.map(function(x){ return x.u.name + ' (' + x.mins + ' ' + tr('min') + ')'; })), 'Late means more than ' + SD_LATE_MIN + ' minutes after their usual start time.', 'att', 'Attendance'));
  if(a.missing.length) items.push(sdItem('bad', tr('Not clocked in yet today') + ': ' + sdNames(a.missing.map(function(x){ return x.u.name + ' (' + tr('starts') + ' ' + x.start + ')'; })), 'Not on approved leave today.', 'att', 'Attendance'));
  if(a.open.length) items.push(sdItem('warn', tr('Shifts open for more than 12 hours') + ': ' + sdNames(a.open.map(function(l){ return l.userName || ''; })), 'Someone may have forgotten to clock out.', 'att', 'Clock out'));
  if(a.auto.length) items.push(sdItem('info', tr('Shifts closed by Pesa after a forgotten clock out, last 7 days') + ': ' + sdNames(a.auto.map(function(l){ return l.userName || ''; }).filter(function(n, i, all){ return all.indexOf(n) === i; })), 'Check those hours before the pay run.', 'att', 'Check hours'));
  var soon = [], ended = [];
  staff.forEach(function(u){ var e = dpHr(u).contractEnd; if(!e) return; if(e < t) ended.push(u); else if(e <= btAddDays(t, 30)) soon.push(u); });
  if(ended.length) items.push(sdItem('bad', tr('Contract has ended, but still active') + ': ' + sdNames(ended.map(function(u){ return u.name + ' (' + dpHr(u).contractEnd + ')'; })), 'Renew the contract or update the profile.', 'emp:' + ended[0].id, 'Open'));
  if(soon.length) items.push(sdItem('warn', tr('Contract ends within 30 days') + ': ' + sdNames(soon.map(function(u){ return u.name + ' (' + dpHr(u).contractEnd + ')'; })), '', 'emp:' + soon[0].id, 'Open'));
  var prob = staff.filter(function(u){
    var pe = dpHr(u).probationEnd; if(!pe || pe > btAddDays(t, SD_SOON) || pe < btAddDays(t, -30)) return false;
    return !(State.hrNotes || []).some(function(n){ return n.userId === u.id && n.kind === 'review' && String(n.date || '') >= btAddDays(pe, -30); });
  });
  if(prob.length) items.push(sdItem('warn', tr('Probation review due') + ': ' + sdNames(prob.map(function(u){ return u.name + ' (' + dpHr(u).probationEnd + ')'; })), 'Record the review in Staff records when it is done.', 'rec:' + prob[0].id, 'Record review'));
  var noDocs = staff.filter(function(u){ var h = dpHr(u); return !h.contractOnFile || !h.idOnFile; });
  if(noDocs.length) items.push(sdItem('info', tr('Signed contract or copy of ID not marked as on file') + ': ' + sdNames(noDocs.map(function(u){ return u.name; })), 'Tick them on the employee profile once you have them.', 'emp:' + noDocs[0].id, 'Open'));
  var noDet = staff.filter(function(u){ var h = dpHr(u); return !h.startDate || !h.emergencyPhone; });
  if(noDet.length) items.push(sdItem('info', tr('Start date or emergency contact missing') + ': ' + sdNames(noDet.map(function(u){ return u.name; })), '', 'emp:' + noDet[0].id, 'Open'));
  var low = staff.filter(function(u){ var b = dpLeaveBalance(u, 'annual', year); return b.entitled > 0 && b.left <= 2; });
  if(low.length) items.push(sdItem('info', tr('2 or fewer annual leave days left this year') + ': ' + sdNames(low.map(function(u){ return u.name + ' (' + dpLeaveBalance(u, 'annual', year).left + ')'; })), '', 'leave', 'Balances'));
  if(staff.length && !a.withTime) items.push(sdItem('info', tr('Add a usual start time to each employee profile so Pesa can show who is late or missing.'), '', 'emp', 'Employees'));
  return sdOrder(items);
}
/* the next 14 days: public holidays, leave, birthdays, contracts, probation and pay day */
function sdHrComing(){
  var t = todayKey(), end = btAddDays(t, SD_SOON), rows = [], d = t, staff = sdTracked();
  while(d <= end){ var hol = calHolidays(+d.slice(0, 4))[d]; if(hol) rows.push({ k:d, text:hol + ' (' + tr('public holiday') + ')' }); d = btAddDays(d, 1); }
  (State.hrLeave || []).forEach(function(l){ if(l.status === 'approved' && l.from > t && l.from <= end) rows.push({ k:l.from, text:l.userName + ': ' + tr(DP_LEAVE_TYPES[l.type] || l.type) + ' ' + tr('starts') + (l.to !== l.from ? ', ' + tr('back after') + ' ' + l.to : '') }); });
  staff.forEach(function(u){
    var h = dpHr(u);
    if(h.birthday){ var md = String(h.birthday).slice(5, 10), k = t.slice(0, 4) + '-' + md; if(k < t) k = (+t.slice(0, 4) + 1) + '-' + md; if(k <= end) rows.push({ k:k, text:u.name + ': ' + tr('birthday') }); }
    if(h.contractEnd && h.contractEnd >= t && h.contractEnd <= end) rows.push({ k:h.contractEnd, text:u.name + ': ' + tr('contract ends') });
    if(h.probationEnd && h.probationEnd >= t && h.probationEnd <= end) rows.push({ k:h.probationEnd, text:u.name + ': ' + tr('probation ends') });
  });
  var pd = sdPayInfo().payDay; if(pd <= end) rows.push({ k:pd, text:tr('Pay day') });
  return rows.sort(function(a, b){ return a.k.localeCompare(b.k); }).map(function(r){ return { k:r.k, text:r.text, when:sdWhen(r.k, t) }; });
}
function sdPayHtml(P){
  var lbl = P.days === 0 ? tr('Pay day is today') : P.days === 1 ? tr('Pay day is tomorrow') : tr('Pay day in') + ' ' + P.days + ' ' + tr('days');
  var st = !isOwner() ? '' : P.run ? (P.run.status === 'paid' ? tr('The pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('is marked paid.') : tr('The pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('is prepared, not paid yet.')) : tr('No pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('yet.');
  return '<div class="section-title">' + tr('Payroll countdown') + '</div><div class="tillcard"><div class="sd-big num">' + esc(lbl) + '</div>' +
    '<div class="sd-sub">' + esc(fmtDateNice(P.payDay + 'T00:00:00')) + (P.set ? '' : ' · ' + tr('the last day of the month. Set your own pay day in HR settings.')) + (st ? '<br>' + esc(st) : '') + '</div>' +
    (P.warn.length ? '<div style="margin-top:8px;">' + P.warn.map(function(x, i){ return '<div class="sd-it"><b class="d" style="background:' + SD_COL[x.level] + ';">' + SD_MARK[x.level] + '</b><div class="tx">' + esc(x.text) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' + (x.go ? '<button class="btn btn-ghost" type="button" data-sdpay="' + i + '">' + esc(tr(x.label)) + '</button>' : '') + '</div>'; }).join('') + '</div>' :
      '<div class="sd-sub" style="color:var(--success);margin-top:8px;">' + tr('Hours and leave for this pay month have nothing missing.') + '</div>') + '</div>';
}
function sdLabourHtml(L){
  var hasAny = L.hours > 0 || (!L.hr && L.sales > 0);
  var head = L.owner ? (L.paySet ? '<div class="sd-big num">' + (L.pct != null ? L.pct + '%' : tr('No sales yet')) + '</div><div class="sd-sub">' + tr('of sales went to wages in the last 7 days') + ': ' + fmtMoney(L.wage) + ' ' + tr('wages against') + ' ' + fmtMoney(L.sales) + ' ' + tr('sales. Basic pay only, before commission, allowances and tips.') + '</div>'
      : '<div class="sd-sub">' + tr('Set pay rates in Payroll to see wage cost against sales.') + '</div>') : '';
  var tbl = hasAny ? '<div style="overflow-x:auto;margin-top:8px;"><table class="sd-tbl"><tr><th>' + tr('Day') + '</th><th>' + tr('Staff') + '</th><th>' + tr('Hours') + '</th>' + (L.owner && L.paySet ? '<th>' + tr('Wages') + '</th>' : '') + (L.hr ? '' : '<th>' + tr('Sales') + '</th><th>' + tr('Sales per hour') + '</th>') + '</tr>' +
      L.rows.map(function(r){ var mark = L.slow && L.slow.day === r.day; return '<tr' + (mark ? ' style="color:#c47f00;"' : '') + '><td>' + esc(new Date(r.day + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'short', day:'numeric' })) + '</td><td>' + r.staff + '</td><td>' + r.hours + '</td>' + (L.owner && L.paySet ? '<td>' + fmtMoney(r.wage) + '</td>' : '') + (L.hr ? '' : '<td>' + fmtMoney(r.sales) + '</td><td>' + (r.perHour != null ? fmtMoney(r.perHour) : '') + '</td>') + '</tr>'; }).join('') + '</table></div>' +
      (L.slow ? '<div class="sd-sub" style="color:#c47f00;">' + esc(tr('Lowest sales for each staff hour') + ': ' + new Date(L.slow.day + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'long' }) + ', ' + fmtMoney(L.slow.perHour) + ' ' + tr('an hour') + '. ' + tr('That shift may have had more people than it needed.')) + '</div>' : '')
    : '<div class="sd-sub">' + tr(L.hr ? 'No clock ins in the last 7 days yet.' : 'No clock ins or sales in the last 7 days yet.') + '</div>';
  return '<div class="section-title">' + tr(L.hr ? 'Staff hours' : L.owner ? 'Labour cost and sales' : 'Staff hours and sales') + '</div><div class="tillcard">' + head + tbl + '</div>';
}
/* the smart part of the HR dashboard, placed above Today */
function sdHrDashHtml(){
  var items = sdHrAttention(), P = sdPayInfo();
  return { html:sdBoxHtml('Needs attention', items, 'data-sdhr', 'Nothing needs you right now.') + sdPayHtml(P), after:sdLabourHtml(sdLabour(7)) + sdRowsHtml('Coming up, next 14 days', sdHrComing(), 'Nothing in the next 14 days.'), items:items, pay:P };
}
/* ===== The HR dashboard in the new look (2026.10.411): header picture, four picture tiles, Needs attention banner, payroll countdown with clock, labour chart, coming up list and coloured HR tools. The old page stays in openHrDept as the fallback. ===== */
function sdCap(s){ s = String(s == null ? '' : s); return s.replace(/(^|[\s(])([a-z])/g, function(m, a, b, off){ var w = s.slice(off + a.length).split(/[\s,)]/)[0]; return (off > 0 && /^(and|of|the|for|to|in|on|a)$/.test(w)) ? m : a + b.toUpperCase(); }); }
function sdHrIc(k){
  var P = { cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>', bars:'<path d="M5 20V12M12 20V5M19 20V9"/>', bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', tools:'<rect x="3" y="8" width="18" height="12" rx="3"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>', go:'<path d="M5 12h14M13 6l6 6-6 6"/>', notes:'<path d="M7 3h8l4 4v14H7z"/><path d="M10 12h6M10 16h6"/>' };
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>';
}
function sdHrStyle(){
  sdAcStyle();
  if(document.getElementById('sdHrCss')) return;
  var c = document.createElement('style'); c.id = 'sdHrCss';
  var kp = [['emp', '#0e8a45', '#04431f'], ['lv', '#1c93dc', '#073a63'], ['sh', '#f1bd2c', '#7a4c04'], ['pa', '#a24bea', '#2c0b5c']];
  var tl = [['g', '#013a18', '#04672c'], ['b', '#012c4a', '#0568ab'], ['y', '#3f2b00', '#b57c10'], ['p', '#1d0b42', '#6a30d1'], ['t', '#00352c', '#0b8c76'], ['k', '#3a0a1e', '#b02b64']];
  var css = '.hr-kpi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 12px;}@media (min-width:760px){.hr-kpi{grid-template-columns:repeat(4,minmax(0,1fr));}}' +
    '.hr-k{position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:center;min-height:112px;border-radius:18px;border:1px solid rgba(255,255,255,.42);color:#FFFFFF;text-align:left;padding:12px 12px 12px 94px;font:inherit;cursor:pointer;box-shadow:0 0 18px -4px rgba(40,230,150,.35);}' +
    '.hr-k::before{content:"";position:absolute;left:0;top:0;bottom:0;width:92px;background-repeat:no-repeat;background-position:left center;background-size:auto 100%;-webkit-mask-image:linear-gradient(to right,#000 70%,transparent 100%);mask-image:linear-gradient(to right,#000 70%,transparent 100%);}' +
    '.hr-k::after{content:"";position:absolute;right:0;top:0;bottom:0;width:44%;max-width:120px;background-repeat:no-repeat;background-position:right center;background-size:auto 100%;opacity:.95;-webkit-mask-image:linear-gradient(to left,#000 65%,transparent 100%);mask-image:linear-gradient(to left,#000 65%,transparent 100%);}' +
    '@media (max-width:520px){.hr-k::after{display:none;}}' +
    '.hr-k>*{position:relative;z-index:1;}.hr-k .n{font-size:34px;font-weight:800;line-height:1;text-shadow:0 2px 8px rgba(0,0,0,.5);}.hr-k .l{font-size:14px;font-weight:600;margin-top:4px;text-shadow:0 1px 6px rgba(0,0,0,.6);}' +
    '.hr-k .go{position:absolute;right:10px;bottom:10px;z-index:2;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.35);border:1.5px solid rgba(255,255,255,.85);}.hr-k .go svg{width:16px;height:16px;}' +
    '.hr-g2{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:0 0 12px;}@media (min-width:900px){.hr-g2{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);}}' +
    '.hr-card{position:relative;overflow:hidden;border-radius:20px;border:1px solid rgba(120,255,200,.3);background:linear-gradient(150deg,rgba(8,72,50,.88),rgba(3,32,22,.94));padding:14px;box-shadow:0 0 22px -8px rgba(40,230,150,.4);color:#EAFBF3;min-width:0;}' +
    '.hr-card>*{position:relative;z-index:1;}.hr-ch{display:flex;align-items:center;gap:10px;margin:0 0 10px;font-size:19px;font-weight:800;color:#FFFFFF;flex-wrap:wrap;}.hr-ch .ic{color:#F2C25A;display:inline-flex;}.hr-ch b{flex:1;min-width:0;}' +
    '.hr-pay .clk{position:absolute;right:0;bottom:0;top:auto;width:46%;max-width:210px;height:auto;z-index:0;opacity:.95;-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 40%),linear-gradient(to bottom,transparent 0%,#000 25%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent 0%,#000 40%),linear-gradient(to bottom,transparent 0%,#000 25%);mask-composite:intersect;pointer-events:none;}' +
    '.hr-pay .row{display:flex;align-items:center;gap:16px;margin:4px 0 12px;flex-wrap:wrap;}.hr-pay .big{text-align:center;padding-right:16px;border-right:1px solid rgba(150,255,214,.3);}.hr-pay .big i{display:block;font-style:normal;font-size:56px;line-height:1;font-weight:800;color:#FFFFFF;}.hr-pay .big small{font-size:16px;color:#EAFBF3;}' +
    '.hr-pay .nx small{display:block;font-size:14px;color:#CDEFE0;}.hr-pay .nx b{display:flex;gap:6px;align-items:center;font-size:19px;color:#FFFFFF;}' +
    '.hr-pay .pp{border:1px solid rgba(150,255,214,.45);background:rgba(0,0,0,.35);color:#FFFFFF;border-radius:999px;padding:10px 18px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;}' +
    '.hr-pay .tx{font-size:12.5px;color:#CDEFE0;line-height:1.45;margin-top:10px;max-width:60%;}@media (max-width:640px){.hr-pay .tx{max-width:100%;}}' +
    '.hr-lc .tabs{display:flex;gap:6px;}.hr-lc .tabs button{border:1px solid rgba(150,255,214,.35);background:rgba(0,0,0,.3);color:#EAFBF3;border-radius:999px;padding:5px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}.hr-lc .tabs button.on{background:rgba(0,160,90,.75);border-color:#3BF0A0;color:#FFFFFF;box-shadow:0 0 12px rgba(60,240,160,.45);}' +
    '.hr-lc .lg{display:flex;gap:16px;font-size:13.5px;margin:0 0 6px;}.hr-lc .lg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;}.hr-lc svg.cv{width:100%;height:auto;display:block;}.hr-lc .none{font-size:12.5px;color:#CDEFE0;margin-top:4px;}' +
    '.hr-lc details{margin-top:10px;}.hr-lc summary{cursor:pointer;font-size:13px;font-weight:700;color:#F2C25A;}' +
    '.hr-cu .rw{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid rgba(150,255,214,.18);font-size:15px;}.hr-cu .rw:first-of-type{border-top:0;}.hr-cu .rw img{width:34px;height:34px;object-fit:contain;flex:0 0 34px;}.hr-cu .rw span{flex:1;min-width:0;}.hr-cu .rw em{font-style:normal;color:#EAFBF3;white-space:nowrap;}' +
    '.hr-cu .vc{border:1px solid rgba(150,255,214,.4);background:rgba(0,0,0,.3);color:#FFFFFF;border-radius:999px;padding:6px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}' +
    '.hr-tg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}@media (min-width:640px){.hr-tg{grid-template-columns:repeat(4,minmax(0,1fr));}}' +
    '.hr-tool{position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;min-height:104px;padding:52px 10px 9px;border-radius:14px;border:1px solid rgba(255,255,255,.4);color:#FFFFFF;text-align:center;font:inherit;cursor:pointer;}' +
    '.hr-tool::before{content:"";position:absolute;left:0;right:0;top:0;aspect-ratio:162/42;background-size:100% 100%;background-repeat:no-repeat;-webkit-mask-image:linear-gradient(180deg,#000 55%,transparent 100%);mask-image:linear-gradient(180deg,#000 55%,transparent 100%);pointer-events:none;}' +
    '.hr-tool>*{position:relative;z-index:1;}.hr-tool b{font-size:13.5px;line-height:1.2;}.hr-tool span{font-size:11px;line-height:1.3;color:rgba(255,255,255,.88);margin-top:2px;}.hr-tool .ic{position:absolute;left:50%;top:10px;transform:translateX(-50%);color:#FFFFFF;}' +
    '.hr-hd .ac-back{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(124,240,196,.4);background:rgba(0,0,0,.35);color:#EAFBF3;border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}.hr-hd h2{margin-top:10px;}' +
    '.hr-tool:hover,.hr-tool:focus-visible{border-color:#F2C25A;}.hr-card.hr-today .tillrow{border-color:rgba(150,255,214,.2);}';
  kp.forEach(function(k){ css += '.hr-k-' + k[0] + '{background:linear-gradient(135deg,' + k[1] + ' 0%,' + k[2] + ' 100%);}.hr-k-' + k[0] + '::before{background-image:url(assets/hr-kpi-' + k[0] + '-l.webp);}.hr-k-' + k[0] + '::after{background-image:url(assets/hr-kpi-' + k[0] + '-r.webp);}'; });
  tl.forEach(function(k){ css += '.hr-t-' + k[0] + '{background:linear-gradient(180deg,' + k[1] + ' 0%,' + k[2] + ' 100%);}'; });
  [['onb', 'add', 'g'], ['emp', 'dir', 'b'], ['leave', 'lv', 'y'], ['att', 'att', 'p'], ['pay', 'pay', 'g'], ['perf', 'perf', 'b'], ['rep', 'rep', 'y'], ['set', 'set', 'p']].forEach(function(m){ css += '.hr-tool[data-hd="' + m[0] + '"]{background:linear-gradient(180deg,' + (tl.filter(function(x){ return x[0] === m[2]; })[0][1]) + ' 0%,' + (tl.filter(function(x){ return x[0] === m[2]; })[0][2]) + ' 100%);}.hr-tool[data-hd="' + m[0] + '"]::before{background-image:url(assets/hr-tool-' + m[1] + '.webp);}'; });
  css += '.hr-tool[data-hd="rec"]{background:linear-gradient(180deg,#00352c 0%,#0b8c76 100%);}.hr-tool[data-hd="cal"]{background:linear-gradient(180deg,#3a0a1e 0%,#b02b64 100%);}';
  c.textContent = css; document.head.appendChild(c);
}
function sdHrNice(mx){ if(!(mx > 0)) return 1; var p = Math.pow(10, Math.floor(Math.log(mx) / Math.LN10)), f = mx / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
/* two lines (sales and labour cost) with a soft fill, for 7, 30, 90 days or the last 12 months */
function sdHrChartHtml(n){
  var L = sdLabour(n), rows = L.hr ? L.rows.map(function(r){ return { day:r.day, sales:r.hours, wage:0 }; }) : L.rows, showW = !!(L.owner && L.paySet), pts = rows;
  if(n > 100){
    var by = {}, ord = [];
    rows.forEach(function(r){ var k = r.day.slice(0, 7); if(!by[k]){ by[k] = { day:k + '-15', sales:0, wage:0 }; ord.push(k); } by[k].sales += r.sales; by[k].wage += r.wage; });
    pts = ord.map(function(k){ return by[k]; });
  }
  var W = 600, H = 230, pl = 46, pr = 14, pt = 30, pb = 30, iw = W - pl - pr, ih = H - pt - pb, k = Math.max(1, pts.length - 1);
  var mx = sdHrNice(Math.max.apply(null, pts.map(function(r){ return Math.max(r.sales, showW ? r.wage : 0); }).concat([0])));
  var X = function(i){ return pl + (pts.length > 1 ? iw * i / k : iw / 2); }, Y = function(v){ return pt + ih - ih * v / mx; };
  var s = '<svg class="cv" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(tr(L.hr ? 'Staff hours' : 'Labour cost and sales')) + '">';
  for(var g = 0; g <= 3; g++){
    var v = mx * g / 3, y = Y(v);
    s += '<line x1="' + pl + '" y1="' + y + '" x2="' + (W - pr) + '" y2="' + y + '" stroke="rgba(150,255,214,.22)" stroke-width="1"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="#EAFBF3">' + (L.hr ? (Math.round(v * 10) / 10) + 'h' : 'N$' + (v >= 1000 ? (Math.round(v / 100) / 10) + 'k' : Math.round(v))) + '</text>';
  }
  var line = function(key, col, area){
    var d = pts.map(function(r, i){ return (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(r[key]).toFixed(1); }).join(' ');
    var o = (area ? '<path d="' + d + ' L' + X(pts.length - 1).toFixed(1) + ',' + Y(0) + ' L' + X(0).toFixed(1) + ',' + Y(0) + ' Z" fill="' + col + '" opacity=".16"/>' : '') + '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2.4" stroke-linejoin="round"/>';
    if(pts.length <= 40) pts.forEach(function(r, i){ o += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(r[key]).toFixed(1) + '" r="3.6" fill="' + col + '" stroke="#FFFFFF" stroke-width="1"/>'; });
    return o;
  };
  s += '<defs><clipPath id="hrClip"><rect data-lcr="h:hr:' + n + '" data-w="' + W + '" x="0" y="0" width="' + W + '" height="' + H + '"/></clipPath></defs><g clip-path="url(#hrClip)">';
  s += line('sales', '#3BF0A0', true); if(showW) s += line('wage', '#F2A93B', false);
  s += '</g>';
  var step = pts.length > 14 ? Math.ceil(pts.length / 7) : 1;
  pts.forEach(function(r, i){ if(i % step && i !== pts.length - 1) return; var d = new Date(r.day + 'T12:00:00'), lb = n > 100 ? d.toLocaleDateString(uiLocale(), { month:'short' }) : n > 10 ? d.toLocaleDateString(uiLocale(), { day:'numeric', month:'short' }) : d.toLocaleDateString(uiLocale(), { weekday:'short', day:'numeric' });
    s += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="#EAFBF3">' + esc(lb) + '</text>'; });
  var bi = 0; pts.forEach(function(r, i){ if(r.sales > pts[bi].sales) bi = i; });
  if(pts[bi] && pts[bi].sales > 0){ var bx = Math.min(W - 70, Math.max(pl + 50, X(bi))), by2 = Math.max(14, Y(pts[bi].sales) - 22), tx = L.hr ? (Math.round(pts[bi].sales * 10) / 10) + 'h' : fmtMoney(pts[bi].sales);
    s += '<rect x="' + (bx - 52) + '" y="' + (by2 - 14) + '" width="104" height="22" rx="11" fill="rgba(40,26,0,.85)" stroke="#F2C25A"/><text x="' + bx + '" y="' + (by2 + 1) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="#FFD36A">' + esc(tx) + '</text>'; }
  s += '</svg>';
  var any = L.hours > 0 || (!L.hr && L.sales > 0);
  return s + (any ? '' : '<div class="none">' + esc(tr(L.hr ? 'No clock ins in the last 7 days yet.' : 'No clock ins or sales in the last 7 days yet.')) + '</div>') + (L.owner && !L.paySet ? '<div class="none">' + esc(tr('Set pay rates in Payroll to see wage cost against sales.')) + '</div>' : '');
}
function sdHrNewHtml(ctx){
  sdHrStyle();
  var S = ctx.SM, items = S.items, P = S.pay, ow = isOwner(), arrow = '<span class="go" aria-hidden="true">' + sdHrIc('go') + '</span>';
  var h = '<div class="ac-hd hr-hd"><img class="art" src="assets/hr-header-art.webp" alt="" draggable="false"><button type="button" class="ac-back" id="hdBack" style="margin:0 0 6px;">‹ ' + esc(tr('Back')) + '</button><h2>HR <span>' + esc(tr('Dashboard')) + '</span></h2><div class="ac-tag">' + esc(tr('Manage people. Build success.')) + '</div></div>';
  h += '<div class="hr-kpi">' +
    '<button type="button" class="hr-k hr-k-emp" data-hrk="emp"><span class="n">' + ctx.staff + '</span><span class="l">' + esc(tr('Total employees')) + '</span>' + arrow + '</button>' +
    '<button type="button" class="hr-k hr-k-lv" data-hrk="leave"><span class="n">' + ctx.onLeave + '</span><span class="l">' + esc(tr('On leave today')) + '</span>' + arrow + '</button>' +
    '<button type="button" class="hr-k hr-k-sh" data-hrk="att"><span class="n">' + ctx.on + '</span><span class="l">' + esc(tr('On shift now')) + '</span>' + arrow + '</button>' +
    '<button type="button" class="hr-k hr-k-pa" data-hrk="leave"><span class="n">' + ctx.pend + '</span><span class="l">' + esc(tr('Leave to decide')) + '</span>' + arrow + '</button></div>';
  var lv = { bad:'bad', warn:'warn', info:'info' };
  if(!items.length) h += '<div class="fx-att ok ac-att"><div class="ic">' + sdFxIcon('ok', 24) + '</div><div class="bd"><div class="k">' + esc(tr('Needs attention')) + '</div><div class="t1" style="color:#9FFFCB;">' + esc(tr('Nothing needs you right now.')) + '</div></div></div>';
  else h += '<div class="fx-att ac-att"><div class="ic">' + sdFxIcon('alert', 24) + '</div><div class="bd"><div class="hd"><div class="tx1"><div class="k">' + esc(tr('Needs attention')) + ' (' + items.length + ')</div><div class="t1">' + esc(tr(items[0].text)) + '</div></div>' +
    '<button type="button" class="vd" id="hrVd" aria-expanded="true" aria-controls="hrAll">' + esc(tr('Hide details')) + '</button></div>' +
    '<div class="all" id="hrAll">' + items.map(function(x, i){ return '<div class="it"><span class="dot" style="background:' + SD_COL[lv[x.level] || 'info'] + ';"></span><div class="tx">' + esc(i18nSay(x.text)) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' + (x.go ? '<button data-sdhr="' + i + '" type="button">' + esc(tr(x.label || 'Fix')) + ' →</button>' : '') + '</div>'; }).join('') + '</div></div></div>';
  /* payroll countdown (left) and labour chart (right) */
  var lbl = P.days === 0 ? tr('Pay day is today') : P.days === 1 ? tr('Pay day is tomorrow') : tr('Pay day in') + ' ' + P.days + ' ' + tr('days');
  var st = !ow ? '' : P.run ? (P.run.status === 'paid' ? tr('The pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('is marked paid.') : tr('The pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('is prepared, not paid yet.')) : tr('No pay run for') + ' ' + payMonthLabel(P.month) + ' ' + tr('yet.');
  h += '<div class="hr-g2"><div class="hr-card hr-pay"><img class="clk" src="assets/hr-clock.webp" alt="" draggable="false"><div class="hr-ch"><span class="ic">' + sdHrIc('cal') + '</span><b>' + esc(sdCap(tr('Payroll countdown'))) + '</b></div>' +
    '<div class="row"><div class="big"><i>' + P.days + '</i><small>' + esc(tr('Days left')) + '</small></div><div class="nx"><small>' + esc(tr('Next payroll date')) + '</small><b>' + sdHrIc('cal') + esc(fmtDateNice(P.payDay + 'T00:00:00')) + '</b></div></div>' +
    (ow ? '<button type="button" class="pp" data-hrgo="pay">' + esc(tr('Prepare payroll')) + ' →</button>' : '') +
    '<div class="tx"><b>' + esc(lbl) + '</b>' + (P.set ? '' : '<br>' + esc(tr('The last day of the month. Set your own pay day in HR settings.'))) + (st ? '<br>' + esc(st) : '') + '</div>' +
    (P.warn.length ? '<div style="margin-top:8px;">' + P.warn.map(function(x, i){ return '<div class="sd-it"><b class="d" style="background:' + SD_COL[x.level] + ';">' + SD_MARK[x.level] + '</b><div class="tx" style="max-width:none;">' + esc(x.text) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' + (x.go ? '<button class="btn btn-ghost" type="button" data-sdpay="' + i + '">' + esc(tr(x.label)) + '</button>' : '') + '</div>'; }).join('') + '</div>' :
      '<div class="tx" style="color:#9FFFCB;">' + esc(tr('Hours and leave for this pay month have nothing missing.')) + '</div>') + '</div>';
  var Lb = sdLabour(7);
  h += '<div class="hr-card hr-lc"><div class="hr-ch"><span class="ic">' + sdHrIc('bars') + '</span><b>' + esc(sdCap(tr(Lb.hr ? 'Staff hours' : Lb.owner ? 'Labour cost and sales' : 'Staff hours and sales'))) + '</b><div class="tabs" id="hrTabs">' +
    [['7', '7D'], ['30', '30D'], ['90', '90D'], ['365', '1Y']].map(function(t, i){ return '<button type="button" data-hrn="' + t[0] + '"' + (i === 0 ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div></div>' +
    '<div class="lg"><span><i style="background:#3BF0A0;"></i>' + esc(tr(Lb.hr ? 'Hours' : 'Sales')) + '</span>' + (Lb.owner && Lb.paySet ? '<span><i style="background:#F2A93B;"></i>' + esc(tr('Labour cost')) + '</span>' : '') + '</div>' +
    '<div id="hrChart">' + sdHrChartHtml(7) + '</div><details><summary>' + esc(tr('Show the daily table')) + '</summary>' + sdLabourHtml(Lb) + '</details></div></div>';
  /* coming up (left) and HR tools (right) */
  var icoFor = function(t){ return /pay day/i.test(t) ? 'card' : /new year|christmas|birthday/i.test(t) ? (/birthday|christmas/i.test(t) ? 'gift' : 'spark') : /family|leave|contract|probation|starts/i.test(t) ? 'people' : 'gift'; };
  var rows = sdHrComing();
  h += '<div class="hr-g2"><div class="hr-card hr-cu"><div class="hr-ch"><span class="ic">' + sdHrIc('bell') + '</span><b>' + esc(sdCap(tr('Coming up, next 14 days'))) + '</b><button type="button" class="vc" data-hrgo="cal">' + esc(tr('View calendar')) + ' →</button></div>' +
    (rows.length ? rows.map(function(r){ return '<div class="rw"><img src="assets/hr-ico-' + icoFor(r.text) + '.webp" alt="" draggable="false"><span>' + esc(r.text) + '</span><em>' + esc(r.when) + '</em></div>'; }).join('') : '<div class="rw"><span style="color:#CDEFE0;">' + esc(tr('Nothing in the next 14 days.')) + '</span></div>') + '</div>';
  var order = ['onb', 'emp', 'leave', 'att', 'pay', 'perf', 'rep', 'set', 'rec', 'cal'], tools = ctx.tools.filter(function(x){ return (x[0] !== 'pay' || ow) && (x[0] !== 'perf' || isManagerOrOwner()); }).sort(function(a, b){ return order.indexOf(a[0]) - order.indexOf(b[0]); });
  h += '<div class="hr-card"><div class="hr-ch"><span class="ic">' + sdHrIc('tools') + '</span><b>' + esc(sdCap(tr('HR tools'))) + '</b></div><div class="hr-tg">' + tools.map(function(x){
    return '<button type="button" class="hr-tool" data-hd="' + x[0] + '">' + (x[0] === 'rec' ? '<span class="ic">' + sdHrIc('notes') + '</span>' : x[0] === 'cal' ? '<span class="ic">' + sdHrIc('cal') + '</span>' : '') + '<b>' + esc(tr(x[1])) + '</b><span>' + esc(tr(x[2])) + '</span></button>'; }).join('') + '</div></div></div>';
  /* today, kept from the old page */
  h += '<div class="hr-card hr-today" style="margin:0 0 12px;"><div class="hr-ch"><b>' + esc(tr('Today')) + '</b></div><div class="tillrow"><span class="l">' + esc(tr('On shift now')) + '</span><span class="v">' + esc(ctx.names(ctx.shift)) + '</span></div>' +
    '<div class="tillrow"><span class="l">' + esc(tr('On leave today')) + '</span><span class="v">' + esc(ctx.names(ctx.onLeaveList)) + '</span></div>' +
    '<div class="tillrow"><span class="l">' + esc(tr('Leave waiting for a decision')) + '</span><span class="v">' + esc(ctx.names(ctx.pendList)) + '</span></div></div>';
  return h;
}
function sdHrNewWire(ov, S){
  try{ lcRun(ov); }catch(e){}
  var vd = ov.querySelector('#hrVd'), all = ov.querySelector('#hrAll');
  if(vd && all) vd.addEventListener('click', function(){ var open = all.hasAttribute('hidden'); if(open) all.removeAttribute('hidden'); else all.setAttribute('hidden', ''); vd.setAttribute('aria-expanded', open ? 'true' : 'false'); vd.textContent = tr(open ? 'Hide details' : 'View details'); });
  ov.querySelectorAll('[data-hrk]').forEach(function(b){ b.addEventListener('click', function(){ sdHrGo(b.getAttribute('data-hrk')); }); });
  ov.querySelectorAll('[data-hrgo]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-hrgo'); if(k === 'cal'){ closeModal(); openCalendarSheet(); } else sdHrGo(k); }); });
  var tabs = ov.querySelectorAll('#hrTabs button'), box = ov.querySelector('#hrChart');
  tabs.forEach(function(b){ b.addEventListener('click', function(){ tabs.forEach(function(x){ x.classList.remove('on'); }); b.classList.add('on'); if(box){ box.innerHTML = sdHrChartHtml(+b.getAttribute('data-hrn')); try{ lcRun(box); }catch(e){} } }); });
}
function sdHrGo(key){
  closeModal();
  var p = String(key || '').split(':');
  if(p[0] === 'leave') openLeaveSheet(); else if(p[0] === 'att') openAttendanceSheet(); else if(p[0] === 'pay') openPayrollSheet();
  else if(p[0] === 'emp'){ if(p[1]) openEmployeeProfile(p[1]); else openEmployeesSheet(); }
  else if(p[0] === 'rec') openRecordsSheet(p[1] || null);
  else openHrDept();
}
function sdHrWire(ov, S){
  ov.querySelectorAll('[data-sdhr]').forEach(function(b){ b.addEventListener('click', function(){ var x = S.items[+b.getAttribute('data-sdhr')]; if(x) sdHrGo(x.go); }); });
  ov.querySelectorAll('[data-sdpay]').forEach(function(b){ b.addEventListener('click', function(){ var x = S.pay.warn[+b.getAttribute('data-sdpay')]; if(x) sdHrGo(x.go); }); });
}

/* ================================ FINANCE ================================ */
function sdInvOpen(i){ return i.type === 'invoice' && !i.paid && i.status !== 'paid' && i.status !== 'void' && i.status !== 'cancelled'; }
function sdMonthsNotFiled(){
  var cur = todayKey().slice(0, 7), seen = {}, have = {};
  (State.accountingPeriods || []).forEach(function(r){ have[r.periodKey] = 1; });
  (State.sales || []).forEach(function(s){ seen[todayKey(new Date(s.createdAt)).slice(0, 7)] = 1; });
  (State.expenses || []).forEach(function(e){ seen[todayKey(new Date(e.createdAt)).slice(0, 7)] = 1; });
  return Object.keys(seen).filter(function(k){ return k < cur && !have[k]; }).sort();
}
function sdVat(){
  try{
    if(!isVatVendor()) return null;
    var cat = acctVatCategory(); if(!cat) return { nocat:true };
    var p = acctVatLatest(cat, new Date()); return { start:p.start, end:p.end, due:p.due, days:p.days, done:acctVatDone(p.end) };
  }catch(e){ return null; }
}
function sdFinAttention(now){
  now = now || new Date();
  var t = todayKey(now), items = [];
  var over = (State.invoices || []).filter(function(i){ return sdInvOpen(i) && i.dueDateStr && i.dueDateStr < t; });
  if(over.length) items.push(sdItem('bad', tr('Invoices past their due date') + ', ' + fmtMoney(dpNum(over.reduce(function(a, i){ return a + (Number(i.total) || 0); }, 0))) + ': ' + sdNames(over.map(function(i){ return (i.number || '') + ' ' + (i.billToName || ''); })), 'Send a reminder, or mark them paid when the money came in.', 'tab-invoices', 'Invoices'));
  var lim = (State.customers || []).filter(function(c){ var l = Number(c.creditLimit) || 0; return l > 0 && (Number(c.balance) || 0) > l; });
  if(lim.length) items.push(sdItem('warn', tr('Customers over their credit limit') + ': ' + sdNames(lim.map(function(c){ return c.name + ' (' + fmtMoney(c.balance) + ')'; })), '', 'rec', 'Customers'));
  var old = 0, oldN = [];
  (State.suppliers || []).forEach(function(s){ var g = dpAgeing(s.id, t), x = dpNum(g.d60 + g.d90); if(x > 0){ old += x; oldN.push(s.name); } });
  if(old > 0) items.push(sdItem('warn', tr('Owed to suppliers for more than 60 days') + ', ' + fmtMoney(dpNum(old)) + ': ' + sdNames(oldN), '', 'pay', 'Suppliers'));
  var openTill = (State.tillSessions || []).filter(function(s){ return !s.closedAt && s.openedAt && todayKey(new Date(s.openedAt)) < t; });
  if(openTill.length) items.push(sdItem('warn', tr('Till opened on an earlier day and not closed yet') + ': ' + sdNames(openTill.map(function(s){ return s.cashierName || ''; })), 'Count the cash and close them so the takings are right.', 'tab-till', 'Till'));
  var bo = dpBudgetRows(t.slice(0, 7)).filter(function(r){ return r.over; });
  if(bo.length) items.push(sdItem('warn', tr('Over budget this month') + ': ' + sdNames(bo.map(function(r){ return r.cat + ' (' + fmtMoney(r.actual) + ' ' + tr('of') + ' ' + fmtMoney(r.budget) + ')'; })), '', 'bud', 'Budgets'));
  var nf = sdMonthsNotFiled();
  if(nf.length && dpCanAcct()) items.push(sdItem('warn', tr('Finished months not filed in Accounting yet') + ': ' + sdNames(nf.map(acctLabelOf)), 'Filing keeps a sealed copy of each month.', 'acct', 'Accounting'));
  var v = sdVat();
  if(v && v.nocat) items.push(sdItem('info', tr('Tell Pesa your VAT category so it can warn you before VAT returns are due.'), '', 'acct', 'Accounting'));
  else if(v && !v.done && v.days <= 10) items.push(sdItem(v.days < 0 ? 'bad' : 'warn', (v.days < 0 ? tr('The VAT return for') + ' ' + acctLabelOf(v.start) + ' ' + tr('to') + ' ' + acctLabelOf(v.end) + ' ' + tr('was due') + ' ' + Math.abs(v.days) + ' ' + tr('days ago') : tr('The VAT return for') + ' ' + acctLabelOf(v.start) + ' ' + tr('to') + ' ' + acctLabelOf(v.end) + ' ' + tr('is due') + ' ' + (v.days === 0 ? tr('today') : tr('in') + ' ' + sdDays(v.days))) + '.', 'Working figures are in Accounting. Tax is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.', 'acct', 'Accounting'));
  var m = dpFinSummary(t.slice(0, 7) + '-01', t);
  if(m.revenue > 0 && m.net < 0 && now.getDate() >= 10) items.push(sdItem('info', tr('Costs are higher than sales this month so far') + ': ' + fmtMoney(m.net) + '.', '', 'cat', 'Expenses'));
  return sdOrder(items);
}
function sdFinComing(){
  var t = todayKey(), end = btAddDays(t, SD_SOON), rows = [];
  (State.invoices || []).forEach(function(i){ if(sdInvOpen(i) && i.dueDateStr && i.dueDateStr >= t && i.dueDateStr <= end) rows.push({ k:i.dueDateStr, text:tr('Invoice') + ' ' + (i.number || '') + ' ' + tr('due from') + ' ' + (i.billToName || '') + ', ' + fmtMoney(Number(i.total) || 0) }); });
  (State.recurring || []).forEach(function(r){ if(r.active !== false && r.nextDue && r.nextDue >= t && r.nextDue <= end) rows.push({ k:r.nextDue, text:tr('Recurring invoice for') + ' ' + (r.billToName || r.name || '') }); });
  var P = sdPayInfo(); if(P.payDay <= end && payStaff().some(function(u){ return payProfile(u).rate > 0; })) rows.push({ k:P.payDay, text:tr('Pay day') + (isOwner() && P.run ? ', ' + fmtMoney(Number(P.run.totalNet) || 0) + ' ' + tr('net pay') : '') });
  var v = sdVat(); if(v && !v.nocat && !v.done && v.due >= t && v.due <= end) rows.push({ k:v.due, text:tr('VAT return due') + ' (' + acctLabelOf(v.start) + ' ' + tr('to') + ' ' + acctLabelOf(v.end) + ')' });
  var me = dpMonthEnd(t); if(me <= end) rows.push({ k:me, text:tr('Month end: count stock and close the till') });
  return rows.sort(function(a, b){ return a.k.localeCompare(b.k); }).map(function(r){ return { k:r.k, text:r.text, when:sdWhen(r.k, t) }; });
}
/* this month so far against the same days of last month */
function sdTrend(now){
  now = now || new Date();
  var t = todayKey(now), from = t.slice(0, 7) + '-01', pf = dpAddMonths(t, -1), n = btDiffDays(from, t), pe = dpMonthEnd(pf), pt = btAddDays(pf, n);
  if(pt > pe) pt = pe;
  return { cur:dpFinSummary(from, t), prev:dpFinSummary(pf, pt), from:from, to:t, pfrom:pf, pto:pt };
}
function sdTrendHtml(T, cashHtml){
  var line = function(lbl, a, b, goodUp){
    var p = sdPct(a, b), cls = p == null ? (a === b ? '' : ((a > b) === goodUp ? 'sd-up' : 'sd-down')) : p === 0 ? '' : ((p > 0) === goodUp ? 'sd-up' : 'sd-down');
    return '<div class="sd-row"><span>' + tr(lbl) + '</span><span class="w"><b class="num">' + fmtMoney(a) + '</b> · <span class="' + cls + '">' + sdVs(p, b, fmtMoney) + '</span></span></div>';
  };
  return '<div class="section-title">' + tr('Money trends') + '</div><div class="tillcard"><div class="sd-sub" style="margin:0 0 4px;">' + esc(tr('This month so far, against the same days of last month') + ' (' + T.pfrom.slice(8) + ' ' + tr('to') + ' ' + T.pto.slice(8) + ' ' + new Date(T.pfrom + 'T12:00:00').toLocaleDateString(uiLocale(), { month:'long' }) + ')') + '</div>' +
    line(T.cur.vat || T.prev.vat ? 'Sales, excluding VAT' : 'Sales', T.cur.revenue, T.prev.revenue, true) + line('Gross profit', T.cur.gross, T.prev.gross, true) + line('Running costs', T.cur.expenses, T.prev.expenses, false) + line('Net profit', T.cur.net, T.prev.net, true) +
    '<div id="sdCash">' + (cashHtml || '') + '</div></div>';
}
/* cash on hand from the books (cash, bank and wallet accounts) against what is owed; filled in once the books are read */
function sdCashFill(ov){
  var box = ov.querySelector('#sdCash'); if(!box || typeof acctGather !== 'function') return;
  box.innerHTML = '<div class="sd-row"><span style="color:var(--text-muted);">' + tr('Reading your books…') + '</span></div>';
  acctGather().then(function(G){
    if(!box.isConnected) return;
    var B = acctBuild(G), v = acctView(G, B, B.first || todayKey().slice(0, 7) + '-01', B.last || todayKey());
    var close = function(code){ var r = v.tb.rows.filter(function(x){ return x.code === code; })[0]; return r ? r.close : 0; };
    var cash = ['1000', '1010', '1020', '1030', '1040'].reduce(function(s, c){ return s + close(c); }, 0), owe = -close('2000'), due = close('1300');   // the books keep cents
    var gap = cash - owe;
    box.innerHTML = '<div class="sd-row"><span>' + tr('Cash, bank and wallets in your books') + '</span><span class="w num"><b>' + acctM(cash) + '</b></span></div>' +
      '<div class="sd-row"><span>' + tr('You owe suppliers') + '</span><span class="w num">' + acctM(owe) + '</span></div>' +
      '<div class="sd-row"><span>' + tr('Customers owe you') + '</span><span class="w num">' + acctM(due) + '</span></div>' +
      (owe > 0 ? '<div class="sd-sub" style="' + (gap < 0 ? 'color:var(--danger);' : 'color:var(--success);') + '">' + esc(gap < 0 ? tr('Your recorded cash is') + ' ' + acctM(-gap) + ' ' + tr('short of what you owe suppliers.') : tr('Your recorded cash covers what you owe suppliers, with') + ' ' + acctM(gap) + ' ' + tr('left.')) + '</div>' : '') +
      '<div class="sd-sub">' + tr('As recorded in Pesa. Pesa does not see your bank account.') + '</div>';
  }, function(){ if(box.isConnected) box.innerHTML = '<div class="sd-row"><span style="color:var(--text-muted);">' + tr('Could not read the books just now.') + '</span></div>'; });
}
function sdFinDashHtml(){
  var items = sdFinAttention();
  return { html:sdFxAttHtml(items), after:sdTrendHtml(sdTrend()) + sdRowsHtml('Coming up, next 14 days', sdFinComing(), 'No due dates in the next 14 days.'), items:items };
}
function sdFinGo(key){
  if(key === 'acct'){ closeModal(); openAccountantSheet(); return; }
  if(key === 'bud' || key === 'cash' || key === 'cat' || key === 'pay' || key === 'rec'){ closeModal(); if(key === 'bud') openBudgetSheet(); else if(key === 'cash') openCashFlowSheet(); else if(key === 'cat') openExpenseCatSheet(); else if(key === 'pay') openPayablesSheet(); else openReceivablesSheet(); return; }
  dpGo(key);
}
function sdFinWire(ov, S){
  ov.querySelectorAll('[data-sdfin]').forEach(function(b){ b.addEventListener('click', function(){ var x = S.items[+b.getAttribute('data-sdfin')]; if(x) sdFinGo(x.go); }); });
  sdCashFill(ov);
}
/* ================================ FINANCE LOOK (2026-12-18) ================================
 * The owner's mockup look for the Finance dashboard: deep green with a soft glow, a header with a drawn Windhoek style skyline
 * at sunset, a Needs attention banner, the period card, coloured figure tiles, the money position tiles and a 7, 30 or 90 day
 * activity chart. Everything is still. Glows are plain gradients and shadows, so the simple look (html.lite) keeps it all.
 * Every figure comes from the shop's records. The arrows on the tiles are the real change against the period before
 * (same number of days), and the small lines inside the tiles are the real figures day by day (month by month for long periods). */
function sdFxStyle(){
  if(document.getElementById('sdFxCss')) return;
  var c = document.createElement('style'); c.id = 'sdFxCss';
  var S = '#modalRoot .overlay .sheet.fx-dash.fx-dash';
  c.textContent =
    S + '{background:radial-gradient(60% 30% at 88% 0%,rgba(38,214,140,.34),rgba(38,214,140,0) 70%),radial-gradient(55% 28% at 0% 55%,rgba(20,170,110,.16),rgba(20,170,110,0) 70%),radial-gradient(70% 26% at 100% 100%,rgba(40,220,150,.2),rgba(40,220,150,0) 70%),linear-gradient(170deg,#04281C 0%,#02150F 55%,#03201A 100%) !important;}' +
    S + '::before{opacity:0 !important;}' +
    '.fx-head{position:relative;overflow:hidden;border-radius:22px;min-height:150px;padding:14px 16px 18px;margin:0 0 12px;border:1px solid rgba(120,255,200,.22);background:linear-gradient(120deg,rgba(6,48,34,.95) 0%,rgba(6,48,34,.75) 45%,rgba(10,60,40,.2) 100%);box-shadow:0 0 26px -6px rgba(40,230,150,.35);}' +
    '.fx-sky{position:absolute;right:0;bottom:0;height:100%;width:68%;max-width:560px;-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 38%);mask-image:linear-gradient(to right,transparent 0%,#000 38%);pointer-events:none;}' +
    '.fx-head>*:not(.fx-sky){position:relative;}' +
    '.fx-head>.fx-art{position:absolute;right:0;top:0;height:100%;width:70%;object-fit:cover;object-position:right bottom;-webkit-mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 22%,#000 45%,#000 96%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 26%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 22%,#000 45%,#000 96%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 26%);mask-composite:intersect;pointer-events:none;z-index:0;}.fx-head h2,.fx-head .fx-tag{position:relative;z-index:1;text-shadow:0 2px 10px rgba(0,0,0,.7);}' +
    '.fx-head h2{margin:14px 0 2px;font-size:30px;line-height:1.1;font-weight:800;color:#FFFFFF;letter-spacing:-.01em;}.fx-head h2 span{color:#F2C25A;}' +
    '.fx-head .fx-tag{font-style:italic;color:#D7F5E7;font-size:15px;}' +
    S + ' .dp-switch{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:none;border:0;padding:0;}' +
    S + ' .dp-switch .segbtn{border-radius:999px;padding:12px 10px;font-weight:700;font-size:15px;border:1px solid rgba(150,255,214,.28);background:rgba(4,40,28,.8);color:#EAFBF3;}' +
    S + ' .dp-switch .segbtn.active{background:linear-gradient(180deg,#3BE58F,#12A35C 70%,#0B7A45);color:#022015;border-color:rgba(190,255,215,.8);box-shadow:0 0 18px rgba(60,230,140,.45);}' +
    '.fx-att{display:flex;gap:12px;align-items:flex-start;border-radius:18px;padding:14px;margin:0 0 12px;border:1px solid rgba(255,206,90,.75);background:linear-gradient(95deg,rgba(150,98,6,.6) 0%,rgba(70,62,10,.55) 50%,rgba(18,60,34,.6) 100%);box-shadow:0 0 22px -4px rgba(245,183,44,.45);}' +
    '.fx-att.ok{border-color:rgba(120,240,170,.6);background:linear-gradient(95deg,rgba(14,110,62,.55),rgba(10,60,40,.55));box-shadow:0 0 22px -4px rgba(60,230,140,.35);}' +
    '.fx-att .ic{flex:0 0 44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#FFE08A,#E8A21E 70%);color:#3A2400;box-shadow:0 0 14px rgba(245,183,44,.55);}' +
    '.fx-att.ok .ic{background:radial-gradient(circle at 35% 30%,#9FFFCB,#22B86A 70%);color:#03301A;box-shadow:0 0 14px rgba(60,230,140,.5);}' +
    '.fx-att .bd{flex:1;min-width:0;}.fx-att .tt{font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#FFD36A;font-size:15px;}.fx-att.ok .tt{color:#9FFFCB;}' +
    '.fx-att .one{font-style:italic;color:#FFF7E3;margin-top:2px;font-size:14px;}' +
    '.fx-att .it{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(255,220,140,.25);}.fx-att .it:first-of-type{border-top:0;}' +
    '.fx-att .it .tx{flex:1;font-size:13.5px;color:#FFF7E3;line-height:1.35;}.fx-att .it .tx small{display:block;color:#F3E3BC;font-size:12px;margin-top:2px;}' +
    '.fx-att .it .dot{flex:0 0 10px;height:10px;border-radius:50%;}' +
    '.fx-att .it button{flex:0 0 auto;border:1px solid #F2C25A;background:rgba(60,40,0,.55);color:#FFE6A6;border-radius:999px;padding:6px 12px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;}' +
    '.fx-card{border-radius:18px;padding:12px 14px;margin:0 0 12px;border:1px solid rgba(120,255,200,.24);background:linear-gradient(165deg,rgba(20,90,64,.45),rgba(4,36,26,.75));box-shadow:0 0 20px -8px rgba(40,230,150,.4);}' +
    '.fx-per{display:flex;gap:12px;align-items:center;flex-wrap:wrap;}.fx-per .ic{color:#EAFBF3;flex:0 0 auto;}' +
    '.fx-per .f{flex:1 1 140px;min-width:0;}.fx-per .f label{display:block;font-size:12.5px;color:#CDEFE0;margin:0 0 2px;}' +
    '.fx-per select{width:100%;background:rgba(0,0,0,.25);color:#FFFFFF;border:1px solid rgba(150,255,214,.3);border-radius:10px;padding:7px 10px;font:inherit;font-weight:600;}' +
    '.fx-per .rng{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(150,255,214,.3);border-radius:999px;padding:6px 12px;font-size:13px;color:#EAFBF3;background:rgba(0,0,0,.22);white-space:nowrap;}' +
    '.fx-per .cmp{flex:1 1 100%;font-size:12px;color:#B9DCCB;}' +
    '.fx-kpis,.fx-mon{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 12px;}' +
    '@media (min-width:900px){.fx-kpis,.fx-mon{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;}}' +
    '.fx-k{position:relative;overflow:hidden;border-radius:16px;padding:12px 12px 12px;min-height:104px;color:#FFFFFF;border:1px solid rgba(255,255,255,.4);}' +
    '.fx-k .top{display:flex;gap:10px;align-items:flex-start;position:relative;}.fx-k .ic{flex:0 0 auto;opacity:.95;}' +
    '.fx-k .lb{font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;opacity:.92;}' +
    '.fx-k .v{font-size:21px;font-weight:800;line-height:1.15;margin-top:2px;word-break:break-word;}' +
    '@media (min-width:900px){.fx-k .v{font-size:24px;}}' +
    '.fx-k .ch{display:inline-block;margin-top:6px;font-size:12.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.28);}' +
    '.fx-k .ch.up{color:#A6FFCB;}.fx-k .ch.down{color:#FFC4CC;}.fx-k .ch.flat{color:#EAF3EE;}' +
    '.fx-k svg.sp{position:absolute;right:0;bottom:0;width:62%;height:48%;opacity:.5;pointer-events:none;}' +
    '.fx-g{background:linear-gradient(150deg,#22C77B 0%,#0D7347 55%,#06492E 100%);box-shadow:0 0 18px -2px rgba(40,220,140,.45);border-color:rgba(150,255,200,.65);}' +
    '.fx-b{background:linear-gradient(150deg,#3A86FF 0%,#1046B5 55%,#0A2C78 100%);box-shadow:0 0 18px -2px rgba(70,140,255,.45);border-color:rgba(160,200,255,.7);}' +
    '.fx-y{background:linear-gradient(150deg,#F7BE34 0%,#B97A08 55%,#7A4D05 100%);box-shadow:0 0 18px -2px rgba(245,183,44,.45);border-color:rgba(255,225,150,.75);}' +
    '.fx-r{background:linear-gradient(150deg,#FF5A78 0%,#B5163E 55%,#6E0A24 100%);box-shadow:0 0 18px -2px rgba(255,80,110,.45);border-color:rgba(255,170,185,.7);}' +
    '.fx-ring{flex:0 0 46px;height:46px;border-radius:50%;position:relative;}.fx-ring::after{content:"";position:absolute;inset:7px;border-radius:50%;background:#1046B5;}' +
    '.fx-sec{display:flex;align-items:center;gap:10px;margin:0 0 10px;}.fx-sec .ic{color:#F2C25A;flex:0 0 auto;}.fx-sec .t{flex:1;min-width:0;}' +
    '.fx-sec b{display:block;font-size:17px;color:#FFFFFF;}.fx-sec i{display:block;font-size:12.5px;color:#CDEFE0;}' +
    '.fx-pill{border:1px solid rgba(150,255,214,.45);background:rgba(10,90,60,.6);color:#EAFBF3;border-radius:999px;padding:6px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;}' +
    '.fx-m{display:flex;gap:10px;align-items:center;position:relative;overflow:hidden;border-radius:14px;padding:11px 12px;color:#FFFFFF;border:1px solid rgba(255,255,255,.35);min-height:62px;}' +
    '.fx-m .lb{font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.92;}.fx-m .v{font-size:17px;font-weight:800;}' +
    '.fx-tabs{display:inline-flex;gap:4px;padding:3px;border-radius:999px;border:1px solid rgba(150,255,214,.3);background:rgba(0,0,0,.25);}' +
    '.fx-tabs button{border:0;background:none;color:#CDEFE0;font:inherit;font-weight:700;font-size:13px;padding:5px 14px;border-radius:999px;cursor:pointer;}' +
    '.fx-tabs button.on{background:linear-gradient(180deg,#3BE58F,#12A35C);color:#022015;box-shadow:0 0 12px rgba(60,230,140,.5);}' +
    '.fx-plot{position:relative;height:170px;margin:6px 4px 0 44px;border-left:1px solid rgba(150,255,214,.2);border-bottom:1px solid rgba(150,255,214,.2);}' +
    '.fx-plot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;}' +
    '.fx-plot .gl{position:absolute;left:0;right:0;border-top:1px dashed rgba(150,255,214,.14);}' +
    '.fx-plot .yl{position:absolute;left:-44px;width:40px;text-align:right;font-size:11px;color:#B9DCCB;transform:translateY(-50%);}' +
    '.fx-plot .pt{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#3BF0A0;box-shadow:0 0 8px rgba(60,240,160,.8);}' +
    '.fx-plot .pt.pk{background:#F2C25A;box-shadow:0 0 10px rgba(242,194,90,.9);width:11px;height:11px;margin:-5.5px 0 0 -5.5px;}' +
    '.fx-plot .bub{position:absolute;transform:translate(-50%,-100%);margin-top:-12px;white-space:nowrap;font-size:12.5px;font-weight:800;color:#FFF3D0;background:rgba(40,30,0,.85);border:1px solid #F2C25A;border-radius:999px;padding:3px 10px;}' +
    '.fx-plot .none{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#B9DCCB;font-size:13px;}' +
    '.fx-xl{position:relative;height:18px;margin:4px 4px 0 44px;}.fx-xl span{position:absolute;top:0;font-size:11px;color:#CDEFE0;white-space:nowrap;transform:translateX(-50%);}' +
    '.fx-xl span.f{transform:none;}.fx-xl span.l{transform:translateX(-100%);}' +
    '.fx-leg{font-size:12px;color:#B9DCCB;margin-top:8px;}.fx-leg b{color:#EAFBF3;}';
  document.head.appendChild(c);
}
var SD_FX_ICON = {
  back:'<path d="M15 5l-7 7 7 7"/>',
  bag:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  wallet:'<path d="M3 7h15a3 3 0 0 1 3 3v9H3z"/><path d="M3 7l12-4v4"/><path d="M16 13h2"/>',
  moneybag:'<path d="M9 3h6l-2 4h-2z"/><path d="M7.5 9c-4 4.5-3 12 4.5 12s8.5-7.5 4.5-12z"/><path d="M14 12.5c-.5-.8-3.8-1-3.8.6 0 1.8 4 1 4 2.8 0 1.6-3.4 1.5-4.2.6M12 11v1M12 18v1"/>',
  coins:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9v.01M18 15v.01"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  credit:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 9h20M2 12h20"/><path d="M15 16h3"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2c2.6.2 4.5 1.9 4.5 4.8"/>',
  personplus:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.8 3.1-6 7-6s7 2.2 7 6"/><path d="M19 8v6M16 11h6"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01"/>',
  bars:'<path d="M5 20v-7M12 20V5M19 20v-10" stroke-width="3.2"/>',
  alert:'<path d="M12 6v8" stroke-width="3"/><path d="M12 18v.5" stroke-width="3.2"/>',
  ok:'<path d="M6 12.5l4 4 8-9" stroke-width="3"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
function sdFxIcon(k, size){ return '<svg class="ic" width="' + (size || 26) + '" height="' + (size || 26) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SD_FX_ICON[k] + '</svg>'; }
/* an original drawing: a hill with a radio tower, a church spire, town blocks and trees against a sunset; not taken from any photo */
function sdFxSkyline(){
  var b = '', win = '', x, i;
  var blocks = [[150,118,26,42],[180,104,20,56],[204,124,30,36],[238,96,18,64],[262,112,28,48],[296,120,22,40],[322,100,24,60],[350,116,30,44],[384,108,16,52]];
  blocks.forEach(function(r){ b += '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" fill="#0C3325"/>';
    for(var yy = r[1] + 6; yy < 152; yy += 9) for(x = r[0] + 4; x < r[0] + r[2] - 4; x += 7) if(((x * 7 + yy * 3) % 5) < 3) win += '<rect x="' + x + '" y="' + yy + '" width="3" height="4" fill="#FFC96B" opacity=".75"/>'; });
  var trees = ''; for(i = 0; i < 14; i++) trees += '<circle cx="' + (140 + i * 19) + '" cy="' + (156 - (i % 3) * 3) + '" r="' + (9 + (i % 4)) + '" fill="#0E4A31"/>';
  return '<svg class="fx-sky" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>' +
    '<linearGradient id="fxSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B3A2B" stop-opacity="0"/><stop offset=".42" stop-color="#3E5A2A" stop-opacity=".55"/><stop offset=".72" stop-color="#E08A2E"/><stop offset="1" stop-color="#F7C25C"/></linearGradient>' +
    '<radialGradient id="fxGlow" cx=".72" cy=".62" r=".35"><stop offset="0" stop-color="#FFE3A0" stop-opacity=".9"/><stop offset="1" stop-color="#FFE3A0" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="400" height="160" fill="url(#fxSun)"/><rect width="400" height="160" fill="url(#fxGlow)"/><circle cx="292" cy="96" r="16" fill="#FFE7A8" opacity=".9"/>' +
    '<path d="M150 160 C190 120 230 96 268 78 C285 70 300 70 318 80 C345 95 372 104 400 100 L400 160 Z" fill="#0A2A1E"/>' +
    '<path d="M288 74V30M285 74h6M284 46h8M286 38h4" stroke="#0A2A1E" stroke-width="3"/><ellipse cx="288" cy="42" rx="5" ry="3.2" fill="#0A2A1E"/><path d="M288 30V14" stroke="#0A2A1E" stroke-width="1.4"/><circle cx="288" cy="13" r="1.6" fill="#FF6B5A"/>' +
    '<path d="M214 124V84l5-14 5 14v40z" fill="#0C3325"/><path d="M219 64v8" stroke="#0C3325" stroke-width="1.6"/>' +
    b + win + trees + '</svg>';
}
/* the period before, of the same length, used for the arrows on the tiles */
function sdFxPrev(p){
  var key = DP.period, m = { month:1, quarter:3, year:12 }[key], pf, pt;
  if(key === 'lastmonth'){ pf = dpAddMonths(p.from, -1); pt = dpMonthEnd(pf); }
  else if(m){ pf = dpAddMonths(p.from, -m); pt = btAddDays(pf, btDiffDays(p.from, p.to)); var lim = btAddDays(p.from, -1); if(pt > lim) pt = lim; }
  else { pt = btAddDays(p.from, -1); pf = btAddDays(pt, -btDiffDays(p.from, p.to)); }
  return { from:pf, to:pt };
}
/* the period's figures day by day (month by month past two months), for the small lines in the tiles */
function sdFxSeries(from, to){
  var n = btDiffDays(from, to) + 1, monthly = n > 62, keys = [], at = {}, d = from, i = 0;
  var kf = function(k){ return monthly ? k.slice(0, 7) : k; };
  while(d <= to && i < 800){ var k = kf(d); if(!at.hasOwnProperty(k)){ at[k] = keys.length; keys.push({ rev:0, cost:0, exp:0 }); } d = btAddDays(d, 1); i++; }
  dpPlEntries(from, to).forEach(function(x){ var j = at[kf(x.k)]; if(j != null){ keys[j].rev += x.r.rev / 100; keys[j].cost += (x.r.cogs + x.r.waste) / 100; keys[j].exp += x.r.run / 100; } });
  return keys;
}
function sdFxSpark(vals, id){
  if(vals.length < 2 || !vals.some(function(v){ return v; })) return '';
  var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals.concat([0])), span = (mx - mn) || 1;
  var pts = vals.map(function(v, i){ return (i * 100 / (vals.length - 1)).toFixed(1) + ',' + (96 - (v - mn) * 86 / span).toFixed(1); });
  var cid = id ? 'fxsp' + id : '';   // the live chart engine draws the line from left to right when the page opens
  return '<svg class="sp" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + (cid ? '<defs><clipPath id="' + cid + '"><rect data-lcr="f:sp:' + id + '" data-w="104" data-d="' + (id * 70) + '" x="-2" y="-2" width="104" height="104"/></clipPath></defs><g clip-path="url(#' + cid + ')">' : '') +
    '<path d="M0,100 L' + pts.join(' L') + ' L100,100 Z" fill="rgba(255,255,255,.28)"/>' +
    '<path d="M' + pts.join(' L') + '" fill="none" stroke="#FFFFFF" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' + (cid ? '</g>' : '') + '</svg>';
}
/* the real change against the period before; up is good for sales and profit, not for costs */
function sdFxChange(a, b, goodUp){
  var p = sdPct(a, b);
  if(p == null) return a === b ? '<span class="ch flat">→ 0%</span>' : '<span class="ch flat">' + esc(tr('none before')) + '</span>';
  if(p === 0) return '<span class="ch flat">→ 0%</span>';
  return '<span class="ch ' + ((p > 0) === goodUp ? 'up' : 'down') + '">' + (p > 0 ? '↑ +' : '↓ ') + p + '%</span>';
}
function sdFxHeadHtml(){
  sdFxStyle();
  return '<div class="fx-head"><img class="fx-art" src="assets/acct-header-art.webp" alt="" draggable="false">' +   // 2026.10.410: same calculator, coins and chart picture as the Accounting header (sdFxSkyline stays for a switch back)
    '' +
    '<h2>' + tr('Finance') + ' <span>' + tr('dashboard') + '</span></h2><div class="fx-tag">' + esc(tr('Your Mula, Your Pride')) + '</div></div>';
}
/* the Needs attention banner; each line keeps its own button, wired by sdFinWire */
function sdFxAttHtml(items){
  if(!items.length) return '<div class="fx-att ok"><div class="ic">' + sdFxIcon('ok', 24) + '</div><div class="bd"><div class="tt">' + tr('Needs attention') + '</div><div class="one">' + esc(tr('Nothing in your money needs you right now.')) + '</div></div></div>';
  return '<div class="fx-att"><div class="ic">' + sdFxIcon('alert', 24) + '</div><div class="bd"><div class="tt">' + tr('Needs attention') + ' (' + items.length + ')</div>' + items.map(function(x, i){
    return '<div class="it"><span class="dot" style="background:' + SD_COL[x.level] + ';"></span><div class="tx">' + esc(i18nSay(x.text)) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' +
      (x.go ? '<button type="button" data-sdfin="' + i + '">' + esc(tr(x.label || 'Fix')) + ' →</button>' : '') + '</div>';
  }).join('') + '</div></div>';
}
function sdFxPeriodHtml(selectHtml, p, prev, customHtml){
  return '<div class="fx-card fx-per">' + sdFxIcon('cal', 30) + '<div class="f"><label for="fdPeriod">' + tr('Period') + '</label>' + selectHtml + '</div>' +
    '<span class="rng">' + sdFxIcon('cal', 16) + esc(fmtDateNice(p.from)) + ' ' + tr('to') + ' ' + esc(fmtDateNice(p.to)) + '</span>' +
    '<div class="cmp">' + esc(tr('Arrows compare with') + ' ' + fmtDateNice(prev.from) + ' ' + tr('to') + ' ' + fmtDateNice(prev.to) + '.') + '</div></div>' + (customHtml || '');
}
function sdFxKpisHtml(f, fp, ser){
  var col = function(fn){ return ser.map(fn); };
  var k = function(cls, ic, lbl, val, ch, sp, key, raw){ return '<div class="fx-k ' + cls + '">' + sp + '<div class="top">' + sdFxIcon(ic, 30) + '<div><div class="lb">' + tr(lbl) + '</div><div class="v num" data-lcn="f:k:' + key + '" data-v="' + (Number(raw) || 0).toFixed(2) + '" data-f="m">' + val + '</div>' + ch + '</div></div></div>'; };
  var m = Math.max(0, Math.min(100, f.margin)), mp = fp.revenue > 0 ? Math.round((f.margin - fp.margin) * 10) / 10 : null;
  var mch = mp == null ? '<span class="ch flat">' + esc(tr('none before')) + '</span>' : mp === 0 ? '<span class="ch flat">→ 0 ' + tr('points') + '</span>' : '<span class="ch ' + (mp > 0 ? 'up' : 'down') + '">' + (mp > 0 ? '↑ +' : '↓ ') + mp + ' ' + tr('points') + '</span>';
  var marginSer = col(function(x){ return x.rev ? (x.rev - x.cost - x.exp) * 100 / x.rev : 0; });
  return '<div class="fx-kpis">' +
    k('fx-g', 'bag', f.vat || fp.vat ? 'Sales, excluding VAT' : 'Sales', fmtMoney(f.revenue), sdFxChange(f.revenue, fp.revenue, true), sdFxSpark(col(function(x){ return x.rev; }), 1), 'rev', f.revenue) +
    k('fx-b', 'tag', 'Cost of sales', fmtMoney(f.cost), sdFxChange(f.cost, fp.cost, false), sdFxSpark(col(function(x){ return x.cost; }), 2), 'cost', f.cost) +
    k('fx-y', 'trend', 'Gross profit', fmtMoney(f.gross), sdFxChange(f.gross, fp.gross, true), sdFxSpark(col(function(x){ return x.rev - x.cost; }), 3), 'gross', f.gross) +
    k('fx-r', 'wallet', 'Running costs', fmtMoney(f.expenses), sdFxChange(f.expenses, fp.expenses, false), sdFxSpark(col(function(x){ return x.exp; }), 4), 'exp', f.expenses) +
    k('fx-g', 'moneybag', 'Net profit', fmtMoney(f.net), sdFxChange(f.net, fp.net, true), sdFxSpark(col(function(x){ return x.rev - x.cost - x.exp; }), 5), 'net', f.net) +
    '<div class="fx-k fx-b">' + sdFxSpark(marginSer, 6) + '<div class="top"><div class="fx-ring" data-lcc="f:margin" data-v="' + m + '" style="background:conic-gradient(#3BF0B0 ' + m + '%,rgba(255,255,255,.18) 0);"></div><div><div class="lb">' + tr('Margin') + '</div><div class="v num" data-lcn="f:k:margin" data-v="' + (Number(f.margin) || 0) + '" data-f="p1">' + f.margin + '%</div>' + mch + '</div></div></div>' +
    '</div>';
}
function sdFxMoneyHtml(f){
  var t = function(cls, ic, lbl, val){ return '<div class="fx-m ' + cls + '">' + sdFxIcon(ic, 28) + '<div><div class="lb">' + tr(lbl) + '</div><div class="v num" data-lcn="f:m:' + lbl + '" data-v="' + (Number(val) || 0).toFixed(2) + '" data-f="m">' + fmtMoney(val) + '</div></div></div>'; };
  return '<div class="fx-card"><div class="fx-sec">' + sdFxIcon('coins', 30) + '<div class="t"><b>' + tr('Money position') + '</b><i>' + tr('How you were paid in this period, and who owes what today') + '</i></div>' +
    '<button class="fx-pill" type="button" id="fdCashFlow">' + tr('Cash flow') + ' →</button></div><div class="fx-mon" style="margin:0;">' +
    t('fx-g', 'cash', 'Cash sales', f.by.cash) + t('fx-b', 'card', 'Card sales', f.by.card) + t('fx-y', 'phone', 'Mobile wallet sales', f.by.wallet) + t('fx-r', 'credit', 'Credit sales', f.by.credit) +
    t('fx-g', 'people', 'Customers owe you', f.receivables) + t('fx-b', 'personplus', 'You owe suppliers', f.payables) + '</div></div>';
}
/* money in and out for the last 7, 30 or 90 days: lines, points and the best day (the live chart engine draws them in) */
function sdFxNice(v){ var p = Math.pow(10, Math.floor(Math.log10(v))), s = [1, 2, 2.5, 5, 10]; for(var i = 0; i < s.length; i++) if(s[i] * p >= v) return s[i] * p; return 10 * p; }
function sdFxShort(v){ var c = fmtMoney(0).replace(/[\d.,\s]/g, ''); return v >= 1e6 ? c + (Math.round(v / 1e5) / 10) + 'm' : v >= 1e3 ? c + (Math.round(v / 100) / 10) + 'k' : c + Math.round(v); }
function sdFxActInner(n){
  var t = todayKey(), cf = dpCashFlow(btAddDays(t, -(n - 1)), t), rows = cf.rows, mx = Math.max.apply(null, rows.map(function(r){ return Math.max(r.inn, r.out); }).concat([0]));
  var top = mx > 0 ? sdFxNice(mx) : 1, X = function(i){ return rows.length > 1 ? i * 100 / (rows.length - 1) : 50; }, Y = function(v){ return 100 - v * 100 / top; };
  var line = function(k){ return rows.map(function(r, i){ return (i ? 'L' : 'M') + X(i).toFixed(2) + ',' + Y(r[k]).toFixed(2); }).join(' '); };
  var h = '<div class="fx-plot">';
  [0, .5, 1].forEach(function(f){ h += '<div class="gl" style="top:' + (100 - f * 100) + '%;"></div>' + (mx > 0 ? '<div class="yl" style="top:' + (100 - f * 100) + '%;">' + esc(sdFxShort(top * f)) + '</div>' : ''); });
  if(mx > 0){
    h += '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fxArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3BF0A0" stop-opacity=".35"/><stop offset="1" stop-color="#3BF0A0" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="fxActClip"><rect data-lcr="f:act:' + n + '" data-w="104" x="-2" y="-4" width="104" height="108"/></clipPath></defs><g clip-path="url(#fxActClip)">' +
      '<path d="' + line('inn') + ' L100,100 L0,100 Z" fill="url(#fxArea)"/>' +
      '<path d="' + line('out') + '" fill="none" stroke="#FF6B81" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' +
      '<path d="' + line('inn') + '" fill="none" stroke="#3BF0A0" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></g></svg>';
    var pk = 0; rows.forEach(function(r, i){ if(r.inn > rows[pk].inn) pk = i; });
    var fade = function(i){ return ' data-lcf="f:act:' + n + '" data-d="' + Math.round(150 + X(i) * 7) + '"'; };   // each point shows as the line reaches it
    if(n <= 30) rows.forEach(function(r, i){ if(i !== pk) h += '<span class="pt"' + fade(i) + ' style="left:' + X(i) + '%;top:' + Y(r.inn) + '%;"></span>'; });
    if(rows[pk].inn > 0) h += '<span class="pt pk"' + fade(pk) + ' style="left:' + X(pk) + '%;top:' + Y(rows[pk].inn) + '%;"></span><span class="bub" data-lcf="f:act:' + n + '" data-d="900" style="left:' + Math.max(12, Math.min(88, X(pk))) + '%;top:' + Y(rows[pk].inn) + '%;">' + fmtMoney(rows[pk].inn) + '</span>';
    var hw = 100 / rows.length;   // one tap area for each day, showing that day's money in and out
    rows.forEach(function(r, i){
      var d = new Date(r.day + 'T12:00:00');
      h += '<span class="lc-hit" data-tip="' + esc(d.toLocaleDateString(uiLocale(), { weekday:'short', day:'numeric', month:'short' }) + ': ' + tr('In') + ' ' + fmtMoney(r.inn) + ' · ' + tr('Out') + ' ' + fmtMoney(r.out)) + '" data-tipy="' + Y(Math.max(r.inn, r.out)).toFixed(1) + '" style="position:absolute;top:0;bottom:0;left:' + Math.max(0, X(i) - hw / 2).toFixed(2) + '%;width:' + hw.toFixed(2) + '%;cursor:pointer;"></span>';
    });
  } else h += '<div class="none">' + esc(tr('No money in or out recorded in these days.')) + '</div>';
  h += '</div><div class="fx-xl">';
  var every = n <= 7 ? 1 : n <= 30 ? 5 : 15;
  rows.forEach(function(r, i){
    if((rows.length - 1 - i) % every) return;
    var d = new Date(r.day + 'T12:00:00'), lbl = n <= 7 ? d.toLocaleDateString(uiLocale(), { weekday:'short' }) + ' ' + d.getDate() : d.getDate() + ' ' + d.toLocaleDateString(uiLocale(), { month:'short' });
    h += '<span class="' + (i === 0 ? 'f' : i === rows.length - 1 ? 'l' : '') + '" style="left:' + X(i) + '%;">' + esc(lbl) + '</span>';
  });
  return h + '</div><div class="fx-leg">' + tr('Green is money in, red is money out. Tap a day for its figures.') + ' ' + tr('In') + ' <b class="num" data-lcn="f:in" data-v="' + (Number(cf.inn) || 0).toFixed(2) + '" data-f="m">' + fmtMoney(cf.inn) + '</b> · ' + tr('Out') + ' <b class="num" data-lcn="f:out" data-v="' + (Number(cf.out) || 0).toFixed(2) + '" data-f="m">' + fmtMoney(cf.out) + '</b></div>';
}
function sdFxActHtml(){
  var n = DP.act || 7;
  return '<div class="fx-card"><div class="fx-sec">' + sdFxIcon('bars', 30) + '<div class="t"><b>' + tr('Financial activity') + '</b><i id="fxActSub">' + esc(tr('Money in and out, last') + ' ' + n + ' ' + tr('days')) + '</i></div>' +
    '<div class="fx-tabs">' + [7, 30, 90].map(function(d){ return '<button type="button" data-fxr="' + d + '" class="' + (d === n ? 'on' : '') + '">' + d + 'D</button>'; }).join('') + '</div></div>' +
    '<div id="fxAct">' + sdFxActInner(n) + '</div></div>';
}
function sdFxWire(ov){
  var cf = ov.querySelector('#fdCashFlow'); if(cf) cf.addEventListener('click', function(){ closeModal(); openCashFlowSheet(); });
  ov.querySelectorAll('[data-fxr]').forEach(function(b){ b.addEventListener('click', function(){
    var n = +b.getAttribute('data-fxr'); DP.act = n;
    ov.querySelectorAll('[data-fxr]').forEach(function(x){ x.classList.toggle('on', x === b); });
    ov.querySelector('#fxAct').innerHTML = sdFxActInner(n); ov.querySelector('#fxActSub').textContent = tr('Money in and out, last') + ' ' + n + ' ' + tr('days');
  }); });
}

/* ================================ ACCOUNTING ================================ */
/* the top of the Accounting page: every "to review" item in words, each with its own fix button (wired by the page), then coming up and trends */
function sdAcctTopHtml(Sm){
  sdStyle();
  var list = Sm.todo.map(function(x, i){ return { x:x, i:i }; }).filter(function(o){ return o.x.level !== 'ok'; });
  var lv = { bad:'bad', warn:'warn', info:'info' };
  var box = !list.length ? '<div class="sd-box ok"><div class="sd-it"><b class="d" style="background:var(--success);">✓</b><div class="tx">' + tr('Nothing needs your attention. Your books passed every check.') + '</div></div></div>' :
    '<div class="sd-box">' + list.map(function(o){ var x = o.x, help = sdAcctHelp(x);
      return '<div class="sd-it"><b class="d" style="background:' + SD_COL[lv[x.level] || 'info'] + ';">' + SD_MARK[lv[x.level] || 'info'] + '</b><div class="tx">' + esc(i18nSay(x.text)) + (help ? '<small>' + esc(tr(help)) + '</small>' : '') + '</div>' +
        (x.act && x.label ? '<button class="btn btn-ghost" data-acsa="' + o.i + '" type="button">' + esc(tr(x.label)) + '</button>' : '') + '</div>'; }).join('') + '</div>';
  return '<div class="section-title"><span>' + tr('Needs attention') + (list.length ? ' (' + list.length + ')' : '') + '</span></div>' + box;
}
/* a plain line under a check, saying what it means and how to fix it */
function sdAcctHelp(x){
  var t = String(x.text || '');
  if(/opening balance|opening stock/i.test(t)) return 'Enter what the business had on the day you started recording in Pesa. Only the owner can do this.';
  if(/cost price/i.test(t)) return 'Products without a cost price make profit look higher than it is. Add the cost price on the Stock page.';
  if(/not filed/i.test(t)) return 'Filing keeps a sealed copy of each finished month. It changes nothing in your records.';
  if(/VAT category/i.test(t)) return 'Your category is on your VAT registration certificate or on ITAS.';
  if(/VAT return/i.test(t)) return 'Tap Mark submitted after you submitted it. Tax is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.';
  if(/balance|do not agree|does not agree|differ/i.test(t)) return 'The books should balance. Open the Trial Balance to see which account is off.';
  return '';
}
function sdAcctAfterHtml(G, B, dash){
  var t = todayKey(), first = t.slice(0, 7) + '-01', T = sdTrend();
  var html = '';
  try{
    var vm = acctView(G, B, first, t), pv = (B.first && T.pto >= B.first) ? acctView(G, B, T.pfrom, T.pto) : null;
    var row = function(lbl, a, b, goodUp){ var p = b == null ? null : sdPct(a, b), cls = b == null || a === b ? '' : ((a > b) === goodUp ? 'sd-up' : 'sd-down');
      return '<div class="sd-row"><span>' + tr(lbl) + '</span><span class="w"><b class="num">' + acctM(a) + '</b> · <span class="' + cls + '">' + (b == null ? tr('nothing last month') : sdVs(p, b, acctM)) + '</span></span></div>'; };
    html += '<div class="section-title"><span>' + tr(dash ? 'This month against last month' : 'Money trends') + '</span></div><div class="tillcard"><div class="sd-sub" style="margin:0 0 4px;">' + tr('This month so far, against the same days of last month. Without VAT.') + '</div>' +
      row('Sales', vm.pl.revenue, pv ? pv.pl.revenue : null, true) + row('Gross profit', vm.pl.grossProfit, pv ? pv.pl.grossProfit : null, true) + row('Running costs', vm.pl.opex, pv ? pv.pl.opex : null, false) + row('Profit', vm.pl.net, pv ? pv.pl.net : null, true) + '</div>';
  }catch(e){}
  var rows = sdFinComing();
  html += '<div class="section-title"><span>' + tr('Coming up, next 14 days') + '</span></div><div class="tillcard">' + (rows.length ? rows.map(function(r){ return '<div class="sd-row"><span>' + esc(r.text) + '</span><span class="w">' + esc(r.when) + '</span></div>'; }).join('') : '<div class="sd-row"><span style="color:var(--text-muted);">' + tr('No due dates in the next 14 days.') + '</span></div>') + '</div>';
  return html;
}

/* ---- 2026.10.407: the Accounting dashboard in the Finance look (header art, banner, coloured tiles, books row, money trends chart, Pesa AI Accountant) ----
 * Every figure is read from the same books (acctView), in cents, so the page agrees with the Trial Balance and the Profit and Loss.
 * The chart sums to the same sales and profit as acctView for its dates. The AI panel opens Blaze; its words are built from these figures. */
function sdAcStyle(){
  sdFxStyle();
  if(document.getElementById('sdAcCss')) return;
  var c = document.createElement('style'); c.id = 'sdAcCss';
  c.textContent =
    '.ac-hd{position:relative;overflow:hidden;border-radius:22px;min-height:168px;padding:18px 16px 14px;margin:0 0 12px;border:1px solid rgba(120,255,200,.22);background:linear-gradient(120deg,rgba(6,48,34,.96) 0%,rgba(6,48,34,.78) 48%,rgba(10,60,40,.25) 100%);box-shadow:0 0 26px -6px rgba(40,230,150,.35);}' +
    '.ac-hd .art{position:absolute;right:0;top:0;height:100%;width:74%;object-fit:cover;object-position:right bottom;-webkit-mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 22%,#000 45%,#000 96%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 26%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 22%,#000 45%,#000 96%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 26%);mask-composite:intersect;pointer-events:none;}' +
    '@media (min-width:700px){.ac-hd .art{width:66%;}}' +
    '.ac-hd>*:not(.art){position:relative;}' +
    '.ac-hd h2{margin:4px 0 4px;font-size:30px;line-height:1.08;font-weight:800;color:#FFFFFF;letter-spacing:-.01em;max-width:80%;text-shadow:0 2px 10px rgba(0,0,0,.7);}.ac-hd h2 span{color:#F2C25A;}' +
    '@media (min-width:700px){.ac-hd h2{font-size:38px;}}' +
    '.ac-hd .ac-tag{margin:0 0 12px;font-style:italic;font-weight:600;color:#FFFFFF;font-size:16px;text-shadow:0 2px 8px rgba(0,0,0,.7);}' +
    '.ac-hd .ac-status{display:inline-flex;gap:10px;align-items:center;margin:0;padding:7px 12px 7px 7px;border-radius:999px;background:rgba(0,0,0,.28) !important;border:1px solid rgba(150,255,214,.28);max-width:100%;}' +
    '.ac-hd .ac-dot{flex:0 0 28px;width:28px;height:28px;font-size:14px;}.ac-hd .ac-st-t{font-size:13.5px;font-weight:800;color:#FFFFFF;}.ac-hd .ac-st-s{font-size:11.5px;color:#CDEFE0;line-height:1.35;}' +
    '.ac-att{align-items:center;}.ac-att .hd{display:flex;gap:12px;align-items:center;}.ac-att .hd .tx1{flex:1;min-width:0;}' +
    '.ac-att .k{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#F3E3BC;}' +
    '.ac-att .t1{font-weight:800;color:#FFD36A;font-size:15px;line-height:1.3;}.ac-att .s1{color:#FFF7E3;font-size:13px;margin-top:2px;line-height:1.35;}' +
    '.ac-att .vd{flex:0 0 auto;border:0;background:linear-gradient(180deg,#FFD978,#E3A62A);color:#2E1C00;border-radius:999px;padding:9px 16px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;box-shadow:0 0 14px rgba(245,183,44,.45);}' +
    '@media (max-width:520px){.ac-att .hd{flex-wrap:wrap;}.ac-att .vd{margin-left:auto;}}' +
    '.fx-att .all{margin-top:8px;}.fx-att .all[hidden]{display:none;}' +
    '.ac-tiles .ac-hubtile{border-width:1px;color:#FFFFFF;min-height:176px;padding:14px 14px 48px;}.ac-tiles .ac-hubtile .nm{font-size:18px;}' +
    '.ac-tiles .ac-hubtile .ds{color:rgba(255,255,255,.86);}' +
    '.ac-tiles .ac-hubtile .go{width:32px;height:32px;border-radius:50%;right:10px;bottom:10px;background:rgba(0,0,0,.35);border:1.5px solid rgba(255,255,255,.85);color:#FFFFFF;}' +
    '.ac-bk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 12px;}' +
    '@media (min-width:640px){.ac-bk{grid-template-columns:repeat(3,minmax(0,1fr));}}@media (min-width:1000px){.ac-bk{grid-template-columns:repeat(6,minmax(0,1fr));}}' +
    '.ac-bk .ac-tile{position:relative;overflow:hidden;display:flex;gap:10px;align-items:flex-start;border-radius:16px;padding:12px;min-height:92px;color:#FFFFFF;border:1px solid rgba(255,255,255,.4);min-width:0;}' +
    '.ac-bk .ac-tile>.ic{flex:0 0 auto;margin-top:2px;opacity:.95;}.ac-bk .ac-tile>.b{flex:1;min-width:0;}' +
    '.ac-bk .ac-tile .l{font-size:12.5px;font-weight:700;color:rgba(255,255,255,.95);}' +
    '.ac-bk .ac-tile .v{font-size:20px;font-weight:800;line-height:1.15;margin-top:4px;word-break:break-word;color:#FFFFFF;}' +
    '.ac-bk .ac-tile .s{font-size:12px;margin-top:6px;color:rgba(255,255,255,.88);}' +
    '.ac-bk .ac-tile .ch{display:inline-block;margin-top:6px;font-size:12.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.28);}' +
    '.ac-bk .ac-tile .ch.up{color:#A6FFCB;}.ac-bk .ac-tile .ch.down{color:#FFC4CC;}.ac-bk .ac-tile .ch.flat{color:#EAF3EE;}' +
    '.ac-bk .fx-t{background:linear-gradient(150deg,#25C9C0 0%,#0B7F86 55%,#064C55 100%);box-shadow:0 0 18px -2px rgba(40,210,210,.45);border-color:rgba(150,250,245,.65);}' +
    '.ac-bk .fx-p{background:linear-gradient(150deg,#A974FF 0%,#6A2FD0 55%,#3E1688 100%);box-shadow:0 0 18px -2px rgba(160,110,255,.45);border-color:rgba(215,190,255,.7);}' +
    '.ac-dg{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;}@media (min-width:900px){.ac-dg{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);}}' +
    '.ac-dg>.fx-card{margin:0;}' +
    '.ac-st{display:flex;align-items:center;gap:8px;margin:14px 0 8px;font-size:17px;font-weight:800;color:#FFFFFF;text-transform:capitalize;}.ac-st .ic{color:#F2C25A;}' +
    '.ac-tr .fx-sec{flex-wrap:wrap;}.ac-tr .fx-sec b{text-transform:capitalize;}.ac-tr .fx-tabs{flex:0 0 auto;gap:6px;padding:0;border:0;background:none;}' +
    '.ac-tr .fx-tabs button{border:1px solid rgba(150,255,214,.35);background:rgba(0,0,0,.3);color:#EAFBF3;padding:5px 14px;}.ac-tr .fx-tabs button.on{background:rgba(60,40,0,.55);border-color:#F2C25A;color:#FFD36A;box-shadow:0 0 12px rgba(245,183,44,.45);}' +
    '.ac-tr .ln-s{display:inline-block;width:14px;height:3px;border-radius:2px;background:#3BF0A0;vertical-align:middle;margin-right:4px;}.ac-tr .ln-p{display:inline-block;width:14px;height:3px;border-radius:2px;background:#F2C25A;vertical-align:middle;margin-right:4px;}' +
    '.ac-ai{display:flex;flex-direction:column;gap:10px;border-color:rgba(150,255,214,.4);}' +
    '.ac-ai .top{display:flex;gap:10px;align-items:center;}.ac-ai .top .ic{color:#C9A7FF;}.ac-ai .top .nm{flex:1;}' +
    '.ac-ai .body{display:flex;gap:12px;align-items:flex-end;}.ac-ai .rt{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;}' +
    '.ac-ai .bot{flex:0 0 96px;width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(120,255,200,.35),rgba(4,40,28,.8) 70%);border:1px solid rgba(150,255,214,.45);display:flex;align-items:center;justify-content:center;box-shadow:0 0 18px -2px rgba(60,230,160,.5);overflow:hidden;}' +
    '.ac-ai .bot img{width:86px;height:86px;object-fit:contain;}' +
    '.ac-ai .nm{font-size:17px;font-weight:800;color:#FFFFFF;}.ac-ai .by{font-size:12px;color:#CDEFE0;}' +
    '.ac-ai .st{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#A6FFCB;}.ac-ai .st i{width:8px;height:8px;border-radius:50%;background:#3BF0A0;box-shadow:0 0 8px rgba(60,240,160,.9);}' +
    '.ac-ai .st.off{color:#F3E3BC;}.ac-ai .st.off i{background:#C9A24A;box-shadow:none;}' +
    '.ac-ai .msg{position:relative;border-radius:16px 16px 16px 4px;padding:11px 13px;background:rgba(10,70,52,.7);border:1px solid rgba(150,255,214,.3);color:#F6FFFA;font-size:13.5px;line-height:1.5;}' +
    '.ac-ai .msg p{margin:0 0 6px;}.ac-ai .msg p:last-child{margin:0;}' +
    '.ac-ai .ask{align-self:stretch;border:0;border-radius:999px;padding:11px 16px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;background:linear-gradient(180deg,#FFD978,#E3A62A);color:#2E1C00;box-shadow:0 0 16px rgba(245,183,44,.45);}' +
    '.ac-ai .ask:disabled{opacity:.6;cursor:default;}';
  document.head.appendChild(c);
}
var SD_AC_SKY = 'data:image/webp;base64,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';   // the city at dusk, cropped from Björn's own design picture (2026.10.407)
function sdAcctArt(){ return '<img class="art" src="assets/acct-header-city.webp" alt="" draggable="false">'; }   // 2026.10.411: the city buildings from the banner picture (acct-header-art.webp is the calculator picture); 2026.10.409: the calculator, coins and rising chart picture from the mockup (the skyline picture SD_AC_SKY stays here for a switch back)
/* the Needs attention banner: the first item in one line, View details opens every item with its own fix button (wired by the page) */
function sdAcctBannerHtml(Sm){
  sdAcStyle();
  var list = Sm.todo.map(function(x, i){ return { x:x, i:i }; }).filter(function(o){ return o.x.level !== 'ok'; });
  if(!list.length) return '<div class="fx-att ok ac-att"><div class="ic">' + sdFxIcon('ok', 24) + '</div><div class="bd"><div class="k">' + tr('Needs attention') + '</div><div class="t1" style="color:#9FFFCB;">' + esc(tr('Nothing needs your attention. Your books passed every check.')) + '</div></div></div>';
  var lv = { bad:'bad', warn:'warn', info:'info' }, f = list[0].x, h0 = sdAcctHelp(f);
  return '<div class="fx-att ac-att"><div class="ic">' + sdFxIcon('alert', 24) + '</div><div class="bd"><div class="hd"><div class="tx1"><div class="k">' + tr('Needs attention') + ' (' + list.length + ')</div>' +
    '<div class="t1">' + esc(i18nSay(f.text)) + '</div>' + (h0 ? '<div class="s1">' + esc(tr(h0)) + '</div>' : '') + '</div>' +
    '<button type="button" class="vd" id="acVd" aria-expanded="false" aria-controls="acAll">' + tr('View details') + ' →</button></div>' +
    '<div class="all" id="acAll" hidden>' + list.map(function(o){ var x = o.x, help = sdAcctHelp(x);
      return '<div class="it"><span class="dot" style="background:' + SD_COL[lv[x.level] || 'info'] + ';"></span><div class="tx">' + esc(i18nSay(x.text)) + (help ? '<small>' + esc(tr(help)) + '</small>' : '') + '</div>' +
        (x.act && x.label ? '<button data-acsa="' + o.i + '" type="button">' + esc(tr(x.label)) + ' →</button>' : '') + '</div>'; }).join('') + '</div></div></div>';
}
/* a change against the same days of last month, to one decimal place, only against a positive figure */
function sdAcctPct(now, before){ if(!(before > 0)) return null; return Math.round((now - before) * 1000 / before) / 10; }
function sdAcctChange(now, before){
  if(before == null) return '<span class="ch flat">' + esc(tr('nothing last month')) + '</span>';
  var p = sdAcctPct(now, before);
  if(p == null) return '<span class="ch flat">' + esc(before === 0 ? tr('nothing last month') : tr('last month') + ' ' + acctM(before)) + '</span>';
  var cls = p > 0 ? 'up' : p < 0 ? 'down' : 'flat';
  return '<span class="ch ' + cls + '">' + (p > 0 ? '▲ +' : p < 0 ? '▼ ' : '') + p.toFixed(1) + '% <small>' + esc(tr('vs same days last month')) + '</small></span>';
}
/* the figures the page shows, all in cents from the books */
function sdAcctFigures(G, B, vAll){
  var t = todayKey(), first = t.slice(0, 7) + '-01', T = sdTrend();
  var vm = acctView(G, B, first, t), pv = (B.first && T.pto >= B.first) ? acctView(G, B, T.pfrom, T.pto) : null;
  function close(code){ var r = vAll.tb.rows.filter(function(x){ return x.code === code; })[0]; return r ? r.close : 0; }
  return { sales:vm.pl.revenue, net:vm.pl.net, pSales:pv ? pv.pl.revenue : null, pNet:pv ? pv.pl.net : null,
    cash:['1000', '1010', '1020', '1030', '1040'].reduce(function(s, c){ return s + close(c); }, 0), owed:close('1300'), owe:-close('2000'), stock:close('1200') };
}
var SD_AC_ICON = {
  wallet:'<path d="M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-4 1 4"/><circle cx="16.5" cy="14" r="1.3" fill="currentColor"/>',
  up:'<path d="M4 20V14M9 20V10M14 20V12M19 20V6"/><path d="M4 11l5-4 4 3 6-6M15 4h4v4"/>',
  bank:'<path d="M3 10l9-6 9 6z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3c3 .2 5.5 2.5 5.5 5.7"/>',
  bill:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  box:'<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>'
};
function sdAcIcon(k){ return '<svg class="ic" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SD_AC_ICON[k] + '</svg>'; }
function sdAcctBooksHtml(F){
  var tile = function(k, cls, lbl, c, sub, ic){ return '<div class="ac-tile ' + cls + '">' + sdAcIcon(ic) + '<div class="b"><div class="l">' + esc(tr(lbl)) + '</div><div class="v num" data-lcn="a:' + k + '" data-v="' + (c / 100).toFixed(2) + '" data-f="m">' + esc(acctM(c)) + '</div>' + sub + '</div></div>'; };
  var s = function(t){ return '<div class="s">' + esc(tr(t)) + '</div>'; };
  return '<div class="ac-st">' + sdFxIcon('bars', 22) + '<span>' + tr('Your books right now') + '</span></div><div class="ac-bk">' +
    tile('sales', 'fx-g', 'Sales this month', F.sales, sdAcctChange(F.sales, F.pSales), 'wallet') +
    tile('net', F.net < 0 ? 'fx-r' : 'fx-b', F.net < 0 ? 'Loss this month' : 'Profit this month', Math.abs(F.net), sdAcctChange(F.net, F.pNet), 'up') +
    tile('cash', 'fx-y', 'Cash, bank and wallets', F.cash, s('As recorded in Pesa'), 'bank') +
    tile('owed', 'fx-t', 'Customers owe you', F.owed, s('Unpaid credit'), 'people') +
    tile('owe', 'fx-r', 'You owe suppliers', F.owe, s('Unpaid invoices'), 'bill') +
    tile('stock', 'fx-p', 'Stock on hand', F.stock, s('At cost price'), 'box') + '</div>';
}
/* sales and profit for each day (or each month for 1Y), straight from the journals: sales are the credit on the sales accounts, profit is sales less cost of sales, wastage and running costs */
var SD_AC_SALES = {}, SD_AC_COST = {};
ACCT_CHART.forEach(function(a){ if(a.group === 'SALES') SD_AC_SALES[a.code] = 1; else if(a.group === 'COGS' || a.group === 'OPEX') SD_AC_COST[a.code] = 1; });
function sdAcctRange(n){
  var t = todayKey();
  if(n === 365){ var f = dpAddMonths(t.slice(0, 7) + '-01', -11); return { from:f.slice(0, 7) + '-01', to:t, month:true }; }
  return { from:btAddDays(t, -(n - 1)), to:t, month:false };
}
function sdAcctSeries(B, n){
  var R = sdAcctRange(n), rows = [], at = {};
  if(R.month){ var k = R.from.slice(0, 7); for(var i = 0; i < 12; i++){ at[k] = rows.length; rows.push({ day:k, sales:0, profit:0 }); k = dpAddMonths(k + '-01', 1).slice(0, 7); } }
  else for(var d = R.from; d <= R.to; d = btAddDays(d, 1)){ at[d] = rows.length; rows.push({ day:d, sales:0, profit:0 }); }
  B.journals.forEach(function(j){
    if(j.date < R.from || j.date > R.to) return;
    var r = rows[at[R.month ? j.date.slice(0, 7) : j.date]]; if(!r) return;
    j.lines.forEach(function(l){
      if(SD_AC_SALES[l.account]){ r.sales += l.cr - l.dr; r.profit += l.cr - l.dr; }
      else if(SD_AC_COST[l.account]) r.profit -= l.dr - l.cr;
    });
  });
  return { R:R, rows:rows };
}
function sdAcctTrendInner(G, B, n){
  var S = sdAcctSeries(B, n), rows = S.rows, R = S.R, vr = acctView(G, B, R.from, R.to);
  var hi = Math.max.apply(null, rows.map(function(r){ return r.sales; }).concat([0])), lo = Math.min.apply(null, rows.map(function(r){ return r.sales; }).concat([0]));
  var any = rows.some(function(r){ return r.sales !== 0 || r.profit !== 0; });
  var top = hi > 0 ? sdFxNice(hi / 100) * 100 : 100, bot = lo < 0 ? -sdFxNice(-lo / 100) * 100 : 0, span = top - bot;
  var X = function(i){ return rows.length > 1 ? i * 100 / (rows.length - 1) : 50; }, Y = function(v){ return (top - v) * 100 / span; };
  var short = function(c){ return (c < 0 ? '-' : '') + sdFxShort(Math.abs(c) / 100); };
  var line = function(k){ return rows.map(function(r, i){ return (i ? 'L' : 'M') + X(i).toFixed(2) + ',' + Y(r[k]).toFixed(2); }).join(' '); };
  var key = 'a:tr:' + n, h = '<div class="fx-plot">';
  (bot < 0 ? [top, 0, bot] : [top, top / 2, 0]).forEach(function(v){ h += '<div class="gl" style="top:' + Y(v).toFixed(2) + '%;"></div>' + (any ? '<div class="yl" style="top:' + Y(v).toFixed(2) + '%;">' + esc(short(v)) + '</div>' : ''); });
  if(any){
    h += '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="acTrA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3BF0A0" stop-opacity=".35"/><stop offset="1" stop-color="#3BF0A0" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="acTrClip"><rect data-lcr="' + key + '" data-w="104" x="-2" y="-4" width="104" height="108"/></clipPath></defs><g clip-path="url(#acTrClip)">' +
      '<path d="' + line('sales') + ' L100,' + Y(0).toFixed(2) + ' L0,' + Y(0).toFixed(2) + ' Z" fill="url(#acTrA)"/>' +
      '<path d="' + line('sales') + '" fill="none" stroke="#3BF0A0" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></g></svg>';
    var pk = 0; rows.forEach(function(r, i){ if(r.sales > rows[pk].sales) pk = i; });
    var fade = function(i){ return ' data-lcf="' + key + '" data-d="' + Math.round(150 + X(i) * 7) + '"'; };
    if(rows.length <= 31) rows.forEach(function(r, i){ if(i !== pk) h += '<span class="pt"' + fade(i) + ' style="left:' + X(i) + '%;top:' + Y(r.sales) + '%;"></span>'; });
    if(rows[pk].sales > 0) h += '<span class="pt pk"' + fade(pk) + ' style="left:' + X(pk) + '%;top:' + Y(rows[pk].sales) + '%;"></span><span class="bub" data-lcf="' + key + '" data-d="900" style="left:' + Math.max(12, Math.min(88, X(pk))) + '%;top:' + Y(rows[pk].sales) + '%;">' + esc(acctM(rows[pk].sales)) + '</span>';
    var hw = 100 / rows.length;
    rows.forEach(function(r, i){
      var lbl = R.month ? new Date(r.day + '-15T12:00:00').toLocaleDateString(uiLocale(), { month:'long', year:'numeric' }) : new Date(r.day + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'short', day:'numeric', month:'short' });
      h += '<span class="lc-hit" data-tip="' + esc(lbl + ': ' + tr('Sales') + ' ' + acctM(r.sales) + ' · ' + tr(r.profit < 0 ? 'Loss' : 'Profit') + ' ' + acctM(Math.abs(r.profit))) + '" data-tipy="' + Y(r.sales).toFixed(1) + '" style="position:absolute;top:0;bottom:0;left:' + Math.max(0, X(i) - hw / 2).toFixed(2) + '%;width:' + hw.toFixed(2) + '%;cursor:pointer;"></span>';
    });
  } else h += '<div class="none">' + esc(tr('No sales or costs in the books for these dates.')) + '</div>';
  h += '</div><div class="fx-xl">';
  var every = R.month ? 2 : n <= 7 ? 1 : n <= 30 ? 5 : 15;
  rows.forEach(function(r, i){
    if((rows.length - 1 - i) % every) return;
    var lbl = R.month ? new Date(r.day + '-15T12:00:00').toLocaleDateString(uiLocale(), { month:'short' }) : (function(d){ return n <= 7 ? d.toLocaleDateString(uiLocale(), { weekday:'short' }) + ' ' + d.getDate() : d.getDate() + ' ' + d.toLocaleDateString(uiLocale(), { month:'short' }); })(new Date(r.day + 'T12:00:00'));
    h += '<span class="' + (i === 0 ? 'f' : i === rows.length - 1 ? 'l' : '') + '" style="left:' + X(i) + '%;">' + esc(lbl) + '</span>';
  });
  return h + '</div><div class="fx-leg"><span class="ln-s"></span>' + tr('Sales') + ' <b class="num" data-lcn="a:trs" data-v="' + (vr.pl.revenue / 100).toFixed(2) + '" data-f="m">' + esc(acctM(vr.pl.revenue)) + '</b> · ' + tr(vr.pl.net < 0 ? 'Loss' : 'Profit') +
    ' <b class="num" data-lcn="a:trp" data-v="' + (Math.abs(vr.pl.net) / 100).toFixed(2) + '" data-f="m">' + esc(acctM(Math.abs(vr.pl.net))) + '</b><br>' + esc(tr('Sales without VAT, from the books. Tap a day for its sales and profit.')) + '</div>';
}
function sdAcctTrendSub(n){ return n === 365 ? tr('Sales, last 12 months') : tr('Sales, last') + ' ' + n + ' ' + tr('days'); }
function sdAcctTrendHtml(G, B, n){
  return '<div class="fx-card ac-tr"><div class="fx-sec">' + sdFxIcon('trend', 28) + '<div class="t"><b>' + tr('Money trends') + '</b><i id="acTrSub">' + esc(sdAcctTrendSub(n)) + '</i></div>' +
    '<div class="fx-tabs" role="group" aria-label="' + esc(tr('Choose the period')) + '">' + [[7, '7D'], [30, '30D'], [90, '90D'], [365, '1Y']].map(function(d){ return '<button type="button" data-actr="' + d[0] + '" aria-pressed="' + (d[0] === n) + '" class="' + (d[0] === n ? 'on' : '') + '">' + d[1] + '</button>'; }).join('') + '</div></div>' +
    '<div id="acTr">' + sdAcctTrendInner(G, B, n) + '</div></div>';
}
/* the Pesa AI Accountant panel: Blaze answers, and its first words come from the figures on this page */
function sdAcctAiState(){
  if(typeof agentOn === 'function' && !agentOn()) return { t:'Paused', on:false };
  if(typeof agentOnline === 'function' && !agentOnline()) return { t:'Offline', on:false };
  return { t:'Online', on:true };
}
function sdAcctAiMsg(Sm, F){
  var list = Sm.todo.filter(function(x){ return x.level !== 'ok'; }), out = [], p = sdAcctPct(F.net, F.pNet);
  out.push(list.length ? list.length + ' ' + tr(list.length === 1 ? 'thing in your books needs a look.' : 'things in your books need a look.') + ' ' + tr('Tap View details above.') : tr('Your books are in good shape. They passed every check.'));
  if(F.sales <= 0) out.push(tr('No sales are in the books for this month yet.'));
  else if(F.net < 0) out.push(tr('Costs are') + ' ' + acctM(-F.net) + ' ' + tr('more than sales so far this month.'));
  else if(p != null) out.push(tr('Your profit is') + ' ' + (p >= 0 ? tr('up by') : tr('down by')) + ' ' + Math.abs(p).toFixed(1) + '% ' + tr('on the same days last month.'));
  else out.push(tr('Your profit this month so far is') + ' ' + acctM(F.net) + '.');
  return out;
}
function sdAcctAiHtml(Sm, F){
  var st = sdAcctAiState(), icon = typeof AGENT_ICON !== 'undefined' && AGENT_ICON ? '<img src="' + AGENT_ICON + '" alt="" draggable="false">' : sdFxIcon('trend', 40);
  return '<div class="fx-card ac-ai"><div class="top"><svg class="ic" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.3L20 10l-5.8 1.7L12 18l-2.2-6.3L4 10l5.8-1.7z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>' +
    '<div class="nm">' + tr('Pesa AI Accountant') + '</div><div class="st' + (st.on ? '' : ' off') + '"><i></i>' + tr(st.t) + '</div></div>' +
    '<div class="body"><div class="bot">' + icon + '</div><div class="rt"><div class="msg">' + sdAcctAiMsg(Sm, F).map(function(x){ return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' +
    '<button type="button" class="ask" id="acAsk">' + tr('Ask a question') + ' →</button></div></div><div class="by">' + tr('Blaze answers your questions here.') + '</div></div>';
}
/* the whole middle of the page (under the five tiles) */
function sdAcctDashHtml(Sm, G, B, vAll){
  sdAcStyle();
  var F = sdAcctFigures(G, B, vAll), n = (typeof DP !== 'undefined' && DP.acTr) || 7;
  return sdAcctBooksHtml(F) + '<div class="ac-dg">' + sdAcctTrendHtml(G, B, n) + sdAcctAiHtml(Sm, F) + '</div>' + sdAcctAfterHtml(G, B, true);
}
function sdAcctDashWire(ov, G, B){
  var box = ov.querySelector('#acSmart'); if(!box) return;
  ov.querySelectorAll('[data-actr]').forEach(function(b){ b.addEventListener('click', function(){
    var n = +b.getAttribute('data-actr'); if(typeof DP !== 'undefined') DP.acTr = n;
    ov.querySelectorAll('[data-actr]').forEach(function(x){ var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    var t = ov.querySelector('#acTr'); if(t) t.innerHTML = sdAcctTrendInner(G, B, n);
    var s = ov.querySelector('#acTrSub'); if(s) s.textContent = sdAcctTrendSub(n);
    if(typeof lcRun === 'function') lcRun(box);
  }); });
  var ask = ov.querySelector('#acAsk');
  if(ask){
    if(typeof openAgentSheet !== 'function') ask.disabled = true;
    else ask.addEventListener('click', function(){ openAgentSheet(); setTimeout(function(){ var q = document.getElementById('agQ'); if(q) q.focus(); }, 120); });
  }
  var vd = ov.querySelector('#acVd');
  if(vd) vd.addEventListener('click', function(){ var a = ov.querySelector('#acAll'); if(!a) return; a.hidden = !a.hidden; vd.setAttribute('aria-expanded', String(!a.hidden)); vd.textContent = tr(a.hidden ? 'View details' : 'Hide details') + ' →'; });
  if(typeof lcForget === 'function') lcForget('a:');
  if(typeof lcRun === 'function') lcRun(ov);
  if(typeof lcTipWire === 'function') lcTipWire(ov.querySelector('#acTr'));
}

/* ================================ BLAZE: HR AGENT ================================ */
function sdUserIn(text){
  var q = paLow(text), best = null;
  dpStaff().forEach(function(u){
    var n = paLow(u.name), f = n.split(' ')[0];
    if(n.length > 1 && q.indexOf(n) > -1 && (!best || n.length > best.l)) best = { u:u, l:n.length };
    else if(!best && f.length > 1 && new RegExp('\\b' + f.replace(/[^\w]/g, '') + '\\b').test(q)) best = { u:u, l:f.length };
  });
  return best ? best.u : null;
}
function sdListLines(items){ return items.slice(0, 8).map(function(x){ return x.text + (x.sub ? '. ' + tr(x.sub) : ''); }); }
function sdHrAgentAct(text, q){
  q = q || paLow(text).replace(/[?!.]+$/, '');
  if(!dpCanHr()) return null;
  var a = paAgent('hr'); if(!a) return null;
  var m;
  if(/^(?:who(?:'s| is| are| was)?|show(?: me)?|list)\s+(?:is\s+|are\s+)?(?:late|not (?:yet )?clocked in|missing|absent)(?: today| this morning)?$|^(?:anyone|anybody) late(?: today)?$/.test(q)){
    var at = sdAttendance();
    if(!at.withTime) return { agent:a, text:a.name + ': ' + tr('nobody has a usual start time on their profile yet, so I cannot tell who is late. Add one under HR, Employees.') };
    var lines = at.late.map(function(x){ return x.u.name + ': ' + tr('clocked in') + ' ' + fmtClock(x.at) + ', ' + x.mins + ' ' + tr('minutes late'); })
      .concat(at.missing.map(function(x){ return x.u.name + ': ' + tr('not clocked in yet, starts at') + ' ' + x.start; }));
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (lines.length ? lines.length + ' ' + tr('late or not in yet today.') : tr('nobody is late today. Everyone with a start time has clocked in, or is not due yet.')), lines:lines };
  }
  if(/^who(?:'s| is| are)? (?:on shift|working|clocked in|in)(?: now| right now| today)?$/.test(q)){
    var on = (State.clockLogs || []).filter(function(l){ return !l.outAt && Date.now() - new Date(l.inAt) < 16 * 3600000; });
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (on.length ? on.length + ' ' + tr('on shift now.') : tr('nobody is clocked in right now.')), lines:on.map(function(l){ return (l.userName || '') + ': ' + tr('since') + ' ' + fmtClock(l.inAt) + ' (' + fmtHM(clockMs(l)) + ')'; }) };
  }
  if((m = q.match(/^who(?:'s| is| are)? (?:on leave|off)(?: (today|this week|next week))?$/))){
    var t = todayKey(), from = m[1] === 'next week' ? btAddDays(t, 7) : t, to = m[1] === 'this week' ? btAddDays(t, 6) : m[1] === 'next week' ? btAddDays(t, 13) : t;
    var lv = (State.hrLeave || []).filter(function(l){ return l.status === 'approved' && l.from <= to && l.to >= from; });
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (lv.length ? lv.length + ' ' + tr('on leave') + ' ' + tr(m[1] || 'today') + '.' : tr('nobody is on approved leave') + ' ' + tr(m[1] || 'today') + '.'), lines:lv.map(function(l){ return l.userName + ': ' + tr(DP_LEAVE_TYPES[l.type] || l.type) + ', ' + l.from + (l.to !== l.from ? ' ' + tr('to') + ' ' + l.to : ''); }) };
  }
  if((m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(approve|accept|decline|reject|refuse)\s+(?:the\s+)?(?:leave\s+(?:request\s+)?(?:for|of|from)\s+(.+)|(.+?)(?:'s|s'|’s)?\s+leave(?:\s+request)?)$/i))){
    var dec = /approve|accept/i.test(m[1]) ? 'approved' : 'declined', who = m[2] || m[3], u = sdUserIn(who);
    if(!u) return { agent:a, text:a.name + ': ' + tr('I could not find a staff member called') + ' ' + paNice(who) + '.' };
    var pl = dpPendingLeave().filter(function(l){ return l.userId === u.id; }).sort(function(x, y){ return String(x.requestedAt || x.from).localeCompare(String(y.requestedAt || y.from)); });
    if(!pl.length) return { agent:a, text:a.name + ': ' + u.name + ' ' + tr('has no leave request waiting.') };
    var l = pl[0], own = State.session && l.userId === State.session.userId;
    if(own && !isOwner()) return { agent:a, text:a.name + ': ' + tr('the owner decides your own leave request.') };
    var lines2 = [tr(DP_LEAVE_TYPES[l.type] || l.type) + ', ' + l.from + (l.to !== l.from ? ' ' + tr('to') + ' ' + l.to : '') + ', ' + l.days + ' ' + tr('working days')].concat(l.reason ? [tr('Reason') + ': ' + l.reason] : []).concat(pl.length > 1 ? [u.name + ' ' + tr('has') + ' ' + pl.length + ' ' + tr('requests waiting. This is the oldest one.')] : []);
    if(dec === 'approved'){ var b = dpLeaveBalance(u, l.type, +l.from.slice(0, 4)); if(b.left != null) lines2.push(tr('Days left after this') + ': ' + (b.left) + ' ' + tr('of') + ' ' + b.entitled); }
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (dec === 'approved' ? tr('approve') : tr('decline')) + ' ' + u.name + '\u2019s ' + tr('leave') + '? ' + tr('Nothing changes until you tap') + ' ' + tr(dec === 'approved' ? 'Approve leave' : 'Decline leave') + '. ' + u.name + ' ' + tr('gets a message with the decision.'), lines:lines2,
      confirmLabel:dec === 'approved' ? 'Approve leave' : 'Decline leave', confirm:function(){ return dpDecideLeave(l.id, dec, '') ? u.name + '\u2019s ' + tr('leave is') + ' ' + tr(dec) + '.' : tr('That request was already decided, so nothing changed.'); } };
  }
  if((m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?clock\s+(.+?)\s+out$|^(?:please\s+)?clock\s+out\s+(.+)$/i))){
    if(!tmManager()) return { agent:a, text:a.name + ': ' + tr('only the owner or a manager can clock someone out.') };
    var cu = sdUserIn(m[1] || m[2]); if(!cu) return { agent:a, text:a.name + ': ' + tr('I could not find a staff member called') + ' ' + paNice(m[1] || m[2]) + '.' };
    var ol = clockOpenLog(cu.id); if(!ol) return { agent:a, text:a.name + ': ' + cu.name + ' ' + tr('is not clocked in.') };
    return { agent:a, page:'dept-hr', text:a.name + ': ' + tr('clock out') + ' ' + cu.name + '? ' + tr('On shift since') + ' ' + fmtClock(ol.inAt) + ' (' + fmtHM(clockMs(ol)) + ').', confirmLabel:'Clock out', confirm:function(){ clockOut(cu, true); return cu.name + ' ' + tr('is clocked out.'); } };
  }
  if(/^(?:what|anything)(?: else)? (?:needs?|need) (?:my |our )?attention(?: (?:in|for) (?:hr|staff|the team))?$|^(?:hr|staff) (?:to ?do|checklist|attention)$|^what (?:needs|should) (?:hr|i) (?:do|check)(?: (?:in|for) hr)?(?: today)?$|^(?:show )?hr (?:alerts|warnings)$/.test(q) && (/hr|staff|team/.test(q) || (paHere().agent || {}).id === 'hr')){
    var it = sdHrAttention();
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (it.length ? it.length + ' ' + tr('things need attention in HR.') : tr('nothing in HR needs you right now.')), lines:sdListLines(it) };
  }
  if(/^(?:when(?:'s| is) (?:the )?(?:next )?pay ?day|(?:next|show(?: me)?(?: the)?) pay ?day|payroll countdown|how (?:long|many days) (?:until|till|to) pay ?day)$/.test(q)){
    var P = sdPayInfo();
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (P.days === 0 ? tr('pay day is today') : tr('pay day is in') + ' ' + sdDays(P.days)) + ', ' + fmtDateNice(P.payDay + 'T00:00:00') + '.' + (P.set ? '' : ' ' + tr('That is the last day of the month. The owner can set another pay day in HR settings.')), lines:sdListLines(P.warn) };
  }
  if((m = q.match(/^(?:what(?:'s| is) (?:the )?|show (?:me )?(?:the )?)?leave balances? (?:for|of) (.+)$|^how (?:many|much) leave (?:days )?(?:does|has) (.+?) (?:have|got)(?: left)?$/))){
    var bu = sdUserIn(m[1] || m[2]); if(!bu) return { agent:a, text:a.name + ': ' + tr('I could not find a staff member called') + ' ' + paNice(m[1] || m[2]) + '.' };
    var yr = new Date().getFullYear();
    return { agent:a, page:'dept-hr', text:a.name + ': ' + tr('leave left for') + ' ' + bu.name + ' ' + tr('in') + ' ' + yr + '.', lines:['annual', 'sick', 'family'].map(function(k){ var b = dpLeaveBalance(bu, k, yr); return tr(DP_LEAVE_TYPES[k]) + ': ' + b.left + ' ' + tr('of') + ' ' + b.entitled + (b.pending ? ' (' + b.pending + ' ' + tr('waiting for a decision') + ')' : ''); }) };
  }
  if(/^what(?:'s| is) coming up (?:in|for) (?:hr|staff|the team)$|^(?:hr|staff) coming up$/.test(q)){
    var c = sdHrComing();
    return { agent:a, page:'dept-hr', text:a.name + ': ' + (c.length ? c.length + ' ' + tr('things in the next 14 days.') : tr('nothing in the next 14 days.')), lines:c.map(function(r){ return r.when + ': ' + r.text; }) };
  }
  return null;
}

/* ================================ BLAZE: FINANCE AGENT ================================ */
function sdFinAgentAct(text, q){
  q = q || paLow(text).replace(/[?!.]+$/, '');
  if(!(dpCanFin() || dpCanAcct())) return null;
  var a = paAgent('finance'); if(!a) return null;
  var m;
  if(/^(?:what|anything)(?: else)? (?:needs?|need) (?:my |our )?attention (?:in|for|with) (?:finance|the books|my books|accounting|the accounts|money|my money)$|^(?:finance|money|accounting|books) (?:to ?do|checklist|attention|alerts|warnings)$/.test(q)
    || (/^(?:what|anything)(?: else)? (?:needs?|need) (?:my |our )?attention$/.test(q) && (paHere().agent || {}).id === 'finance')){
    var it = sdFinAttention();
    return { agent:a, page:'dept-fin', text:a.name + ': ' + (it.length ? it.length + ' ' + tr('things need attention in your money.') : tr('nothing in your money needs you right now.')), lines:sdListLines(it) };
  }
  if((m = q.match(/^(?:(?:show|tell|give)(?: me)? |what(?:'s| is| was) )?(?:my |our |the )?(?:net )?profit(?: so far)?(?: for)? (today|this week|this month|last month|this year)$/))){
    var t = todayKey(), from = t, to = t, lbl = m[1];
    if(lbl === 'this week'){ var wd = (new Date().getDay() + 6) % 7; from = btAddDays(t, -wd); }
    else if(lbl === 'this month') from = t.slice(0, 7) + '-01';
    else if(lbl === 'last month'){ from = dpAddMonths(t, -1); to = dpMonthEnd(from); }
    else if(lbl === 'this year') from = t.slice(0, 4) + '-01-01';
    var f = dpFinSummary(from, to);
    var lines = [tr(f.vat ? 'Sales, excluding VAT' : 'Sales') + ': ' + fmtMoney(f.revenue), tr(f.wastage ? 'Cost of sales' : 'Cost of what you sold') + ': ' + fmtMoney(f.cost), tr('Gross profit') + ': ' + fmtMoney(f.gross), tr('Running costs') + ': ' + fmtMoney(f.expenses), (f.net < 0 ? tr('Loss') : tr('Net profit')) + ': ' + fmtMoney(Math.abs(f.net))];
    if(lbl === 'this month'){ var T = sdTrend(); lines.push(tr('Same days last month') + ': ' + (T.prev.net < 0 ? tr('a loss of') + ' ' + fmtMoney(-T.prev.net) : fmtMoney(T.prev.net)) + (sdPct(T.cur.net, T.prev.net) != null ? ' (' + (sdPct(T.cur.net, T.prev.net) > 0 ? '+' : '') + sdPct(T.cur.net, T.prev.net) + '%)' : '')); }
    lines.push(tr('From the sales and expenses recorded in Pesa. Not audited, and tax is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.'));
    return { agent:a, page:'dept-fin', text:a.name + ': ' + (f.net < 0 ? tr('a loss of') : tr('a profit of')) + ' ' + fmtMoney(Math.abs(f.net)) + ' ' + tr(lbl) + '.', lines:lines };
  }
  if(/^(?:what|which) (?:bills|payments|invoices|money) (?:are|is) (?:due|coming up)(?: soon| this week| next)?$|^what(?:'s| is) coming up (?:in|for) (?:finance|the books|accounting|money)$|^(?:finance|money) coming up$|^(?:what is|what's) due (?:soon|this week)$/.test(q)){
    var c = sdFinComing();
    return { agent:a, page:'dept-fin', text:a.name + ': ' + (c.length ? c.length + ' ' + tr('due dates in the next 14 days.') : tr('no due dates in the next 14 days.')), lines:c.map(function(r){ return r.when + ': ' + r.text; }) };
  }
  if(/^(?:please\s+)?(?:close|file|seal)\s+(?:the |this |last |my |our )?(?:month|months|books|month end|finished months)$|^(?:do |run )?(?:the )?month end$/.test(q)){
    if(!acctCanWrite()) return { agent:a, text:a.name + ': ' + tr('only the owner or a manager can file months.') };
    var nf = sdMonthsNotFiled();
    if(!nf.length) return { agent:a, page:'dept-fin', text:a.name + ': ' + tr('every finished month is already filed. This month can be filed after it ends, on the first day of next month.') };
    return { agent:a, page:'dept-fin', text:a.name + ': ' + tr('file') + ' ' + nf.length + ' ' + tr('finished months in Accounting') + ': ' + nf.map(acctLabelOf).join(', ') + '? ' + tr('Filing keeps a sealed copy of each month and changes nothing in your records. Nothing happens until you tap File months.'), lines:[tr('This month stays open until it ends.')],
      confirmLabel:'File months', confirm:function(){ return acctFileMissing('manual').then(function(n){ return n ? n + ' ' + tr('months filed. They are in Accounting, Filed months.') : tr('Every finished month was already filed.'); }); } };
  }
  return null;
}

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
    return '<div class="sd-it"><b class="d" style="background:' + SD_COL[x.level] + ';">' + SD_MARK[x.level] + '</b><div class="tx">' + esc(tr(x.text)) + (x.sub ? '<small>' + esc(tr(x.sub)) + '</small>' : '') + '</div>' +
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
    r.sales = dpFinSummary(r.day, r.day).revenue;
    payStaff().forEach(function(u){ var p = rate[u.id]; if(p.type === 'monthly' && p.rate > 0 && u.role !== 'owner') r.wage += p.rate * 12 / 365; });
    r.hours = Math.round(r.ms / 360000) / 10; r.wage = dpNum(r.wage); r.perHour = r.hours ? dpNum(r.sales / r.hours) : null; r.staff = Object.keys(r.people).length;
  });
  var hours = rows.reduce(function(a, r){ return a + r.hours; }, 0), sales = dpNum(rows.reduce(function(a, r){ return a + r.sales; }, 0)), wage = dpNum(rows.reduce(function(a, r){ return a + r.wage; }, 0));
  var paySet = payStaff().some(function(u){ return u.role !== 'owner' && rate[u.id].rate > 0; });
  var worked = rows.filter(function(r){ return r.hours > 0 && r.perHour != null; }), avg = hours ? sales / hours : 0;
  var slow = worked.length >= 3 ? worked.slice().sort(function(a, b){ return a.perHour - b.perHour; })[0] : null;
  if(slow && !(slow.perHour < avg * 0.6)) slow = null;
  return { rows:rows, hours:Math.round(hours * 10) / 10, sales:sales, wage:wage, pct:sales && paySet ? Math.round(wage * 100 / sales) : null, owner:owner, paySet:paySet, slow:slow };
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
  var hasAny = L.hours > 0 || L.sales > 0;
  var head = L.owner ? (L.paySet ? '<div class="sd-big num">' + (L.pct != null ? L.pct + '%' : tr('No sales yet')) + '</div><div class="sd-sub">' + tr('of sales went to wages in the last 7 days') + ': ' + fmtMoney(L.wage) + ' ' + tr('wages against') + ' ' + fmtMoney(L.sales) + ' ' + tr('sales. Basic pay only, before commission, allowances and tips.') + '</div>'
      : '<div class="sd-sub">' + tr('Set pay rates in Payroll to see wage cost against sales.') + '</div>') : '';
  var tbl = hasAny ? '<div style="overflow-x:auto;margin-top:8px;"><table class="sd-tbl"><tr><th>' + tr('Day') + '</th><th>' + tr('Staff') + '</th><th>' + tr('Hours') + '</th>' + (L.owner && L.paySet ? '<th>' + tr('Wages') + '</th>' : '') + '<th>' + tr('Sales') + '</th><th>' + tr('Sales per hour') + '</th></tr>' +
      L.rows.map(function(r){ var mark = L.slow && L.slow.day === r.day; return '<tr' + (mark ? ' style="color:#c47f00;"' : '') + '><td>' + esc(new Date(r.day + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'short', day:'numeric' })) + '</td><td>' + r.staff + '</td><td>' + r.hours + '</td>' + (L.owner && L.paySet ? '<td>' + fmtMoney(r.wage) + '</td>' : '') + '<td>' + fmtMoney(r.sales) + '</td><td>' + (r.perHour != null ? fmtMoney(r.perHour) : '') + '</td></tr>'; }).join('') + '</table></div>' +
      (L.slow ? '<div class="sd-sub" style="color:#c47f00;">' + esc(tr('Lowest sales for each staff hour') + ': ' + new Date(L.slow.day + 'T12:00:00').toLocaleDateString(uiLocale(), { weekday:'long' }) + ', ' + fmtMoney(L.slow.perHour) + ' ' + tr('an hour') + '. ' + tr('That shift may have had more people than it needed.')) + '</div>' : '')
    : '<div class="sd-sub">' + tr('No clock ins or sales in the last 7 days yet.') + '</div>';
  return '<div class="section-title">' + tr(L.owner ? 'Labour cost and sales' : 'Staff hours and sales') + '</div><div class="tillcard">' + head + tbl + '</div>';
}
/* the smart part of the HR dashboard, placed above Today */
function sdHrDashHtml(){
  var items = sdHrAttention(), P = sdPayInfo();
  return { html:sdBoxHtml('Needs attention', items, 'data-sdhr', 'Nothing needs you right now.') + sdPayHtml(P), after:sdLabourHtml(sdLabour(7)) + sdRowsHtml('Coming up, next 14 days', sdHrComing(), 'Nothing in the next 14 days.'), items:items, pay:P };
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
    line('Sales', T.cur.revenue, T.prev.revenue, true) + line('Gross profit', T.cur.gross, T.prev.gross, true) + line('Expenses', T.cur.expenses, T.prev.expenses, false) + line('Net profit', T.cur.net, T.prev.net, true) +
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
  return { html:sdBoxHtml('Needs attention', items, 'data-sdfin', 'Nothing in your money needs you right now.'), after:sdTrendHtml(sdTrend()) + sdRowsHtml('Coming up, next 14 days', sdFinComing(), 'No due dates in the next 14 days.'), items:items };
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

/* ================================ ACCOUNTING ================================ */
/* the top of the Accounting page: every "to review" item in words, each with its own fix button (wired by the page), then coming up and trends */
function sdAcctTopHtml(Sm){
  sdStyle();
  var list = Sm.todo.map(function(x, i){ return { x:x, i:i }; }).filter(function(o){ return o.x.level !== 'ok'; });
  var lv = { bad:'bad', warn:'warn', info:'info' };
  var box = !list.length ? '<div class="sd-box ok"><div class="sd-it"><b class="d" style="background:var(--success);">✓</b><div class="tx">' + tr('Nothing needs your attention. Your books passed every check.') + '</div></div></div>' :
    '<div class="sd-box">' + list.map(function(o){ var x = o.x, help = sdAcctHelp(x);
      return '<div class="sd-it"><b class="d" style="background:' + SD_COL[lv[x.level] || 'info'] + ';">' + SD_MARK[lv[x.level] || 'info'] + '</b><div class="tx">' + esc(tr(x.text)) + (help ? '<small>' + esc(tr(help)) + '</small>' : '') + '</div>' +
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
function sdAcctAfterHtml(G, B){
  var t = todayKey(), first = t.slice(0, 7) + '-01', T = sdTrend();
  var html = '';
  try{
    var vm = acctView(G, B, first, t), pv = (B.first && T.pto >= B.first) ? acctView(G, B, T.pfrom, T.pto) : null;
    var row = function(lbl, a, b, goodUp){ var p = b == null ? null : sdPct(a, b), cls = b == null || a === b ? '' : ((a > b) === goodUp ? 'sd-up' : 'sd-down');
      return '<div class="sd-row"><span>' + tr(lbl) + '</span><span class="w"><b class="num">' + acctM(a) + '</b> · <span class="' + cls + '">' + (b == null ? tr('nothing last month') : sdVs(p, b, acctM)) + '</span></span></div>'; };
    html += '<div class="section-title"><span>' + tr('Money trends') + '</span></div><div class="tillcard"><div class="sd-sub" style="margin:0 0 4px;">' + tr('This month so far, against the same days of last month. Without VAT.') + '</div>' +
      row('Sales', vm.pl.revenue, pv ? pv.pl.revenue : null, true) + row('Gross profit', vm.pl.grossProfit, pv ? pv.pl.grossProfit : null, true) + row('Running costs', vm.pl.opex, pv ? pv.pl.opex : null, false) + row('Profit', vm.pl.net, pv ? pv.pl.net : null, true) + '</div>';
  }catch(e){}
  var rows = sdFinComing();
  html += '<div class="section-title"><span>' + tr('Coming up, next 14 days') + '</span></div><div class="tillcard">' + (rows.length ? rows.map(function(r){ return '<div class="sd-row"><span>' + esc(r.text) + '</span><span class="w">' + esc(r.when) + '</span></div>'; }).join('') : '<div class="sd-row"><span style="color:var(--text-muted);">' + tr('No due dates in the next 14 days.') + '</span></div>') + '</div>';
  return html;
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
    var lines = [tr('Sales') + ': ' + fmtMoney(f.revenue), tr('Cost of what you sold') + ': ' + fmtMoney(f.cost), tr('Gross profit') + ': ' + fmtMoney(f.gross), tr('Expenses') + ': ' + fmtMoney(f.expenses), (f.net < 0 ? tr('Loss') : tr('Net profit')) + ': ' + fmtMoney(Math.abs(f.net))];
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

/* ================================ PESA AUTO (2026-12-19) ================================
 * More of the shop runs by itself. Pesa now notices these jobs and gets them ready; anything that records money, puts an
 * amount on a customer's account or sends a message still waits for the owner's Confirm tap.
 *
 * 1. Repeating expenses: an expense ticked "Repeats every month" (rent, salaries, internet) comes back on the same day each
 *    month. The Pesa AI Assistant tells the owner, it shows in the Alert centre and Needs attention, and one tap records it
 *    (the amount can be changed first, for bills that change). VAT is not copied: enter it from that month's tax invoice.
 * 2. Invoices on credit go on the customer's account: when an invoice is issued on credit, Blaze offers to put it on the
 *    customer's account, so it shows in what they owe and in the books (debtors, sales and VAT). Older credit invoices are
 *    listed so the owner can choose which to add (not the ones already added by hand).
 * 3. Payment reminders are written once a week for customers who have not paid for 30 days or more. The owner reads each one
 *    and sends it in WhatsApp; nothing is sent for them.
 * 4. Month end check: in the last three days of the month Pesa lists what to finish before the month is filed (open tills,
 *    orders with no supplier invoice, credit invoices not on account, repeating expenses, the pay run, deductions held back,
 *    sales with no cost price, the stock count).
 * 5. Automations: one page (and Blaze: "what do you do automatically") that shows every job Pesa runs by itself.
 * The books side (app.js): invoices put on account post to debtors, sales and VAT; pay runs marked paid post the deductions
 * held back from wages as owed (account 2160) until paid over with the expense category "PAYE and deductions paid".
 * Old records and filed months are read exactly as before.
 */
var AUTO = { started:false, invSeen:{} };
var AUTO_LATE_DAYS = 30;
function autoPad(n){ return String(n).padStart(2, '0'); }
function autoMonthKey(d){ d = d || new Date(); return d.getFullYear() + '-' + autoPad(d.getMonth() + 1); }
function autoDaysIn(y, m){ return new Date(y, m + 1, 0).getDate(); }
function autoWeekKey(d){ d = d ? new Date(d) : new Date(); var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return todayKey(x); }
function autoStaff(){ try{ return !!(State.session && isManagerOrOwner()); }catch(e){ return false; } }
function autoM(x){ return mRound2(Number(x) || 0); }

/* ---- 1. repeating expenses ---- */
function autoRepeatSeries(){
  var by = {};
  (State.expenses || []).forEach(function(e){
    if(!e || !e.id || (e.repeat !== 'monthly' && !e.repeatOf)) return;
    var k = e.repeatOf || e.id;
    (by[k] || (by[k] = [])).push(e);
  });
  return Object.keys(by).map(function(k){
    var list = by[k].slice().sort(function(a, b){ return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    return { id:k, head:list[0], list:list };
  });
}
/** Repeating expenses due this month and not recorded yet (the newest record of each series is from an earlier month). */
function autoRepeatDue(now){
  now = now || new Date();
  var mk = autoMonthKey(now), skip = (State.settings && State.settings.autoRepeatSkip) || {}, out = [];
  autoRepeatSeries().forEach(function(s){
    var h = s.head; if(h.repeat !== 'monthly') return;
    var hd = new Date(h.createdAt); if(isNaN(hd.getTime())) return;
    if(!(autoMonthKey(hd) < mk) || skip[s.id + '|' + mk]) return;
    var want = Math.min(Number(h.repeatDay) || hd.getDate(), autoDaysIn(now.getFullYear(), now.getMonth()));
    if(now.getDate() < want) return;
    out.push({ series:s.id, e:h, due:mk + '-' + autoPad(want) });
  });
  return out.sort(function(a, b){ return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
}
function autoRepeatTotal(list){ return autoM(list.reduce(function(a, x){ return a + (Number(x.e.amount) || 0); }, 0)); }
/** Records repeating expenses. Only called after the owner taps Confirm (on the sheet or in Blaze). */
function autoRecordRepeat(items){
  var n = 0, now = new Date();
  items.forEach(function(it){
    var e = it.e, amt = autoM(it.amount != null ? it.amount : e.amount);
    if(!(amt > 0)) return;
    var data = { category:e.category || 'Other', amount:amt, note:String(e.note || ''), paidFrom:e.paidFrom || 'Bank', ref:'', vat:0,
      repeat:'monthly', repeatDay:Number(e.repeatDay) || new Date(e.createdAt).getDate(), repeatOf:it.series, createdAt:new Date(now.getTime() + n).toISOString() };
    try{ if(data.paidFrom === 'Cash drawer' && State.till && State.till.current) data.tillId = State.till.current.id; }catch(x){}
    refs.expenses.doc().set(data);
    try{ logAudit('create', 'expense', null, 'Repeating expense recorded after Confirm: ' + fmtMoney(amt) + ' (' + data.category + ')'); }catch(x){}
    n++;
  });
  try{ syncNowSafe(); }catch(x){}
  return n;
}
function autoSkipRepeat(items){
  var mk = autoMonthKey(), sk = Object.assign({}, (State.settings && State.settings.autoRepeatSkip) || {});
  items.forEach(function(it){ sk[it.series + '|' + mk] = 1; });
  State.settings = Object.assign({}, State.settings, { autoRepeatSkip:sk });
  try{ refs.settings.set(State.settings); }catch(x){}
}
function autoOpenRepeatSheet(){
  var due = autoRepeatDue();
  if(!due.length){ toast(tr('No repeating expenses are due right now')); return; }
  var html = '<div class="sheet-head"><h2>' + tr('Repeating expenses due') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('These come back every month. Change an amount if the bill is different this month, then tap Record. VAT is not copied: open the expense afterwards to add it from this month\u2019s tax invoice.') + '</div>' +
    '<div class="rowlist">' + due.map(function(x, i){
      return '<div class="row"><input type="checkbox" data-aurep="' + i + '" checked style="width:auto;margin-right:10px;"><div class="main"><div class="title">' + esc(x.e.category || 'Expense') + (x.e.note ? ' \u00b7 ' + esc(x.e.note) : '') + '</div>' +
        '<div class="sub">' + tr('Due') + ' ' + esc(fmtDay(x.due + 'T12:00:00')) + ' \u00b7 ' + esc(tr('Paid from')) + ' ' + esc(x.e.paidFrom || 'Bank') + '</div></div>' +
        '<div class="trail"><input data-auamt="' + i + '" type="number" inputmode="decimal" step="0.01" value="' + autoM(x.e.amount) + '" style="width:110px;text-align:right;"></div></div>';
    }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="auRepRec" type="button">' + tr('Record the ticked expenses') + '</button></div>' +
    '<div class="actions" style="margin-top:8px;"><button class="btn btn-ghost btn-block" id="auRepSkip" type="button">' + tr('Skip the ticked ones this month') + '</button><button class="btn btn-ghost btn-block" id="auRepX" type="button">' + tr('Later') + '</button></div>';
  var ov = openSheet(html);
  function picked(){
    var out = [];
    ov.querySelectorAll('[data-aurep]').forEach(function(b){ if(!b.checked) return; var i = +b.getAttribute('data-aurep'), a = ov.querySelector('[data-auamt="' + i + '"]'); out.push(Object.assign({}, due[i], { amount:a ? parseFloat(a.value) : due[i].e.amount })); });
    return out;
  }
  ov.querySelector('#auRepX').addEventListener('click', closeModal);
  ov.querySelector('#auRepRec').addEventListener('click', function(){
    var p = picked(); if(!p.length){ toast(tr('Tick at least one expense')); return; }
    var tot = autoM(p.reduce(function(a, x){ return a + (Number(x.amount) || 0); }, 0));
    confirmSheet(tr('Record') + ' ' + p.length + ' ' + tr(p.length === 1 ? 'expense' : 'expenses') + '?', tr('Total') + ' ' + fmtMoney(tot) + '. ' + tr('They are added to Expenses with today\u2019s date.'), tr('Record'), function(){
      var n = autoRecordRepeat(p); toast(n + ' ' + tr(n === 1 ? 'expense recorded' : 'expenses recorded'));
    }, false);
  });
  ov.querySelector('#auRepSkip').addEventListener('click', function(){
    var p = picked(); if(!p.length){ toast(tr('Tick at least one expense')); return; }
    autoSkipRepeat(p); closeModal(); toast(tr('Skipped for this month'));
  });
}

/* ---- 2. invoices on credit, put on the customer's account ---- */
function autoInvCustomer(inv){
  var cs = State.customers || [];
  if(inv.customerId){ var c = cs.find(function(x){ return x.id === inv.customerId; }); if(c) return c; }
  var nm = String(inv.billToName || '').trim().toLowerCase(); if(!nm) return null;
  var m = cs.filter(function(x){ return String(x.name || '').trim().toLowerCase() === nm; });
  return m.length === 1 ? m[0] : null;
}
function autoInvTax(inv){
  var dk = taxDayOf(inv.dateStr || inv.at || inv.createdAt);
  var items = (inv.items || []).map(function(it){ return { desc:it.desc || '', name:it.desc || '', qty:Number(it.qty) || 0, unitPrice:Number(it.unitPrice) || 0 }; });
  var sn = taxSnap(taxFromItems(items, dk));
  return { amount:autoM(sn.total), tax:{ registered:!!sn.registered, rate:sn.rate, stdNet:sn.stdNet, vat:sn.vat, zero:sn.zero, exempt:sn.exempt, non:sn.non, total:sn.total } };
}
/** Invoices issued on credit that are not on any customer's account yet (newest first). */
function autoInvNotOnAccount(){
  return (State.invoices || []).filter(function(i){
    return i && i.type === 'invoice' && i.payMethod === 'credit' && !i.onAccountAt && !i.onAccountSkip && i.status !== 'void' && i.status !== 'cancelled' && draftTotal(i) > 0;
  }).sort(function(a, b){ return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
}
/** Puts one invoice on the customer's account. Only called after the owner taps Confirm. */
function autoPutOnAccount(inv, c){
  if(!inv || !c || inv.onAccountAt) return false;
  var t = autoInvTax(inv), amt = t.amount; if(!(amt > 0)) return false;
  var now = new Date().toISOString(), nb = autoM((Number(c.balance) || 0) + amt);
  refs.customers.doc(c.id).collection('ledger').add({ type:'charge', kind:'invoice', amount:amt, note:'Invoice ' + (inv.number || ''), invoiceId:inv.id, invoiceNo:inv.number || '', tax:t.tax,
    items:(inv.items || []).map(function(it){ var q = Number(it.qty) || 0, u = Number(it.unitPrice) || 0; return { name:it.desc || '', qty:q, unitPrice:u, lineTotal:autoM(q * u) }; }), createdAt:now, balanceAfter:nb });
  refs.customers.doc(c.id).update({ balance:nb });
  c.balance = nb;
  refs.invoices.doc(inv.id).update({ onAccountAt:now, onAccountCustomerId:c.id, onAccountAmount:amt });
  inv.onAccountAt = now;
  try{ logAudit('create', 'credit', c.id, 'Invoice ' + (inv.number || '') + ' put on the account of ' + c.name + ', ' + fmtMoney(amt) + ' (after Confirm)'); }catch(x){}
  try{ syncNowSafe(); }catch(x){}
  return true;
}
function autoOpenInvSheet(){
  var list = autoInvNotOnAccount();
  if(!list.length){ toast(tr('Every credit invoice is already on a customer\u2019s account')); return; }
  var fresh = Date.now() - 3 * 86400000;
  var html = '<div class="sheet-head"><h2>' + tr('Credit invoices not on an account') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Putting an invoice on the customer\u2019s account adds it to what they owe and to the books (customers owing, sales and VAT), dated today. Do not tick an invoice you already added to their account by hand.') + '</div>' +
    '<div class="rowlist">' + list.slice(0, 40).map(function(inv, i){
      var c = autoInvCustomer(inv), amt = autoInvTax(inv).amount, ok = !!c, on = ok && new Date(inv.createdAt || 0).getTime() >= fresh;
      return '<div class="row"><input type="checkbox" data-auinv="' + i + '"' + (on ? ' checked' : '') + (ok ? '' : ' disabled') + ' style="width:auto;margin-right:10px;"><div class="main"><div class="title">' + esc(inv.number || '') + ' \u00b7 ' + esc(inv.billToName || '') + '</div>' +
        '<div class="sub">' + esc(fmtDay(inv.createdAt || inv.dateStr)) + (ok ? '' : ' \u00b7 ' + esc(tr('No saved customer with this name. Add them in Credit first.'))) + '</div></div><div class="trail num">' + fmtMoney(amt) + '</div></div>';
    }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="auInvGo" type="button">' + tr('Put the ticked invoices on account') + '</button></div>' +
    '<div class="actions" style="margin-top:8px;"><button class="btn btn-ghost btn-block" id="auInvSkip" type="button">' + tr('Not needed for the ticked ones') + '</button><button class="btn btn-ghost btn-block" id="auInvX" type="button">' + tr('Later') + '</button></div>';
  var ov = openSheet(html);
  function picked(){ var out = []; ov.querySelectorAll('[data-auinv]').forEach(function(b){ if(b.checked) out.push(list[+b.getAttribute('data-auinv')]); }); return out; }
  ov.querySelector('#auInvX').addEventListener('click', closeModal);
  ov.querySelector('#auInvGo').addEventListener('click', function(){
    var p = picked(); if(!p.length){ toast(tr('Tick at least one invoice')); return; }
    var tot = autoM(p.reduce(function(a, inv){ return a + autoInvTax(inv).amount; }, 0));
    confirmSheet(tr('Put') + ' ' + p.length + ' ' + tr(p.length === 1 ? 'invoice' : 'invoices') + ' ' + tr('on account?'), fmtMoney(tot) + ' ' + tr('is added to what the customers owe.'), tr('Put on account'), function(){
      var n = 0; p.forEach(function(inv){ if(autoPutOnAccount(inv, autoInvCustomer(inv))) n++; });
      toast(n + ' ' + tr(n === 1 ? 'invoice put on account' : 'invoices put on account'));
    }, false);
  });
  ov.querySelector('#auInvSkip').addEventListener('click', function(){
    var p = picked(); if(!p.length){ toast(tr('Tick at least one invoice')); return; }
    p.forEach(function(inv){ try{ refs.invoices.doc(inv.id).update({ onAccountSkip:true }); inv.onAccountSkip = true; }catch(x){} });
    try{ logAudit('other', 'invoice', null, p.length + ' credit invoice(s) marked as not needing to go on account'); }catch(x){}
    closeModal(); toast(tr('Done'));
  });
}
/* a credit invoice was just issued on this phone: Blaze offers to put it on the customer's account */
function autoOfferInvoice(number){
  if(!autoStaff() || typeof agDock !== 'function') return;
  var inv = autoInvNotOnAccount().find(function(i){ return i.number === number; });
  if(!inv || AUTO.invSeen[inv.id]) return;
  AUTO.invSeen[inv.id] = 1;
  var c = autoInvCustomer(inv), amt = autoInvTax(inv).amount;
  if(!c){ agDock(tr('Finance agent: invoice') + ' ' + inv.number + ' ' + tr('is on credit, but') + ' ' + (inv.billToName || tr('this customer')) + ' ' + tr('is not a saved customer. Add them in Credit and I can put it on their account. What next?')); return; }
  agDock(tr('Finance agent: invoice') + ' ' + inv.number + ' ' + tr('is on credit. Put it on') + ' ' + c.name + tr('\u2019s account, so it shows in what they owe and in the books?'),
    [tr('Amount') + ': ' + fmtMoney(amt), tr('Owes now') + ': ' + fmtMoney(c.balance || 0) + ', ' + tr('after') + ': ' + fmtMoney(autoM((Number(c.balance) || 0) + amt))], tr('Put on account'), function(){
      var ok = autoPutOnAccount(inv, c);
      return ok ? tr('Done. Invoice') + ' ' + inv.number + ' ' + tr('is on') + ' ' + c.name + tr('\u2019s account. What next?') : tr('It was already on an account. What next?');
    });
}

/* ---- 3. payment reminders for late payers ---- */
function autoLateList(){ try{ return lateCustomers(); }catch(e){ return []; } }
function autoOpenLateSheet(){
  var late = autoLateList();
  if(!late.length){ toast(tr('Nobody is late paying right now')); return; }
  var cards = late.slice(0, 30).map(function(c){
    var d = customerDaysLate(c);
    return { head:c.name + ': ' + fmtMoney(c.balance) + ', ' + d + ' ' + tr('days'), sub:c.phone ? c.phone : tr('No phone number on file'), text:btReminderText(c, d), phone:c.phone || '', kind:'customer', id:c.id };
  });
  dsSheet(tr('Payment reminders'), tr('Written for customers who have not paid for 30 days or more, longest first. Read each one, change it if you like, then open it in WhatsApp and tap send there. Nothing is sent for you.'), cards, null);
}

/* ---- 4. month end check ---- */
function autoInMonthEnd(now){ now = now || new Date(); return now.getDate() >= autoDaysIn(now.getFullYear(), now.getMonth()) - 2; }
function autoDedOwed(){
  var runs = (State.payRuns || []).filter(function(r){ return r && r.status === 'paid' && r.booksDed === true; });
  if(!runs.length) return 0;
  var held = 0, first = '';
  runs.forEach(function(r){
    (r.lines || []).forEach(function(l){ (l.deductions || []).forEach(function(d){ if(!/^Advance or loan repaid$/i.test(String(d.name || ''))) held += Number(d.amount) || 0; }); });
    var p = String(r.paidAt || ''); if(p && (!first || p < first)) first = p;
  });
  var paid = (State.expenses || []).filter(function(e){ return e.category === 'PAYE and deductions paid' && String(e.createdAt || '') >= first; }).reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0);
  return autoM(held - paid);
}
function autoMonthEndItems(now){
  now = now || new Date();
  var mk = autoMonthKey(now), items = [];
  function add(level, text, go, label){ items.push({ level:level, text:text, go:go || '', label:label || '' }); }
  var open = (State.tillSessions || []).filter(function(t){ return t.status === 'open'; });
  if(open.length) add('warn', open.length + ' ' + tr(open.length === 1 ? 'till is still open. Count the cash and close it.' : 'tills are still open. Count the cash and close them.'), 'till', 'Open Till');
  try{ var nb = typeof lkPoNoBill === 'function' ? lkPoNoBill() : []; if(nb.length) add('warn', nb.length + ' ' + tr(nb.length === 1 ? 'received order has no supplier invoice yet.' : 'received orders have no supplier invoice yet.'), 'bill', 'Add the invoice'); }catch(e){}
  var ci = autoInvNotOnAccount(); if(ci.length) add('warn', ci.length + ' ' + tr(ci.length === 1 ? 'credit invoice is not on a customer\u2019s account.' : 'credit invoices are not on a customer\u2019s account.'), 'inv', 'Check them');
  var rd = autoRepeatDue(now); if(rd.length) add('warn', rd.length + ' ' + tr(rd.length === 1 ? 'repeating expense is due and not recorded' : 'repeating expenses are due and not recorded') + ', ' + fmtMoney(autoRepeatTotal(rd)) + '.', 'rep', 'Record them');
  try{
    var paySet = payStaff().some(function(u){ return u.role !== 'owner' && payProfile(u).rate > 0; });
    var run = (State.payRuns || []).find(function(r){ return r.month === mk; });
    if(paySet && !(run && run.status === 'paid')) add('warn', tr(run ? 'The pay run for this month is saved but not marked as paid.' : 'The pay run for this month is not prepared yet.'), 'pay', 'Open Payroll');
  }catch(e){}
  var owed = autoDedOwed(); if(owed > 0) add('info', tr('Deductions held back from wages and not paid over yet') + ': ' + fmtMoney(owed) + '. ' + tr('When you pay them, record an expense with the category PAYE and deductions paid.'), 'exp', 'Open Expenses');
  var from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  var noCost = (State.sales || []).filter(function(s){ return s.type !== 'refund' && s.type !== 'void' && !(Number(s.cost) > 0) && Number(s.total) > 0 && new Date(s.createdAt).getTime() >= from; }).length;
  if(noCost) add('info', noCost + ' ' + tr(noCost === 1 ? 'sale this month has no cost price, so its profit is not reliable. Add cost prices to your products.' : 'sales this month have no cost price, so their profit is not reliable. Add cost prices to your products.'), 'stock', 'Open Stock');
  var counted = (State.stockTakes || []).some(function(t){ return new Date(t.createdAt || t.date || 0).getTime() >= from; });
  if(!counted && (State.products || []).some(function(p){ return !p.isMock && p.stockQty != null; })) add('info', tr('No stock count was done this month. A count before month end keeps the stock value in the books true.'), 'count', 'Open Stock take');
  return items;
}
function autoGo(key){
  closeModal();
  setTimeout(function(){
    try{
      if(key === 'till') handleDrawerAction('tab-till');
      else if(key === 'bill'){ if(typeof lkOpenBill === 'function') lkOpenBill(); }
      else if(key === 'inv') autoOpenInvSheet();
      else if(key === 'rep') autoOpenRepeatSheet();
      else if(key === 'pay') openPayrollSheet();
      else if(key === 'exp') handleDrawerAction('tab-expenses');
      else if(key === 'stock') handleDrawerAction('tab-stock');
      else if(key === 'count') openStockTakeSheet();
      else if(key === 'late') autoOpenLateSheet();
      else if(key === 'monthend') autoOpenMonthEndSheet();
      else if(key === 'list') autoOpenListSheet();
      else if(key === 'acct') openAccountantSheet();
    }catch(e){}
  }, 220);
}
function autoOpenMonthEndSheet(){
  var items = autoMonthEndItems(), now = new Date(), left = autoDaysIn(now.getFullYear(), now.getMonth()) - now.getDate();
  var col = { warn:'var(--warn, #d98e2b)', info:'var(--text-muted)' };
  var html = '<div class="sheet-head"><h2>' + tr('Month end check') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + (left > 0 ? left + ' ' + tr(left === 1 ? 'day is' : 'days are') + ' ' + tr('left in this month.') : tr('Today is the last day of the month.')) + ' ' + tr('Pesa files the month by itself when it ends. Finishing these first makes the filed figures right.') + '</div>' +
    (items.length ? '<div class="rowlist">' + items.map(function(x, i){
      return '<div class="row"><div class="main"><div class="title" style="color:' + (col[x.level] || 'inherit') + ';">' + esc(x.text) + '</div></div>' + (x.go ? '<div class="trail"><button class="btn btn-ghost" data-aume="' + i + '" type="button">' + esc(tr(x.label || 'Open')) + '</button></div>' : '') + '</div>';
    }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Ready for month end') + '</div><div class="s">' + tr('Nothing is waiting. The month will be filed when it ends.') + '</div></div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="auMeX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelectorAll('[data-aume]').forEach(function(b){ b.addEventListener('click', function(){ autoGo(items[+b.getAttribute('data-aume')].go); }); });
  ov.querySelector('#auMeX').addEventListener('click', closeModal);
}

/* ---- 5. what Pesa does by itself ---- */
function autoJobsList(){
  var s = State.settings || {}, on = agentOn();
  var reps = autoRepeatSeries().filter(function(x){ return x.head.repeat === 'monthly'; }).length;
  return [
    [tr('Reorder draft'), tr('Every day: works out what to restock from the last 30 days of sales.'), on, 'reorder'],
    [tr('Risk watch'), tr('Every day: till shortages, many removals, alcohol or tobacco priced wrongly.'), on, 'risk'],
    [tr('Low stock alerts'), tr('After each sale: tells you when a product reaches its low level.'), true, 'reorder'],
    [tr('End of day summary'), s.eodOn ? tr('Every day at') + ' ' + (s.eodTime || '18:00') + ': the day\u2019s sales and a reminder to cash up.' : tr('Off. Switch it on in Business tools.'), !!s.eodOn, ''],
    [tr('Repeating expenses'), reps ? reps + ' ' + tr(reps === 1 ? 'expense repeats every month. Pesa reminds you on its day and records it when you confirm.' : 'expenses repeat every month. Pesa reminds you on their day and records them when you confirm.') : tr('None yet. Tick Repeats every month on an expense.'), on, reps ? 'rep' : ''],
    [tr('Credit invoices on account'), tr('When an invoice is on credit, Blaze offers to put it on the customer\u2019s account and in the books.'), true, 'inv'],
    [tr('Payment reminders'), tr('Every week: reminders written for customers 30 days or more late. You send them.'), on, 'late'],
    [tr('Month end check'), tr('Last three days of the month: what to finish before the month is filed.'), on, 'monthend'],
    [tr('Monthly accounting pack'), tr('When a month ends: trial balance, income statement and VAT working figures filed in Accountant.'), on, 'acct']
  ];
}
function autoOpenListSheet(){
  var L = autoJobsList();
  var html = '<div class="sheet-head"><h2>' + tr('What Pesa does by itself') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('These run while Pesa is open on a phone where the owner or a manager is signed in.') + ' ' + (agentOn() ? '' : tr('The Pesa AI Assistant is switched off, so the daily jobs are paused.')) + ' ' + tr('Anything that records money, changes what a customer owes or sends a message still waits for your Confirm.') + '</div>' +
    '<div class="rowlist">' + L.map(function(x, i){
      return '<div class="row"><div class="main"><div class="title">' + esc(x[0]) + ' \u00b7 ' + esc(tr(x[2] ? 'On' : 'Off')) + '</div><div class="sub">' + esc(x[1]) + '</div></div>' + (x[3] ? '<div class="trail"><button class="btn btn-ghost" data-aulst="' + i + '" type="button">' + tr('Open') + '</button></div>' : '') + '</div>';
    }).join('') + '</div><div class="actions"><button class="btn btn-ghost btn-block" id="auLsX" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelectorAll('[data-aulst]').forEach(function(b){ b.addEventListener('click', function(){ var k = L[+b.getAttribute('data-aulst')][3]; if(k === 'reorder' || k === 'risk'){ closeModal(); setTimeout(function(){ openSmartSection(k); }, 220); } else autoGo(k); }); });
  ov.querySelector('#auLsX').addEventListener('click', closeModal);
}

/* ---- the jobs, run with the Pesa AI Assistant's own loop ---- */
function autoJobs(now){
  now = now || new Date();
  if(!agentCanRun() || !agentReady()) return;
  var day = todayKey(now), wk = autoWeekKey(now), mk = autoMonthKey(now);
  var rd = autoRepeatDue(now);
  if(rd.length){
    var b1 = rd.map(function(x){ return (x.e.category || 'Expense') + (x.e.note ? ' (' + x.e.note + ')' : '') + ' ' + fmtMoney(x.e.amount); }).join(', ') + '. ' + tr('Open them to record with one tap.');
    if(agentNote('auto-rep-' + day, { kind:'auto', level:'med', title:rd.length + ' ' + (rd.length === 1 ? 'repeating expense is due' : 'repeating expenses are due'), body:b1, status:'done', go:'auto:rep', label:'Record them' })) agentTellOwner(tr('Repeating expenses are due'), b1, false);
  }
  var ci = autoInvNotOnAccount();
  if(ci.length){
    var b2 = ci.slice(0, 3).map(function(i){ return (i.number || '') + ' ' + (i.billToName || ''); }).join(', ') + '. ' + tr('Put them on the customers\u2019 accounts so what they owe and the books are right.');
    if(agentNote('auto-inv-' + wk, { kind:'auto', level:'med', title:ci.length + ' ' + (ci.length === 1 ? 'credit invoice is not on an account' : 'credit invoices are not on an account'), body:b2, status:'done', go:'auto:inv', label:'Check them' })) agentTellOwner(tr('Credit invoices to put on account'), b2, false);
  }
  var late = autoLateList();
  if(late.length){
    var tot = autoM(late.reduce(function(a, c){ return a + (Number(c.balance) || 0); }, 0));
    var b3 = late.length + ' ' + (late.length === 1 ? 'customer has' : 'customers have') + ' not paid for ' + AUTO_LATE_DAYS + ' days or more and owe ' + fmtMoney(tot) + '. ' + tr('Reminders are written for you to read and send.');
    if(agentNote('auto-late-' + wk, { kind:'auto', level:'med', title:tr('Payment reminders are ready'), body:b3, status:'done', go:'auto:late', label:'Open reminders' })) agentTellOwner(tr('Payment reminders are ready'), b3, false);
  }
  if(autoInMonthEnd(now)){
    var me = autoMonthEndItems(now);
    if(me.length){
      var b4 = me.length + ' ' + (me.length === 1 ? 'thing' : 'things') + ' to finish before the month is filed: ' + me.slice(0, 3).map(function(x){ return x.text; }).join(' ');
      if(agentNote('auto-me-' + mk, { kind:'auto', level:'med', title:tr('Month end check'), body:b4, status:'done', go:'auto:monthend', label:'Open the check' })) agentTellOwner(tr('Month end check'), b4, false);
    }
  }
}

/* ---- live alerts (Alert centre and the Finance Needs attention list) ---- */
function autoAlerts(){
  var al = [];
  if(!autoStaff()) return al;
  var rd = autoRepeatDue();
  if(rd.length) al.push({ id:'auto-rep', level:'med', title:rd.length + ' ' + (rd.length === 1 ? 'repeating expense is due' : 'repeating expenses are due'), body:rd.slice(0, 3).map(function(x){ return (x.e.category || '') + ' ' + fmtMoney(x.e.amount); }).join(', '), go:'auto:rep', label:'Record them' });
  var ci = autoInvNotOnAccount();
  if(ci.length) al.push({ id:'auto-inv', level:'med', title:ci.length + ' ' + (ci.length === 1 ? 'credit invoice is not on a customer\u2019s account' : 'credit invoices are not on a customer\u2019s account'), body:ci.slice(0, 3).map(function(i){ return (i.number || '') + ' ' + (i.billToName || ''); }).join(', '), go:'auto:inv', label:'Check them' });
  if(autoInMonthEnd()){ var me = autoMonthEndItems(); if(me.length) al.push({ id:'auto-me', level:'info', title:tr('Month end check') + ': ' + me.length + ' ' + (me.length === 1 ? 'thing' : 'things') + ' to finish', body:me[0].text, go:'auto:monthend', label:'Open the check' }); }
  return al;
}

/* ---- Blaze understands ---- */
function autoParse(raw){
  var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if(!q) return null;
  var staff = autoStaff();
  if(/^(?:(?:blaze|pesa)[\s,]+)?(?:what (?:does pesa|do you|can you|does blaze) do (?:automatically|by (?:it|your)self|on (?:its|your) own)|(?:show |open |list )?(?:me )?(?:the |my |all )?automations?|automatic jobs|what is automated|what runs by itself)$/.test(q)){
    return { text:tr('This is what Pesa does by itself. Anything that records money or sends a message still waits for your Confirm.'), lines:autoJobsList().map(function(x){ return x[0] + ' (' + tr(x[2] ? 'on' : 'off') + '): ' + x[1]; }), confirmLabel:'Open the list', confirm:function(){ setTimeout(autoOpenListSheet, 300); return tr('Opening the list.'); } };
  }
  if(/^(?:please\s+)?(?:(?:record|add|do|enter|book|capture|pay)\s+(?:the\s+|my\s+|all\s+|this month'?s\s+)?(?:due\s+|repeating\s+|recurring\s+|monthly\s+|regular\s+)+expenses?|(?:repeating|recurring|monthly) expenses?(?: due)?|which (?:repeating |recurring |monthly )?expenses are due)$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can record expenses.') };
    var rd = autoRepeatDue();
    if(!rd.length){
      var n = autoRepeatSeries().filter(function(x){ return x.head.repeat === 'monthly'; }).length;
      return { text:n ? tr('No repeating expense is due right now. Each one comes back on its own day of the month.') : tr('You have no repeating expenses yet. Open an expense and tick Repeats every month, for example the rent.') };
    }
    return { text:tr('Record these repeating expenses with today\u2019s date?') + ' ' + tr('Total') + ' ' + fmtMoney(autoRepeatTotal(rd)) + '. ' + tr('VAT is not copied.'), lines:rd.map(function(x){ return (x.e.category || 'Expense') + (x.e.note ? ' (' + x.e.note + ')' : '') + ': ' + fmtMoney(x.e.amount) + ', ' + tr('from') + ' ' + (x.e.paidFrom || 'Bank'); }),
      confirmLabel:'Record them', confirm:function(){ var k = autoRecordRepeat(rd); return k + ' ' + tr(k === 1 ? 'expense recorded.' : 'expenses recorded.'); } };
  }
  if(/^(?:please\s+)?(?:(?:do|run|show|open|start)\s+(?:me\s+)?(?:the\s+|a\s+|my\s+)?)?month[ -]?end(?: check| checklist| prep| list)?$|^(?:is|am) (?:the month|my month|i) ready for (?:the )?month[ -]?end$|^what (?:is|do i need) (?:left )?(?:to do )?(?:before|for) (?:the )?month[ -]?end$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can see the month end check.') };
    var me = autoMonthEndItems();
    if(!me.length) return { text:tr('Nothing is waiting for month end. The month will be filed when it ends.') };
    return { text:me.length + ' ' + tr(me.length === 1 ? 'thing to finish before the month is filed:' : 'things to finish before the month is filed:'), lines:me.map(function(x){ return x.text; }), confirmLabel:'Open the check', confirm:function(){ setTimeout(autoOpenMonthEndSheet, 300); return tr('Opening the month end check.'); } };
  }
  if(/^(?:please\s+)?(?:(?:put|add|post|charge|move)\s+(?:the\s+|my\s+|all\s+)?(?:credit\s+)?invoices?\s+(?:on|to|onto)\s+(?:the\s+|their\s+)?(?:customers?'?s?\s+)?accounts?|(?:credit\s+)?invoices?\s+not\s+on\s+(?:an?\s+|the\s+)?accounts?|which invoices are not on account)$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can change what customers owe.') };
    var ci = autoInvNotOnAccount();
    if(!ci.length) return { text:tr('Every credit invoice is already on a customer\u2019s account.') };
    return { text:ci.length + ' ' + tr(ci.length === 1 ? 'credit invoice is not on an account. Open the list to choose which to add.' : 'credit invoices are not on an account. Open the list to choose which to add.'), lines:ci.slice(0, 8).map(function(i){ return (i.number || '') + ' ' + (i.billToName || '') + ': ' + fmtMoney(autoInvTax(i).amount); }),
      confirmLabel:'Open the list', confirm:function(){ setTimeout(autoOpenInvSheet, 300); return tr('Opening the list.'); } };
  }
  return null;
}

(function(){
  if(typeof agentTick === 'function'){
    var at = agentTick;
    agentTick = function(){ var r = at.apply(this, arguments); try{ autoJobs(); }catch(e){} return r; };
  }
  if(typeof smartAlerts === 'function'){
    var sa = smartAlerts;
    smartAlerts = function(){ var al = sa.apply(this, arguments); try{ al = al.concat(autoAlerts()); }catch(e){} return al; };
  }
  if(typeof openSmartSection === 'function'){
    var os = openSmartSection;
    openSmartSection = function(k){ if(typeof k === 'string' && k.indexOf('auto:') === 0){ autoGo(k.slice(5)); return; } return os.apply(this, arguments); };
  }
  if(typeof sdFinAttention === 'function'){
    var fa = sdFinAttention;
    sdFinAttention = function(now){
      var items = fa.apply(this, arguments);
      try{
        var rd = autoRepeatDue(now || new Date());
        if(rd.length) items = items.concat([sdItem('warn', tr('Repeating expenses due') + ', ' + fmtMoney(autoRepeatTotal(rd)) + ': ' + sdNames(rd.map(function(x){ return x.e.category || ''; })), '', 'auto-rep', 'Record them')]);
        var ci = autoInvNotOnAccount();
        if(ci.length) items = items.concat([sdItem('warn', tr('Credit invoices not on a customer\u2019s account') + ': ' + sdNames(ci.map(function(i){ return (i.number || '') + ' ' + (i.billToName || ''); })), '', 'auto-inv', 'Check them')]);
        var owed = autoDedOwed();
        if(owed > 0) items = items.concat([sdItem('info', tr('Deductions held back from wages, not paid over yet') + ': ' + fmtMoney(owed), tr('Record the payment as an expense: PAYE and deductions paid.'), 'auto-exp', 'Open Expenses')]);
      }catch(e){}
      return items;
    };
  }
  if(typeof sdFinGo === 'function'){
    var fg = sdFinGo;
    sdFinGo = function(key){ if(typeof key === 'string' && key.indexOf('auto-') === 0){ autoGo(key.slice(5)); return; } return fg.apply(this, arguments); };
  }
  if(typeof saveInvoiceRecord === 'function'){
    var si = saveInvoiceRecord;
    saveInvoiceRecord = function(draft, kind){
      var r = si.apply(this, arguments);
      try{
        if(kind === 'invoice' && draft && draft.payMethod === 'credit' && draft.number && !draft.saleReceipt){
          var num = draft.number;
          setTimeout(function(){ try{ autoOfferInvoice(num); }catch(e){} }, 1800);
        }
      }catch(e){}
      return r;
    };
  }
  if(typeof agentParse === 'function'){
    var ap = agentParse;
    agentParse = function(raw){ var r = null; try{ r = autoParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); };
  }
  try{ window.PesaAuto = { jobs:autoJobs, alerts:autoAlerts, repeatDue:autoRepeatDue, invoices:autoInvNotOnAccount, monthEnd:autoMonthEndItems, parse:autoParse }; }catch(e){}
})();

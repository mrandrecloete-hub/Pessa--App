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
 * 6. Client files to invoices: a client profile or portfolio attached with the paperclip (Word, PDF with text, Excel, CSV, text)
 *    is read on the device; each client's details and fees go on one check page, and on Confirm new clients are saved as
 *    customers and the invoices are made (and put on their accounts if ticked). PDFs use pdf.js from cdnjs, loaded the first
 *    time a PDF is attached. Photos and scans have no text and are refused with the reason.
 * 7. Monthly invoices and bills: the Recurring invoices Pesa already keeps are made by Blaze in one go when due ("make the
 *    monthly invoices"), put on the customers' accounts and moved to their next date; "set up a monthly invoice for Maria, 1
 *    bookkeeping at 1500" starts one. Supplier invoices can repeat every month too and are recorded in what you owe on Confirm.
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
function autoSupDate(i){ return i.date ? i.date + 'T12:00:00' : i.createdAt; }
function autoRepeatSeries(list, dateOf){
  var by = {}; dateOf = dateOf || function(e){ return e.createdAt; };
  (list || State.expenses || []).forEach(function(e){
    if(!e || !e.id || (e.repeat !== 'monthly' && !e.repeatOf)) return;
    var k = e.repeatOf || e.id;
    (by[k] || (by[k] = [])).push(e);
  });
  return Object.keys(by).map(function(k){
    var list = by[k].slice().sort(function(a, b){ return String(dateOf(b) || '').localeCompare(String(dateOf(a) || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    return { id:k, head:list[0], list:list, at:dateOf(list[0]) };
  });
}
/** Repeating expenses due this month and not recorded yet (the newest record of each series is from an earlier month). */
function autoRepeatDue(now, sup){
  now = now || new Date();
  var mk = autoMonthKey(now), skip = (State.settings && State.settings.autoRepeatSkip) || {}, out = [];
  autoRepeatSeries(sup ? (State.supplierInvoices || []) : (State.expenses || []), sup ? autoSupDate : null).forEach(function(s){
    var h = s.head; if(h.repeat !== 'monthly') return;
    var hd = new Date(s.at); if(isNaN(hd.getTime())) return;
    if(!(autoMonthKey(hd) < mk) || skip[s.id + '|' + mk]) return;
    var want = Math.min(Number(h.repeatDay) || hd.getDate(), autoDaysIn(now.getFullYear(), now.getMonth()));
    if(now.getDate() < want) return;
    out.push({ series:s.id, e:h, due:mk + '-' + autoPad(want) });
  });
  return out.sort(function(a, b){ return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
}
function autoSupDue(now){ return autoRepeatDue(now, true); }
function autoSupName(id){ var x = (State.suppliers || []).find(function(s){ return s.id === id; }); return x ? x.name : tr('Supplier'); }
/** Records repeating supplier bills (what you owe the supplier). Only called after the owner taps Confirm. */
function autoRecordSupRepeat(items){
  var n = 0, now = new Date();
  items.forEach(function(it){
    var e = it.e, amt = autoM(it.amount != null ? it.amount : e.amount);
    if(!(amt > 0) || !e.supplierId) return;
    var data = { supplierId:e.supplierId, number:'', date:todayKey(now), amount:amt, poId:null, note:String(e.note || tr('Monthly bill')), vat:0,
      repeat:'monthly', repeatDay:Number(e.repeatDay) || new Date(autoSupDate(e)).getDate(), repeatOf:it.series, createdAt:new Date(now.getTime() + n).toISOString() };
    (it.docId ? refs.supplierInvoices.doc(it.docId) : refs.supplierInvoices.doc()).set(data);
    try{ logAudit('create', 'supplierInvoice', null, 'Repeating supplier bill recorded ' + (it.by ? 'by ' + it.by : 'after Confirm') + ': ' + fmtMoney(amt) + ' from ' + autoSupName(e.supplierId)); }catch(x){}
    n++;
  });
  try{ syncNowSafe(); }catch(x){}
  return n;
}
/* ---- monthly invoices to customers (the Recurring invoices Pesa already keeps): Blaze makes the due ones in one go ---- */
function autoRecDue(){ try{ return btRecurringDue(); }catch(e){ return []; } }
function autoRecCustomer(r){ var cs = State.customers || []; return (r.customerId && cs.find(function(c){ return c.id === r.customerId; })) || (function(){ var q = String(r.billToName || '').trim().toLowerCase(), m = cs.filter(function(c){ return String(c.name || '').trim().toLowerCase() === q; }); return m.length === 1 ? m[0] : null; })(); }
/** Makes one invoice for each due monthly invoice, moves its next date on, and (onAccount) puts it on the customer's account.
 *  Only called after the owner taps Confirm. Nothing is sent. */
function autoMakeRecurring(list, onAccount, by){
  var made = [];
  list.forEach(function(r){
    var c = autoRecCustomer(r), cid = c ? c.id : (r.customerId || null), credit = !!(onAccount && c);
    var items = (r.items || []).filter(function(i){ return (Number(i.qty) || 0) > 0; }).map(function(i){ return { id:uid(), desc:i.desc || '', qty:Number(i.qty) || 0, unitPrice:Number(i.unitPrice) || 0, productId:i.productId || null }; });
    if(!items.length) return;
    var draft = { number:docNumberNext('INV', true), servedBy:servedByName({}), billToName:r.billToName || (c && c.name) || tr('Customer'), billToContact:r.billToContact || '', billToTin:(c && c.tin) || '', dateStr:todayKey(), dueDateStr:'', notes:r.notes || '', received:null, items:items };
    if(credit) draft.payMethod = 'credit';
    AUTO.invSeen['n:' + draft.number] = 1;
    commitInvoiceNumber(draft, 'invoice', cid);
    var nxt = r.nextDue; try{ nxt = btAdvance(r.nextDue || todayKey(), r.every || 'month'); }catch(e){}
    refs.recurring.doc(r.id).update({ nextDue:nxt, lastIssuedAt:new Date().toISOString(), lastNumber:draft.number });
    try{ logAudit('create', 'invoice', draft.number, 'Monthly invoice ' + draft.number + ' for ' + draft.billToName + ', ' + fmtMoney(btItemsTotal(items)) + (by ? ' made by ' + by : ' made by Blaze after Confirm')); }catch(e){}
    var put = false;
    if(credit){
      var id = (typeof _invRecIds !== 'undefined' && _invRecIds['invoice|' + draft.number]) || null;
      if(id) put = autoPutOnAccount({ id:id, number:draft.number, items:draft.items, dateStr:draft.dateStr, createdAt:new Date().toISOString(), billToName:draft.billToName }, c, by);
    }
    made.push({ number:draft.number, name:draft.billToName, total:btItemsTotal(items), onAccount:put, next:nxt, draft:draft, cid:cid });
  });
  try{ syncNowSafe(); }catch(e){}
  return made;
}
/** "set up a monthly invoice for Maria: 1 bookkeeping at 1500": saves a monthly invoice, first one due today. Only after Confirm. */
function autoSaveRecurring(name, cust, items, firstDue){
  var data = { billToName:cust ? cust.name : name, billToContact:cust ? [cust.phone, cust.email, cust.address].filter(Boolean).join('\n') : '', customerId:cust ? cust.id : null,
    items:items.map(function(i){ return { id:uid(), desc:i.desc, qty:i.qty, unitPrice:i.unitPrice }; }), total:btItemsTotal(items), notes:'', every:'month', nextDue:firstDue || todayKey(), active:true, createdAt:new Date().toISOString() };
  refs.recurring.doc().set(data);
  try{ logAudit('create', 'invoice', null, 'Monthly invoice set up for ' + data.billToName + ', ' + fmtMoney(data.total) + ' after Confirm'); }catch(e){}
  return data;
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
    (it.docId ? refs.expenses.doc(it.docId) : refs.expenses.doc()).set(data);
    try{ logAudit('create', 'expense', null, 'Repeating expense recorded ' + (it.by ? 'by ' + it.by : 'after Confirm') + ': ' + fmtMoney(amt) + ' (' + data.category + ')'); }catch(x){}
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
function autoOpenRepeatSheet(sup){
  sup = sup === true || sup === 'sup';
  var due = sup ? autoSupDue() : autoRepeatDue();
  if(!due.length){ toast(tr(sup ? 'No repeating supplier bills are due right now' : 'No repeating expenses are due right now')); return; }
  var html = '<div class="sheet-head"><h2>' + tr(sup ? 'Monthly supplier bills due' : 'Repeating expenses due') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr(sup ? 'These supplier bills come every month. Change an amount if this month\u2019s bill is different, then tap Record. Recording adds it to what you owe the supplier; type the supplier\u2019s invoice number on it later if you have one. VAT is not copied.' : 'These come back every month. Change an amount if the bill is different this month, then tap Record. VAT is not copied: open the expense afterwards to add it from this month\u2019s tax invoice.') + '</div>' +
    '<div class="rowlist">' + due.map(function(x, i){
      return '<div class="row"><input type="checkbox" data-aurep="' + i + '" checked style="width:auto;margin-right:10px;"><div class="main"><div class="title">' + esc(sup ? autoSupName(x.e.supplierId) : (x.e.category || 'Expense')) + (x.e.note ? ' \u00b7 ' + esc(x.e.note) : '') + '</div>' +
        '<div class="sub">' + tr('Due') + ' ' + esc(fmtDay(x.due + 'T12:00:00')) + (sup ? '' : ' \u00b7 ' + esc(tr('Paid from')) + ' ' + esc(x.e.paidFrom || 'Bank')) + '</div></div>' +
        '<div class="trail"><input data-auamt="' + i + '" type="number" inputmode="decimal" step="0.01" value="' + autoM(x.e.amount) + '" style="width:110px;text-align:right;"></div></div>';
    }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="auRepRec" type="button">' + tr(sup ? 'Record the ticked bills' : 'Record the ticked expenses') + '</button></div>' +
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
    confirmSheet(tr('Record') + ' ' + p.length + ' ' + tr(sup ? (p.length === 1 ? 'supplier bill' : 'supplier bills') : (p.length === 1 ? 'expense' : 'expenses')) + '?', tr('Total') + ' ' + fmtMoney(tot) + '. ' + tr(sup ? 'They are added to what you owe the suppliers, dated today.' : 'They are added to Expenses with today\u2019s date.'), tr('Record'), function(){
      var n = sup ? autoRecordSupRepeat(p) : autoRecordRepeat(p); toast(n + ' ' + tr(sup ? (n === 1 ? 'supplier bill recorded' : 'supplier bills recorded') : (n === 1 ? 'expense recorded' : 'expenses recorded')));
    }, false);
  });
  ov.querySelector('#auRepSkip').addEventListener('click', function(){
    var p = picked(); if(!p.length){ toast(tr('Tick at least one expense')); return; }
    autoSkipRepeat(p); closeModal(); toast(tr('Skipped for this month'));
  });
}

function autoOpenRecSheet(){
  var due = autoRecDue();
  if(!due.length){ toast(tr('No monthly invoices are due right now')); return; }
  var html = '<div class="sheet-head"><h2>' + tr('Monthly invoices due') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Blaze makes each ticked invoice with today\u2019s date, numbers it and saves it in Invoices, then moves its next date on by one period. Nothing is sent.') + '</div>' +
    '<div class="rowlist">' + due.map(function(r, i){
      return '<div class="row"><input type="checkbox" data-aurec="' + i + '" checked style="width:auto;margin-right:10px;"><div class="main"><div class="title">' + esc(r.billToName || tr('Customer')) + '</div><div class="sub">' + tr('Due') + ' ' + esc(fmtDay(String(r.nextDue) + 'T12:00:00')) + (autoRecCustomer(r) ? '' : ' \u00b7 ' + esc(tr('not a saved customer'))) + '</div></div><div class="trail num">' + fmtMoney(btItemsTotal(r.items || [])) + '</div></div>';
    }).join('') + '</div>' +
    '<label style="display:flex;gap:8px;align-items:center;margin:10px 0;"><input type="checkbox" id="aurecAcc" checked style="width:18px;height:18px;"> ' + tr('Put them on the customers\u2019 accounts (what they owe and the books)') + '</label>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="aurecGo" type="button">' + tr('Make the ticked invoices') + '</button></div>' +
    '<div class="actions" style="margin-top:8px;"><button class="btn btn-ghost btn-block" id="aurecX" type="button">' + tr('Later') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#aurecX').addEventListener('click', closeModal);
  ov.querySelector('#aurecGo').addEventListener('click', function(){
    var p = []; ov.querySelectorAll('[data-aurec]').forEach(function(b){ if(b.checked) p.push(due[+b.getAttribute('data-aurec')]); });
    if(!p.length){ toast(tr('Tick at least one invoice')); return; }
    var acc = ov.querySelector('#aurecAcc').checked, tot = p.reduce(function(a, r){ return a + btItemsTotal(r.items || []); }, 0);
    confirmSheet(tr('Make') + ' ' + p.length + ' ' + tr(p.length === 1 ? 'invoice?' : 'invoices?'), tr('Total') + ' ' + fmtMoney(tot) + '. ' + tr(acc ? 'Each one is put on the customer\u2019s account.' : 'They are not put on the customers\u2019 accounts.') + ' ' + tr('Nothing is sent.'), tr('Make the invoices'), function(){
      var made = autoMakeRecurring(p, acc);
      if(made.length === 1) setTimeout(function(){ try{ docFinishInvoice(made[0].draft, made[0].cid); }catch(e){} }, 300);
      else toast(made.length + ' ' + tr('invoices made') + ': ' + made.map(function(m){ return m.number; }).join(', '));
    }, false);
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
function autoPutOnAccount(inv, c, by){
  if(!inv || !c || inv.onAccountAt) return false;
  var t = autoInvTax(inv), amt = t.amount; if(!(amt > 0)) return false;
  var now = new Date().toISOString(), nb = autoM((Number(c.balance) || 0) + amt);
  refs.customers.doc(c.id).collection('ledger').add({ type:'charge', kind:'invoice', amount:amt, note:'Invoice ' + (inv.number || ''), invoiceId:inv.id, invoiceNo:inv.number || '', tax:t.tax,
    items:(inv.items || []).map(function(it){ var q = Number(it.qty) || 0, u = Number(it.unitPrice) || 0; return { name:it.desc || '', qty:q, unitPrice:u, lineTotal:autoM(q * u) }; }), createdAt:now, balanceAfter:nb });
  refs.customers.doc(c.id).update({ balance:nb });
  c.balance = nb;
  refs.invoices.doc(inv.id).update({ onAccountAt:now, onAccountCustomerId:c.id, onAccountAmount:amt });
  inv.onAccountAt = now;
  try{ logAudit('create', 'credit', c.id, 'Invoice ' + (inv.number || '') + ' put on the account of ' + c.name + ', ' + fmtMoney(amt) + (by ? ' (by ' + by + ')' : ' (after Confirm)')); }catch(x){}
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
  if(!inv || AUTO.invSeen[inv.id] || AUTO.invSeen['n:' + number]) return;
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
  var rc = autoRecDue(); if(rc.length) add('warn', rc.length + ' ' + tr(rc.length === 1 ? 'monthly invoice to a customer is due and not made yet.' : 'monthly invoices to customers are due and not made yet.'), 'rec', 'Make them');
  var sd = autoSupDue(now); if(sd.length) add('warn', sd.length + ' ' + tr(sd.length === 1 ? 'monthly supplier bill is due and not recorded' : 'monthly supplier bills are due and not recorded') + ', ' + fmtMoney(autoRepeatTotal(sd)) + '.', 'sup', 'Record them');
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
      else if(key === 'sup') autoOpenRepeatSheet(true);
      else if(key === 'rec') autoOpenRecSheet();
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
    [tr('Autopilot'), tr('The jobs you let Pesa finish without asking.'), typeof apAnyOn === 'function' && apAnyOn(), 'pilot'],
    [tr('Reorder draft'), tr('Every day: works out what to restock from the last 30 days of sales.'), on, 'reorder'],
    [tr('Risk watch'), tr('Every day: till shortages, many removals, alcohol or tobacco priced wrongly.'), on, 'risk'],
    [tr('Low stock alerts'), tr('After each sale: tells you when a product reaches its low level.'), true, 'reorder'],
    [tr('End of day summary'), s.eodOn ? tr('Every day at') + ' ' + (s.eodTime || '18:00') + ': the day\u2019s sales and a reminder to cash up.' : tr('Off. Switch it on in Business tools.'), !!s.eodOn, ''],
    [tr('Repeating expenses'), reps ? reps + ' ' + tr(reps === 1 ? 'expense repeats every month. Pesa reminds you on its day and records it when you confirm.' : 'expenses repeat every month. Pesa reminds you on their day and records them when you confirm.') : tr('None yet. Tick Repeats every month on an expense.'), on, reps ? 'rep' : ''],
    [tr('Monthly invoices to customers'), (function(){ var n = (State.recurring || []).filter(function(r){ return r.active !== false; }).length; return n ? n + ' ' + tr(n === 1 ? 'customer is billed every month. On the due day Blaze makes the invoice and puts it on their account when you confirm.' : 'customers are billed every month. On the due day Blaze makes the invoices and puts them on their accounts when you confirm.') : tr('None yet. Say: set up a monthly invoice for Maria, 1 bookkeeping at 1500.'); })(), on, 'rec'],
    [tr('Monthly supplier bills'), (function(){ var n = autoRepeatSeries(State.supplierInvoices || [], autoSupDate).filter(function(x){ return x.head.repeat === 'monthly'; }).length; return n ? n + ' ' + tr(n === 1 ? 'supplier bill repeats every month and is recorded in what you owe when you confirm.' : 'supplier bills repeat every month and are recorded in what you owe when you confirm.') : tr('None yet. Tick Repeats every month on a supplier invoice.'); })(), on, 'sup'],
    [tr('Credit invoices on account'), tr('When an invoice is on credit, Blaze offers to put it on the customer\u2019s account and in the books.'), true, 'inv'],
    [tr('Payment reminders'), tr('Every week: reminders written for customers 30 days or more late. You send them.'), on, 'late'],
    [tr('Month end check'), tr('Last three days of the month: what to finish before the month is filed.'), on, 'monthend'],
    [tr('Monthly accounting pack'), tr('When a month ends: trial balance, income statement and VAT working figures filed in Accountant.'), on, 'acct']
  ];
}
function autoOpenListSheet(){
  var L = autoJobsList();
  var html = '<div class="sheet-head"><h2>' + tr('What Pesa does by itself') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('These run while Pesa is open on a phone where the owner or a manager is signed in.') + ' ' + (agentOn() ? '' : tr('The Pesa AI Assistant is switched off, so the daily jobs are paused.')) + ' ' + tr('Anything that records money or changes what a customer owes waits for your Confirm, unless you switched it on in Autopilot. Messages always wait for you.') + '</div>' +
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
  var rc = autoRecDue();
  if(rc.length){
    var b5 = rc.slice(0, 4).map(function(r){ return (r.billToName || '') + ' ' + fmtMoney(btItemsTotal(r.items || [])); }).join(', ') + '. ' + tr('Blaze makes them in one go when you confirm.');
    if(agentNote('auto-recinv-' + day, { kind:'auto', level:'med', title:rc.length + ' ' + (rc.length === 1 ? 'monthly invoice is due' : 'monthly invoices are due'), body:b5, status:'done', go:'auto:rec', label:'Make them' })) agentTellOwner(tr('Monthly invoices are due'), b5, false);
  }
  var sd = autoSupDue(now);
  if(sd.length){
    var b6 = sd.map(function(x){ return autoSupName(x.e.supplierId) + ' ' + fmtMoney(x.e.amount); }).join(', ') + '. ' + tr('Open them to record with one tap.');
    if(agentNote('auto-sup-' + day, { kind:'auto', level:'med', title:sd.length + ' ' + (sd.length === 1 ? 'monthly supplier bill is due' : 'monthly supplier bills are due'), body:b6, status:'done', go:'auto:sup', label:'Record them' })) agentTellOwner(tr('Monthly supplier bills are due'), b6, false);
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
  var sd = autoSupDue();
  if(sd.length) al.push({ id:'auto-sup', level:'med', title:sd.length + ' ' + (sd.length === 1 ? 'monthly supplier bill is due' : 'monthly supplier bills are due'), body:sd.slice(0, 3).map(function(x){ return autoSupName(x.e.supplierId) + ' ' + fmtMoney(x.e.amount); }).join(', '), go:'auto:sup', label:'Record them' });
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
  /* a client file was just attached: offer invoices before the usual open or import step (once) */
  var cf = AUTO.cf;
  if(cf && !cf.offered && Date.now() - cf.at < 20000 && /^(?:open my document|import my stock file)$/.test(q) && staff){
    cf.offered = true;
    return { text:tr('I read') + ' ' + cf.name + ' ' + tr('and found') + ' ' + autoClientsSummary(cf.clients) + '. ' + tr('Check them and make the invoices? Nothing is saved until you confirm.') + ' ' + tr(q === 'open my document' ? 'To edit the file instead, say: open my document.' : 'If it is a stock list, say: import my stock file.'),
      lines:cf.clients.slice(0, 6).map(function(c){ return (c.name || tr('Name not found')) + (c.items.length ? ': ' + c.items.map(function(i){ return i.desc + ' ' + fmtMoney(i.qty * i.unitPrice); }).slice(0, 3).join(', ') : ': ' + tr('no fees found')); }),
      confirmLabel:'Check and make invoices', confirm:function(){ setTimeout(function(){ autoOpenClientSheet(cf.clients); }, 300); return tr('Opening the check page.'); } };
  }
  if(/^(?:please\s+)?(?:make|create|generate|draft|prepare|raise|do|bill)\s+(?:the\s+)?(?:invoices?|bills?)\s+(?:from|for|using|out of|with)\s+(?:the\s+|this\s+|my\s+)?(?:attached\s+|uploaded\s+)?(?:client\s+|customer\s+)?(?:file|document|doc|portfolio|profiles?|upload|attachment|list|clients?(?:\s+(?:in|on|from)\s+(?:the|my|this)\s+(?:file|list|portfolio|document))?)$|^(?:invoice|bill) (?:the|my) clients?(?: in (?:the|my) (?:file|list|portfolio))?$|^read (?:the|my) client (?:file|portfolio|profile)$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can make invoices from a file.') };
    var doc = (typeof _ai !== 'undefined' && _ai.doc) || '';
    if(!doc) return { text:tr('Attach the client profile or portfolio first with the paperclip (Word, PDF, Excel or CSV), then ask me again.') };
    var cl = autoClientsFrom(doc, !_ai.docText);
    if(!cl.length) return { text:tr('I could not find any client details in') + ' ' + (_ai.docName || tr('the file')) + '. ' + tr('A file works best with lines like Client name: ..., Email: ..., and the fees with an amount, or a table with a column for the client and one for the amount.') };
    AUTO.cf = { at:Date.now(), name:_ai.docName || '', clients:cl, offered:true };
    return { text:tr('I found') + ' ' + autoClientsSummary(cl) + '. ' + tr('Check them and make the invoices? Nothing is saved until you confirm.'), lines:cl.slice(0, 8).map(function(c){ return (c.name || tr('Name not found')) + (c.items.length ? ': ' + fmtMoney(btItemsTotal(c.items)) : ': ' + tr('no fees found')); }),
      confirmLabel:'Check and make invoices', confirm:function(){ setTimeout(function(){ autoOpenClientSheet(cl); }, 300); return tr('Opening the check page.'); } };
  }
  if(/^(?:please\s+)?(?:(?:make|create|issue|raise|do|generate|prepare)\s+(?:the\s+|my\s+|all\s+|this month'?s\s+)?(?:due\s+|monthly\s+|recurring\s+|accruing\s+|accrual\s+|repeat(?:ing)?\s+)+invoices?|(?:monthly|recurring|accruing|accrual) invoices?(?: due)?|which (?:monthly |recurring )?invoices are due)$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can make invoices.') };
    var rc = autoRecDue();
    if(!rc.length){ var nr = (State.recurring || []).filter(function(r){ return r.active !== false; }).length; return { text:nr ? tr('No monthly invoice is due right now. Each one comes back on its own date.') : tr('You have no monthly invoices yet. Say: set up a monthly invoice for Maria, 1 bookkeeping at 1500.') }; }
    return { text:tr('Make these monthly invoices with today\u2019s date and put them on the customers\u2019 accounts?') + ' ' + tr('Nothing is sent.'), lines:rc.map(function(r){ return (r.billToName || '') + ': ' + fmtMoney(btItemsTotal(r.items || [])) + (autoRecCustomer(r) ? '' : ' (' + tr('not a saved customer, so not put on an account') + ')'); }),
      confirmLabel:'Make the invoices', confirm:function(){ var made = autoMakeRecurring(rc, true); if(made.length === 1) setTimeout(function(){ try{ closeModal(); docFinishInvoice(made[0].draft, made[0].cid); }catch(e){} }, 400); return made.length + ' ' + tr(made.length === 1 ? 'invoice made' : 'invoices made') + ': ' + made.map(function(m){ return m.number + (m.onAccount ? ' (' + tr('on account') + ')' : ''); }).join(', ') + '.'; } };
  }
  if(/^(?:please\s+)?(?:(?:record|add|do|enter|book|capture)\s+(?:the\s+|my\s+|all\s+)?(?:due\s+|monthly\s+|recurring\s+|repeating\s+|accruing\s+)+(?:supplier\s+)?(?:bills?|supplier invoices?)|(?:monthly|recurring|accruing|repeating) supplier (?:bills?|invoices?)(?: due)?)$/.test(q)){
    if(!staff) return { text:tr('Only the owner or a manager can record supplier bills.') };
    var sd = autoSupDue();
    if(!sd.length) return { text:tr('No monthly supplier bill is due right now. To start one, tick Repeats every month on a supplier invoice, or say: set up a monthly bill from Namib Security of 2500.') };
    return { text:tr('Record these supplier bills with today\u2019s date? They are added to what you owe.') + ' ' + tr('VAT is not copied.'), lines:sd.map(function(x){ return autoSupName(x.e.supplierId) + ': ' + fmtMoney(x.e.amount); }),
      confirmLabel:'Record them', confirm:function(){ var k = autoRecordSupRepeat(sd); return k + ' ' + tr(k === 1 ? 'supplier bill recorded.' : 'supplier bills recorded.'); } };
  }
  var mi = q.match(/^(?:please\s+)?(?:set up|setup|create|make|add|start)\s+(?:a\s+|an\s+)?(?:monthly|recurring|accruing|repeating)\s+invoice\s+(?:for|to)\s+(.+?)\s*(?::|,|\bfor\b|\bwith\b)\s+(.+)$/);
  if(mi){
    if(!staff) return { text:tr('Only the owner or a manager can set up monthly invoices.') };
    var found = docItems(mi[2]); if(found.problems.length) return { text:tr('I could not set it up yet. Please check these and ask again.'), lines:found.problems };
    if(!found.items.length) return { text:tr('Tell me what to bill each month, for example: set up a monthly invoice for Maria, 1 bookkeeping at 1500.') };
    var cc = docCustomer(mi[1]); if(cc.several && cc.several.length > 1) return { text:tr('Several customers match') + ' ' + mi[1] + '. ' + tr('Which one?'), lines:cc.several.slice(0, 6).map(function(x){ return x.name; }) };
    var nm = cc.one ? cc.one.name : mi[1].replace(/\b\w/g, function(x){ return x.toUpperCase(); });
    return { text:tr('Bill') + ' ' + nm + ' ' + tr('every month, starting today?') + ' ' + tr('The first invoice is due today. Say make the monthly invoices to make it.'), lines:found.items.map(function(i){ return i.qty + ' x ' + i.desc + ' at ' + fmtMoney(i.unitPrice); }).concat([tr('Each month') + ': ' + fmtMoney(btItemsTotal(found.items))]),
      confirmLabel:'Set it up', confirm:function(){ autoSaveRecurring(nm, cc.one || null, found.items, todayKey()); return tr('Done. ') + nm + ' ' + tr('is billed every month. It shows in Quotes and invoices, Recurring.'); } };
  }
  var ms = q.match(/^(?:please\s+)?(?:set up|setup|create|make|add|record|start)\s+(?:a\s+|an\s+)?(?:monthly|recurring|repeating|accruing)\s+(?:supplier\s+)?(?:bill|invoice)\s+(?:from|for)\s+(.+?)\s+(?:of|for|at|=)\s+(?:n\$|nad\s*|\$)?\s*([\d][\d.,]*)$/);
  if(ms){
    if(!staff) return { text:tr('Only the owner or a manager can record supplier bills.') };
    var sq = ms[1].trim().toLowerCase(), sups = (State.suppliers || []).filter(function(x){ return String(x.name || '').toLowerCase().indexOf(sq) > -1; });
    if(sups.length !== 1) return { text:sups.length ? tr('Several suppliers match') + ' ' + ms[1] + '. ' + tr('Which one?') : ms[1] + ' ' + tr('is not one of your suppliers. Add them in Suppliers first.'), lines:sups.slice(0, 6).map(function(x){ return x.name; }) };
    var amt = autoNum(ms[2]); if(!(amt > 0)) return { text:tr('Tell me the monthly amount, for example: set up a monthly bill from Namib Security of 2500.') };
    var su = sups[0];
    return { text:tr('Record this month\u2019s bill from') + ' ' + su.name + ' ' + tr('of') + ' ' + fmtMoney(amt) + ' ' + tr('now, and repeat it every month on this day?'), lines:[tr('It is added to what you owe') + ' ' + su.name + '. ' + tr('Each month Blaze asks before recording it.')],
      confirmLabel:'Record and repeat', confirm:function(){ refs.supplierInvoices.doc().set({ supplierId:su.id, number:'', date:todayKey(), amount:autoM(amt), poId:null, note:tr('Monthly bill'), vat:0, repeat:'monthly', repeatDay:new Date().getDate(), createdAt:new Date().toISOString() });
        try{ logAudit('create', 'supplierInvoice', null, 'Monthly supplier bill set up for ' + su.name + ', ' + fmtMoney(amt) + ' after Confirm'); }catch(e){} return tr('Recorded. It comes back every month on this day.'); } };
  }
  if(/^(?:(?:blaze|pesa)[\s,]+)?(?:what (?:does pesa|do you|can you|does blaze) do (?:automatically|by (?:it|your)self|on (?:its|your) own)|(?:show |open |list )?(?:me )?(?:the |my |all )?automations?|automatic jobs|what is automated|what runs by itself)$/.test(q)){
    return { text:tr('This is what Pesa does by itself. Anything that records money waits for your Confirm, unless you switched it on in Autopilot. Messages always wait for you.'), lines:autoJobsList().map(function(x){ return x[0] + ' (' + tr(x[2] ? 'on' : 'off') + '): ' + x[1]; }), confirmLabel:'Open the list', confirm:function(){ setTimeout(autoOpenListSheet, 300); return tr('Opening the list.'); } };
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

/* ---- 6. client files to invoices ----
 * The owner attaches a client profile or a client portfolio with the paperclip (Word, PDF with text, Excel, CSV or text). Pesa
 * reads it on the device, picks out each client (name, contact person, email, phone, address, TIN, VAT and registration number)
 * and the fees or services to bill, and opens one page to check everything. Missing details are asked for there. Nothing is
 * saved until the owner taps Confirm; then new clients are saved as customers and the invoices are made (numbered, in Invoices,
 * the PDF ready to send). Photos and scanned pages have no text to read, and Pesa says so. */
var AUTO_PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', AUTO_PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
var AUTO_KEYS = [
  ['name', /^(?:client|customer|company|business|entity|organi[sz]ation|account|trading|registered|legal)?\s*(?:full\s+)?(?:name|names)(?:\s+of\s+(?:the\s+)?(?:client|company|business|entity))?$|^(?:client|customer|company|business|entity|account holder|trading as|t\/a)$/],
  ['contact', /^(?:contact(?:\s+person)?(?:\s+name)?|representative|attention|attn|owner|director|member|manager|signatory)$/],
  ['email', /e-?mail/],
  ['phone', /^(?:tel|telephone|phone|cell|cellphone|mobile|whatsapp|contact\s+(?:no|number|details))\b|(?:phone|cell|mobile|tel)(?:\s*(?:no|number))?$/],
  ['address', /address|location|^town$|^city$|^street$|^suburb$|^region$|^p\.?\s*o\.?\s*box$/],
  ['tin', /^(?:tin|tax\s*(?:no|number|id|reference|ref)|income tax\s*(?:no|number))\b/],
  ['vat', /^vat(?:\s*(?:no|number|reg(?:istration)?(?:\s*(?:no|number))?))?$/],
  ['reg', /^(?:reg(?:istration)?|company reg|bipa|cc|ccno|business reg)\.?\s*(?:no|number|nr)?\.?$/],
  ['terms', /^(?:payment\s+)?terms$|^(?:due|payable)\s*(?:in|within)?$|^payment due$/],
  ['desc', /^(?:service|services|description|item|items|product|work|engagement|package|plan|scope|fee\s*type|billing\s*item|details)$/],
  ['qty', /^(?:qty|quantity|hours|hrs|units|no\.?\s*of\s*\w+|months|days)$/],
  ['price', /^(?:unit\s*)?(?:price|rate|fee|fees|amount|cost|charge|monthly(?:\s*fee)?|retainer|value|total|monthly\s*amount|amount\s*\(?n\$\)?|fee\s*\(?n\$\)?|price\s*\(?n\$\)?)$/]
];
var AUTO_NOT_FEE = /\b(?:turnover|revenue|income|salar(?:y|ies)|wages?|balance|capital|assets?|liabilit|profit|loss|employees?|staff|budget|credit\s*limit|owed|outstanding|share|shareholding|loan|bond|rent\s*paid|vat\s*(?:no|number)|tin|reg(?:istration)?\s*(?:no|number))\b/i;
var AUTO_FEE_WORD = /\b(?:fee|fees|service|services|rate|charge|retainer|monthly|per\s+(?:month|hour|day|year|annum)|p\/m|pm|package|subscription|consult\w*|bookkeep\w*|accounting|payroll|tax\s+returns?|returns?|audit\w*|design|install\w*|support|maintenance|licen[cs]e|training|cleaning|delivery|hosting|repairs?|management|admin\w*|filing|registration|financial statements?|statements?|once[- ]off)\b/i;
function autoKeyOf(label){
  var k = String(label || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\bn\$|\bnad\b|\bin n\$/g, ' ').replace(/[*:#$]+/g, ' ').replace(/\s+/g, ' ').trim();
  if(!k || k.length > 40) return '';
  for(var i = 0; i < AUTO_KEYS.length; i++){ if(AUTO_KEYS[i][1].test(k)) return AUTO_KEYS[i][0]; }
  return '';
}
function autoMoney(s){
  var m = String(s || '').match(/(?:n\s?\$|nad|zar|\br\b|\$)\s*([0-9][0-9 ,]*(?:\.[0-9]{1,2})?)|([0-9][0-9 ,]*\.[0-9]{2})(?!\d)/i);
  if(!m) return null;
  var n = parseFloat(String(m[1] || m[2]).replace(/[ ,]/g, ''));
  return isFinite(n) && n > 0 ? { value:Math.round(n * 100) / 100, at:m.index, len:m[0].length } : null;
}
function autoNum(s){ var n = parseFloat(String(s || '').replace(/(?:n\s?\$|nad|zar|\$)/ig, '').replace(/[ ,]/g, '')); return isFinite(n) ? n : null; }
function autoClean(s){ return String(s || '').replace(/\s+/g, ' ').replace(/^[\s:;,.\-\u2013\u2022*#>]+|[\s:;,\-\u2013]+$/g, '').trim(); }
function autoTerms(s){ var m = String(s || '').match(/(\d{1,3})\s*days?/i); return m ? Math.min(365, +m[1]) : (/on\s+receipt|immediate/i.test(String(s)) ? 0 : null); }
function autoCsvRows(text){
  var rows = [], row = [], cur = '', q = false, t = String(text || ''), sep = (t.split('\n')[0].split('\t').length > t.split('\n')[0].split(',').length) ? '\t' : (t.split('\n')[0].split(';').length > t.split('\n')[0].split(',').length ? ';' : ',');
  for(var i = 0; i < t.length; i++){
    var ch = t[i];
    if(q){ if(ch === '"' && t[i + 1] === '"'){ cur += '"'; i++; } else if(ch === '"') q = false; else cur += ch; continue; }
    if(ch === '"'){ q = true; continue; }
    if(ch === sep){ row.push(cur); cur = ''; continue; }
    if(ch === '\n' || ch === '\r'){ if(ch === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; continue; }
    cur += ch;
  }
  if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
  return rows.map(function(r){ return r.map(function(c){ return String(c).trim(); }); }).filter(function(r){ return r.some(function(c){ return c; }); });
}
function autoNewClient(){ return { name:'', contact:'', email:'', phone:'', address:[], tin:'', vat:'', reg:'', due:null, items:[], extra:[] }; }
function autoFinishClient(c){
  c.address = c.address.filter(function(x, i, a){ return x && a.indexOf(x) === i; }).join(', ');
  c.items = c.items.filter(function(it){ return it.desc && it.unitPrice > 0; });
  return c;
}
function autoHasContent(c){ return !!(c.name || c.email || c.phone || c.tin || c.items.length); }
/** a table: one header row, then one or more rows per client (a row with no client name belongs to the client above it) */
function autoFromTable(rows){
  var hi = -1, map = null;
  for(var r = 0; r < Math.min(rows.length, 8) && hi < 0; r++){
    var m = {}, n = 0;
    rows[r].forEach(function(h, i){ var k = autoKeyOf(h); if(k && m[k] == null){ m[k] = i; n++; } else if(k === 'address'){ (m.address2 = m.address2 || []).push(i); } });
    if(n >= 2 && (m.name != null || m.email != null)){ hi = r; map = m; }
  }
  if(hi < 0) return null;
  var out = [], cur = null;
  rows.slice(hi + 1).forEach(function(row){
    function g(k){ return map[k] != null ? String(row[map[k]] || '').trim() : ''; }
    var nm = g('name');
    if(nm || !cur){ cur = autoNewClient(); cur.name = nm; out.push(cur); }
    ['contact', 'email', 'phone', 'tin', 'vat', 'reg'].forEach(function(k){ var v = g(k); if(v && !cur[k]) cur[k] = v; });
    var a = g('address'); if(a) cur.address.push(a); (map.address2 || []).forEach(function(i){ if(row[i]) cur.address.push(String(row[i]).trim()); });
    var t = g('terms'); if(t && cur.due == null) cur.due = autoTerms(t);
    var p = map.price != null ? autoNum(row[map.price]) : null;
    if(p && p > 0){
      var q = map.qty != null ? autoNum(row[map.qty]) : null;
      cur.items.push({ desc:autoClean(g('desc')) || 'Services', qty:q && q > 0 ? q : 1, unitPrice:Math.round(p * 100) / 100, sure:true, monthly:/month|retainer|p\/m/i.test(String(rows[hi][map.price] || '') + ' ' + g('desc') + ' ' + g('terms')) });
    }
  });
  return out.map(autoFinishClient).filter(autoHasContent);
}
/** a profile or portfolio written as text: "Client name: ...", "Email: ...", and lines with a fee on them */
function autoFromText(text){
  var lines = String(text || '').replace(/\r/g, '').split('\n'), out = [], cur = autoNewClient(), inFees = false;
  function push(){ if(autoHasContent(cur)) out.push(autoFinishClient(cur)); cur = autoNewClient(); inFees = false; }
  lines.forEach(function(raw){
    var line = raw.replace(/\u00a0/g, ' ').trim(); if(!line) return;
    var cells = line.split('\t').map(function(x){ return x.trim(); }).filter(Boolean), key = '', val = '';
    var kv = line.match(/^([A-Za-z][A-Za-z .\/()&'-]{1,40}?)\s*(?::|\s[-\u2013]\s|\t)\s*(.+)$/);
    if(kv && autoKeyOf(kv[1])){ key = autoKeyOf(kv[1]); val = kv[2].trim(); }
    else if(cells.length >= 2 && autoKeyOf(cells[0])){ key = autoKeyOf(cells[0]); val = cells.slice(1).join(' '); }
    if(/^(?:services?|fees?|billing|engagement|scope of (?:work|services)|charges|rates?|pricing|monthly fees?)\b[^:]{0,30}:?\s*$/i.test(line)){ inFees = true; return; }
    if(key === 'name'){ if(cur.name || cur.items.length || cur.email) push(); cur.name = autoClean(val); return; }
    if(key && key !== 'desc' && key !== 'price' && key !== 'qty'){
      if(key === 'address') cur.address.push(autoClean(val));
      else if(key === 'terms'){ if(cur.due == null) cur.due = autoTerms(val); }
      else if(!cur[key]) cur[key] = autoClean(val);
      return;
    }
    var em = line.match(/[^\s@,;<>()]+@[^\s@,;<>()]+\.[a-z]{2,}/i); if(em && !cur.email) cur.email = em[0];
    var mo = autoMoney(line);
    if(!mo){ if(!cur.phone){ var ph = line.match(/(?:\+?264|\b0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}\b/); if(ph) cur.phone = ph[0].trim(); } return; }
    if(AUTO_NOT_FEE.test(line) && !AUTO_FEE_WORD.test(line.replace(AUTO_NOT_FEE, ''))) return;
    var before = line.slice(0, mo.at), after = line.slice(mo.at + mo.len), qty = 1;
    var qm = before.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?:x|\u00d7|hours?|hrs?|units?|months?|days?|sessions?)\b/i) || after.match(/\bx\s*(\d+(?:\.\d+)?)\b/i);
    if(qm){ qty = parseFloat(qm[1]) || 1; before = before.replace(qm[0], ' '); }
    var desc = autoClean(before.replace(/\b(?:at|@|for|of|is|=|costs?|price|fee)\s*$/i, '')) || autoClean(after.replace(/^\s*(?:per\s+\w+|p\/m|pm|each|excl\.?|incl\.?)\b/i, ''));
    desc = desc.replace(/\s*\(?\s*(?:excl|incl)\.?\s*vat\s*\)?/i, '').trim();
    if(!desc || /^(?:(?:sub ?|grand )?total|amount due|balance due)\b|^vat\b(?!\s+returns?)/i.test(desc)) return;
    cur.items.push({ desc:desc.charAt(0).toUpperCase() + desc.slice(1), qty:qty, unitPrice:mo.value, sure:inFees || AUTO_FEE_WORD.test(line), monthly:/per\s+month|p\/m|\bpm\b|(?:^|[^\w-])monthly|retainer|a month/i.test(line) });
  });
  push();
  return out;
}
/** every client found in a file's text. isTable is true for CSV and Excel. */
function autoClientsFrom(text, isTable){
  var t = String(text || ''); if(!t.trim()) return [];
  var rows = autoCsvRows(t), tab = (isTable || rows.filter(function(r){ return r.length >= 3; }).length >= 2) ? autoFromTable(rows) : null;
  var list = (tab && tab.length) ? tab : autoFromText(t);
  list.forEach(function(c){
    c.match = c.name ? (function(){ var q = c.name.toLowerCase(), m = (State.customers || []).filter(function(x){ return String(x.name || '').trim().toLowerCase() === q; }); return m.length === 1 ? m[0] : null; })() : null;
    if(!c.match && c.email) c.match = (State.customers || []).find(function(x){ return x.email && String(x.email).toLowerCase() === c.email.toLowerCase(); }) || null;
  });
  return list.slice(0, 60);
}
/* ---- reading the file ---- */
function autoZipEntry(buf, want){
  var u = new Uint8Array(buf), dv = new DataView(buf), n = u.length, e = -1, k, out = {};
  for(k = n - 22; k >= Math.max(0, n - 65600); k--){ if(dv.getUint32(k, true) === 0x06054b50){ e = k; break; } }
  if(e < 0) return Promise.reject(new Error('notzip'));
  var cnt = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true), list = [];
  for(k = 0; k < cnt && off + 46 <= n; k++){
    var nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true);
    var name = new TextDecoder().decode(u.subarray(off + 46, off + 46 + nl));
    if(want.test(name)) list.push({ name:name, method:dv.getUint16(off + 10, true), csize:dv.getUint32(off + 20, true), lh:dv.getUint32(off + 42, true) });
    off += 46 + nl + xl + cl;
  }
  return Promise.all(list.map(function(f){
    var lh = f.lh, st = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true), data = u.subarray(st, st + f.csize);
    if(f.method === 0) return Promise.resolve([f.name, new TextDecoder().decode(data)]);
    if(f.method !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('nosupport'));
    var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(data); w.close();
    return new Response(ds.readable).arrayBuffer().then(function(ab){ return [f.name, new TextDecoder().decode(ab)]; });
  })).then(function(pairs){ pairs.forEach(function(p){ out[p[0]] = p[1]; }); return out; });
}
function autoXmlText(s){ return String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function(_, d){ return String.fromCharCode(+d); }).replace(/&amp;/g, '&'); }
/** Word: table cells are kept apart with a tab and each table row is a line, so a two column profile table reads as "Email<tab>x" */
function autoDocxText(buf){
  return autoZipEntry(buf, /^word\/document\.xml$/).then(function(f){
    var x = f['word/document.xml']; if(!x) throw new Error('nodoc');
    return autoXmlText(x.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:tc>/g, '\u0001').replace(/<\/w:tr>/g, '\n').replace(/<\/w:p>/g, '\u0002'))
      .replace(/\u0002\u0001/g, '\t').replace(/\u0002/g, '\n').replace(/\u0001/g, '\t').replace(/\t+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  });
}
/** Excel: the first sheet as tab separated rows */
function autoXlsxText(buf){
  return autoZipEntry(buf, /^xl\/(?:sharedStrings\.xml|worksheets\/sheet1\.xml)$/).then(function(f){
    var sh = f['xl/worksheets/sheet1.xml']; if(!sh) throw new Error('nosheet');
    var ss = []; String(f['xl/sharedStrings.xml'] || '').replace(/<si>([\s\S]*?)<\/si>/g, function(_, x){ ss.push(autoXmlText(x.replace(/<rPh[\s\S]*?<\/rPh>/g, ''))); return ''; });
    var rows = [];
    sh.replace(/<row[^>]*>([\s\S]*?)<\/row>/g, function(_, r){
      var cells = [];
      r.replace(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, function(__, attrs, inner){
        var ref = (attrs.match(/r="([A-Z]+)\d+"/) || [])[1] || '', col = 0; for(var i = 0; i < ref.length; i++) col = col * 26 + ref.charCodeAt(i) - 64;
        var ty = (attrs.match(/t="(\w+)"/) || [])[1] || '', v = ((inner || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1], txt = '';
        if(ty === 's') txt = ss[+v] || ''; else if(ty === 'inlineStr') txt = autoXmlText((inner || '').replace(/<\/t>/g, '')); else if(v != null) txt = autoXmlText(v);
        cells[(col || cells.length + 1) - 1] = String(txt).replace(/[\t\n]/g, ' ');
        return '';
      });
      rows.push(Array.from(cells, function(c){ return c || ''; }).join('\t'));
      return '';
    });
    return rows.join('\n');
  });
}
var _autoPdfLoad = null;
function autoPdfLib(){
  if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if(_autoPdfLoad) return _autoPdfLoad;
  _autoPdfLoad = new Promise(function(ok, no){
    var s = document.createElement('script'); s.src = AUTO_PDFJS; s.async = true;
    s.onload = function(){ if(window.pdfjsLib){ try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc = AUTO_PDFJS_WORKER; }catch(e){} ok(window.pdfjsLib); } else no(new Error('nopdf')); };
    s.onerror = function(){ _autoPdfLoad = null; no(new Error('offline')); };
    document.head.appendChild(s);
  });
  return _autoPdfLoad;
}
/** PDF: the words of each page, put back into lines by their height on the page and their order across it */
function autoPdfTextFromPages(pages){
  return pages.map(function(items){
    var rows = [];
    items.forEach(function(it){
      if(!it || typeof it.str !== 'string' || !it.str.trim()) return;
      var y = Math.round(it.transform[5]), x = it.transform[4], row = rows.find(function(r){ return Math.abs(r.y - y) <= 3; });
      if(!row){ row = { y:y, parts:[] }; rows.push(row); }
      row.parts.push({ x:x, w:it.width || 0, s:it.str });
    });
    rows.sort(function(a, b){ return b.y - a.y; });
    return rows.map(function(r){
      r.parts.sort(function(a, b){ return a.x - b.x; });
      var out = '', end = null;
      r.parts.forEach(function(p){ if(end != null){ var gap = p.x - end; out += gap > 24 ? '\t' : (gap > 1 || !/\s$/.test(out) ? ' ' : ''); } out += p.s; end = p.x + p.w; });
      return out.replace(/ {2,}/g, ' ').trim();
    }).join('\n');
  }).join('\n\n');
}
function autoPdfText(buf){
  return autoPdfLib().then(function(lib){
    return lib.getDocument({ data:new Uint8Array(buf), isEvalSupported:false, disableFontFace:true }).promise.then(function(pdf){
      var n = Math.min(pdf.numPages, 40), jobs = [];
      for(var i = 1; i <= n; i++) jobs.push(pdf.getPage(i).then(function(pg){ return pg.getTextContent().then(function(tc){ return tc.items; }); }));
      return Promise.all(jobs).then(autoPdfTextFromPages);
    });
  });
}
/** the paperclip: Word, PDF, Excel, CSV and text. Word and text open for editing as before; CSV and Excel can import stock as before. */
function autoAttachPick(done){
  var f = document.createElement('input'); f.type = 'file';
  f.accept = '.csv,.tsv,.txt,.md,.docx,.pdf,.xlsx,image/*,text/csv,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  f.style.display = 'none'; f.id = 'aiAttachFile';
  f.addEventListener('change', function(){
    var file = f.files && f.files[0]; if(!file) return;
    var nm = String(file.name || ''), kind = /\.docx$/i.test(nm) ? 'docx' : /\.pdf$/i.test(nm) ? 'pdf' : /\.xlsx$/i.test(nm) ? 'xlsx' : /\.(txt|md)$/i.test(nm) ? 'txt' : /\.xls$|\.doc$/i.test(nm) ? 'old' : /\.(png|jpe?g|webp|heic|gif)$/i.test(nm) ? 'img' : 'csv';
    if(kind === 'old'){ toast(tr('Save it as a newer Word (.docx) or Excel (.xlsx) file, then attach it again.')); return; }
    if(kind === 'img'){ if(typeof smInvFromFile === 'function' && typeof smStaff === 'function' && smStaff()){ smInvFromFile(file); return; } toast(tr('A photo has no text Pesa can read. Attach the Word, PDF or Excel file instead.')); return; }
    var big = kind === 'csv' || kind === 'txt' ? 400000 : 8000000;
    if(file.size > big){ toast(tr('That file is too big.') + ' ' + tr(big > 1000000 ? 'Use a file under 8 MB.' : 'Use a file under 400 KB.')); return; }
    function take(t, table){
      _ai.doc = t; _ai.docName = nm.slice(0, 60); _ai.docText = !table;
      var cl = []; try{ cl = autoClientsFrom(t, table); }catch(e){ cl = []; }
      AUTO.cf = cl.length ? { at:Date.now(), name:_ai.docName, clients:cl, offered:false } : null;
      done(_ai.docName);
      if(AUTO.cf && table){ var stock = false; try{ stock = stkIsStockFile(t); }catch(e){} if(!stock) setTimeout(function(){ autoOfferClients(); }, 400); }
    }
    var r = new FileReader();
    r.onerror = function(){ toast(tr('I could not read that file.')); };
    if(kind === 'csv' || kind === 'txt'){
      r.onload = function(){ var t = String(r.result || ''); if(/\u0000/.test(t.slice(0, 2000))){ toast(tr('That does not look like a CSV or text file.')); return; } take(kind === 'txt' ? t : t.replace(/\t/g, ','), kind !== 'txt'); };
      r.readAsText(file); return;
    }
    r.onload = function(){
      var buf = r.result, job = kind === 'docx' ? autoDocxText(buf) : kind === 'xlsx' ? autoXlsxText(buf) : autoPdfText(buf);
      if(kind === 'pdf') toast(tr('Reading the PDF...'));
      job.then(function(t){
        t = String(t || '').trim();
        if(!t){ toast(tr(kind === 'pdf' ? 'This PDF has no text to read. It is probably a scan or a photo. Attach the Word or Excel file, or a PDF saved from Word.' : 'That file has no text in it.')); return; }
        take(kind === 'xlsx' ? t.split('\n').map(function(l){ return l.split('\t').map(function(c){ return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n') : t.slice(0, 120000), kind === 'xlsx');
      }, function(e){
        var m = String(e && e.message || '');
        toast(tr(kind === 'pdf' ? (m === 'offline' ? 'Reading a PDF needs the internet the first time. Connect and try again.' : 'I could not read that PDF. If it has a password, remove it and try again.') : 'I could not read that file. Save it again as ' + (kind === 'docx' ? '.docx' : '.xlsx') + ' and try again.'));
      });
    };
    r.readAsArrayBuffer(file);
  });
  document.body.appendChild(f); f.click(); setTimeout(function(){ try{ f.remove(); }catch(e){} }, 60000);
}
function autoClientsSummary(cl){
  var inv = cl.filter(function(c){ return c.items.length; }).length;
  return cl.length + ' ' + tr(cl.length === 1 ? 'client' : 'clients') + ', ' + inv + ' ' + tr(inv === 1 ? 'with fees to invoice' : 'with fees to invoice');
}
function autoOfferClients(){
  var cf = AUTO.cf; if(!cf || !autoStaff()) return;
  cf.offered = true;
  var lines = cf.clients.slice(0, 6).map(function(c){ return (c.name || tr('Name not found')) + (c.items.length ? ': ' + c.items.length + ' ' + tr(c.items.length === 1 ? 'fee' : 'fees') + ', ' + fmtMoney(btItemsTotal(c.items)) : ': ' + tr('no fees found')); });
  if(typeof agDock === 'function') agDock(tr('Finance agent: I read') + ' ' + cf.name + ' ' + tr('and found') + ' ' + autoClientsSummary(cf.clients) + '. ' + tr('Check them and make the invoices?'), lines, tr('Check and make invoices'), function(){ setTimeout(function(){ autoOpenClientSheet(cf.clients); }, 250); return tr('Opening the check page. Nothing is saved until you confirm.'); });
  else toast(tr('Say: make invoices from my file'));
}
/** the check page: every client with its details and fee lines, all editable. Nothing is saved until Confirm. */
function autoOpenClientSheet(clients){
  clients = clients || (AUTO.cf && AUTO.cf.clients) || [];
  if(!clients.length){ toast(tr('No clients were found in the file')); return; }
  var html = '<div class="sheet-head"><h2>' + tr('Invoices from your client file') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Pesa read these from the file. Check every name and amount, fill in anything missing, and untick what should not be billed. Nothing is saved until you tap Make the invoices.') + '</div>' +
    clients.map(function(c, i){
      var items = c.items.length ? c.items : [{ desc:'', qty:1, unitPrice:0, sure:true }];
      return '<div class="card" data-acl="' + i + '" style="padding:10px;margin-bottom:12px;">' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:700;"><input type="checkbox" data-acon' + (c.items.length ? ' checked' : '') + ' style="width:auto;">' + tr('Make an invoice for this client') + '</label>' +
        '<div class="field"><label>' + tr('Client name') + '</label><input data-af="name" value="' + esc(c.name) + '" placeholder="' + esc(tr('Not found in the file, please type it')) + '"></div>' +
        '<div class="field-row"><div class="field"><label>' + tr('Email') + '</label><input data-af="email" type="email" value="' + esc(c.email) + '"></div><div class="field"><label>' + tr('Phone') + '</label><input data-af="phone" type="tel" value="' + esc(c.phone) + '"></div></div>' +
        '<div class="field"><label>' + tr('Address') + '</label><input data-af="address" value="' + esc(c.address) + '"></div>' +
        '<div class="field-row"><div class="field"><label>' + tr('Client TIN') + '</label><input data-af="tin" value="' + esc(c.tin || c.vat) + '"></div><div class="field"><label>' + tr('Due in days') + '</label><input data-af="due" type="number" inputmode="numeric" value="' + (c.due != null ? c.due : '') + '" placeholder="' + esc(tr('optional')) + '"></div></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin:4px 0 8px;"><input type="checkbox" data-af="monthly"' + (c.items.some(function(it){ return it.monthly; }) ? ' checked' : '') + ' style="width:auto;"> ' + tr('Bill this client every month (Blaze makes the next invoice each month when you confirm)') + '</label>' +
        (c.contact ? '<div style="font-size:12px;color:var(--text-muted);margin:-4px 0 6px;">' + tr('Contact person') + ': ' + esc(c.contact) + '</div>' : '') +
        '<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">' + (c.match ? tr('Already a saved customer') + ': ' + esc(c.match.name) : tr('New client. They are saved as a customer when the invoice is made.')) + '</div>' +
        '<div class="section-title" style="margin-top:6px;">' + tr('Lines to bill') + '</div>' +
        items.map(function(it, j){
          return '<div class="field-row" data-ait="' + j + '" style="align-items:center;"><input type="checkbox" data-aion' + (it.sure !== false ? ' checked' : '') + ' style="width:auto;flex:0 0 auto;">' +
            '<div class="field" style="flex:3;"><input data-ai="desc" value="' + esc(it.desc) + '" placeholder="' + esc(tr('What you bill for')) + '"></div>' +
            '<div class="field" style="flex:1;"><input data-ai="qty" type="number" inputmode="decimal" step="any" value="' + (it.qty || 1) + '"></div>' +
            '<div class="field" style="flex:1.4;"><input data-ai="price" type="number" inputmode="decimal" step="0.01" value="' + (it.unitPrice || '') + '" placeholder="0.00"></div></div>';
        }).join('') +
        (c.items.some(function(it){ return it.sure === false; }) ? '<div style="font-size:12px;color:var(--text-muted);">' + tr('Unticked lines had an amount but did not look like a fee. Tick them if they should be billed.') + '</div>' : '') +
      '</div>';
    }).join('') +
    '<label style="display:flex;gap:8px;align-items:center;margin:10px 0;"><input type="checkbox" id="aclAcc" checked style="width:18px;height:18px;"> ' + tr('Put the invoices on the clients\u2019 accounts (what they owe and the books)') + '</label>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="aclGo" type="button">' + tr('Make the invoices') + '</button></div>' +
    '<div class="actions" style="margin-top:8px;"><button class="btn btn-ghost btn-block" id="aclX" type="button">' + tr('Cancel') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#aclX').addEventListener('click', closeModal);
  ov.querySelector('#aclGo').addEventListener('click', function(){
    var jobs = [], probs = [];
    ov.querySelectorAll('[data-acl]').forEach(function(card){
      if(!card.querySelector('[data-acon]').checked) return;
      var i = +card.getAttribute('data-acl'), src = clients[i], v = function(k){ var e = card.querySelector('[data-af="' + k + '"]'); return e ? String(e.value || '').trim() : ''; };
      var items = [];
      card.querySelectorAll('[data-ait]').forEach(function(r){
        if(!r.querySelector('[data-aion]').checked) return;
        var d = String(r.querySelector('[data-ai="desc"]').value || '').trim(), q = parseFloat(r.querySelector('[data-ai="qty"]').value) || 0, p = parseFloat(r.querySelector('[data-ai="price"]').value) || 0;
        if(d && q > 0 && p > 0) items.push({ desc:d, qty:q, unitPrice:Math.round(p * 100) / 100 });
      });
      var name = v('name'), email = v('email');
      if(!name){ probs.push(tr('A client has no name. Type it or untick that client.')); return; }
      if(email && typeof looksLikeEmail === 'function' && !looksLikeEmail(email)){ probs.push(name + ': ' + tr('the email address does not look right.')); return; }
      if(!items.length){ probs.push(name + ': ' + tr('no line with a description, quantity and price is ticked.')); return; }
      var mon = card.querySelector('[data-af="monthly"]'), due = v('due'); jobs.push({ monthly:!!(mon && mon.checked), src:src, name:name, email:email, phone:v('phone'), address:v('address'), tin:v('tin'), due:due === '' ? null : Math.max(0, Math.min(365, parseInt(due, 10) || 0)), items:items, contact:src.contact || '' });
    });
    if(probs.length){ toast(probs[0]); return; }
    if(!jobs.length){ toast(tr('Tick at least one client')); return; }
    var tot = jobs.reduce(function(a, j){ return a + btItemsTotal(j.items); }, 0), newC = jobs.filter(function(j){ return !j.src.match; }).length;
    confirmSheet(tr('Make') + ' ' + jobs.length + ' ' + tr(jobs.length === 1 ? 'invoice?' : 'invoices?'), tr('Total') + ' ' + fmtMoney(tot) + '. ' + (newC ? newC + ' ' + tr(newC === 1 ? 'new client is saved as a customer.' : 'new clients are saved as customers.') + ' ' : '') + tr('The invoices are numbered and saved in Invoices. Nothing is sent.') + (jobs.some(function(j){ return j.monthly; }) ? ' ' + tr('Clients ticked for every month get a monthly invoice from next month.') : ''), tr('Make the invoices'), function(){
      var made = autoMakeClientInvoices(jobs, ov.querySelector('#aclAcc') ? ov.querySelector('#aclAcc').checked : false);
      if(made.length === 1){ setTimeout(function(){ try{ docFinishInvoice(made[0].draft, made[0].cid); }catch(e){} }, 300); }
      else toast(made.length + ' ' + tr('invoices made') + ': ' + made.map(function(m){ return m.draft.number; }).join(', '));
      if(AUTO.cf) AUTO.cf = null;
    }, false);
  });
}
/** saves new clients as customers and makes one invoice each. Only called after Confirm. */
function autoMakeClientInvoices(jobs, onAccount){
  var made = [];
  jobs.forEach(function(j){
    var c = j.src.match, cid = c ? c.id : null, isNew = !c;
    if(!c){
      var ref = refs.customers.doc(); cid = ref.id;
      ref.set({ name:j.name, phone:j.phone, email:j.email, address:j.address, idNumber:'', tin:j.tin, notes:j.contact ? 'Contact person: ' + j.contact : '', creditLimit:0, balance:0, createdAt:new Date().toISOString() });
      try{ logAudit('create', 'customer', cid, 'Customer ' + j.name + ' saved from a client file after Confirm'); }catch(e){}
      c = { id:cid, name:j.name, phone:j.phone, email:j.email, address:j.address, tin:j.tin, balance:0 };
    }
    if(!isNew){
      var patch = {}; if(!c.email && j.email) patch.email = j.email; if(!c.phone && j.phone) patch.phone = j.phone; if(!c.address && j.address) patch.address = j.address; if(!c.tin && j.tin) patch.tin = j.tin;
      if(Object.keys(patch).length){ try{ refs.customers.doc(c.id).update(patch); }catch(e){} }
    }
    var dk = todayKey(), dueKey = j.due != null && j.due > 0 ? todayKey(new Date(Date.now() + j.due * 86400000)) : '';
    var draft = { number:docNumberNext('INV', true), servedBy:servedByName({}), billToName:j.name, billToContact:[j.contact ? 'Attn: ' + j.contact : '', j.phone, j.email, j.address].filter(Boolean).join('\n'), billToTin:j.tin || '',
      dateStr:dk, dueDateStr:dueKey, notes:'', received:null, items:j.items.map(function(i){ return { id:uid(), desc:i.desc, qty:i.qty, unitPrice:i.unitPrice, productId:null }; }) };
    if(onAccount){ draft.payMethod = 'credit'; AUTO.invSeen['n:' + draft.number] = 1; }
    commitInvoiceNumber(draft, 'invoice', cid);
    if(onAccount){ var iid = (typeof _invRecIds !== 'undefined' && _invRecIds['invoice|' + draft.number]) || null; if(iid) autoPutOnAccount({ id:iid, number:draft.number, items:draft.items, dateStr:dk, createdAt:new Date().toISOString(), billToName:j.name }, c); }
    try{ logAudit('create', 'invoice', draft.number, 'Invoice ' + draft.number + ' for ' + j.name + ', ' + fmtMoney(btItemsTotal(j.items)) + ' made from a client file after Confirm'); }catch(e){}
    if(j.monthly){ var nx = new Date(); nx.setMonth(nx.getMonth() + 1); try{ autoSaveRecurring(j.name, c, j.items, todayKey(nx)); }catch(e){} }
    made.push({ draft:draft, cid:cid });
  });
  try{ syncNowSafe(); }catch(e){}
  return made;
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
        var rc = autoRecDue();
        if(rc.length) items = items.concat([sdItem('warn', tr('Monthly invoices to customers due') + ': ' + sdNames(rc.map(function(r){ return r.billToName || ''; })), '', 'auto-rec', 'Make them')]);
        var sd = autoSupDue(now || new Date());
        if(sd.length) items = items.concat([sdItem('warn', tr('Monthly supplier bills due') + ', ' + fmtMoney(autoRepeatTotal(sd)) + ': ' + sdNames(sd.map(function(x){ return autoSupName(x.e.supplierId); })), '', 'auto-sup', 'Record them')]);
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
  if(typeof aiAttachPick === 'function') aiAttachPick = autoAttachPick;
  if(typeof agentParse === 'function'){
    var ap = agentParse;
    agentParse = function(raw){ var r = null; try{ r = autoParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); };
  }
  try{ window.PesaAuto = { jobs:autoJobs, alerts:autoAlerts, repeatDue:autoRepeatDue, invoices:autoInvNotOnAccount, monthEnd:autoMonthEndItems, parse:autoParse }; }catch(e){}
})();

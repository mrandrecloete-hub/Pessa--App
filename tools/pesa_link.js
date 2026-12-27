/* ================================ PESA LINK (2026-12-18) ================================
 * Every part of Pesa keeps the others up to date, and Blaze's agents work as one team.
 *
 * 1. Live everywhere: Pesa watches every list it keeps (supplier bills and payments, pay runs, quotes, leave, stock counts,
 *    filed months and the rest). When one changes, here or arriving from the connection, the open page and the dashboards
 *    draw again and the Pesa AI Assistant takes another look (stock, customers, wastage, expenses and suppliers now wake it
 *    too, not only sales and tills). It reads the lists Pesa already holds, so it adds no extra listeners.
 * 2. Received order, then the supplier bill: an order marked received with no supplier invoice yet shows in Needs attention
 *    and the Alert centre, and Blaze offers to open the supplier invoice filled in from the order. The owner still taps Save.
 * 3. Till close: cash paid from the drawer for expenses during the shift is filled in for the owner, and cash customers paid
 *    on account into the drawer is counted in what the drawer should hold.
 * 4. Customer payments say how they were paid, so the books put them in cash, bank or wallet (old payments are unchanged).
 * 5. The agents share one picture of the business (window.PesaCtx), hand news to each other after a job ("Stock agent: Bread
 *    is now low") and Blaze does several jobs in a row ("sell 2 bread then record payment 50 from Maria"). Every save, send,
 *    payment and stock change still waits for the owner's Confirm tap. Nothing here sends, pays or deletes by itself.
 * Not here yet, said honestly: records do not travel between phones until the cloud connection is set up.
 */
var LINK = { ver:0, refs:{}, po:{}, recvAt:0, pend:false, chain:[], total:0, running:false, step:'', stepAt:0, timer:0, snap:null };
/* lists whose own listener does not draw the page again; Pesa Link draws it for them */
var LK_DRAW = ['supplierInvoices','supplierPayments','supplierStatements','payRuns','quotes','recurring','loyaltyLog','hrLeave','hrNotes','entTransfers','channelLogs',
  'accountingPeriods','stockMoves','stockTakes','posBatches','clockLogs','tips','calEvents','agentNotes','workReports','deletedRecords'];
/* lists that should wake the Pesa AI Assistant when they change */
var LK_WAKE = ['products','customers','expenses','wastage','purchaseOrders','supplierInvoices','supplierPayments','invoices','payRuns','stockMoves','stockTakes'];
var LK_ALL = LK_DRAW.concat(LK_WAKE).filter(function(k, i, a){ return a.indexOf(k) === i; }).concat(['sales','tillSessions']);

function lkTyping(){
  var a = document.activeElement;
  return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest('#content'));
}
function lkVisible(){ var app = document.getElementById('app'); return !!(app && app.style.display !== 'none' && State.session); }
function lkWatch(){
  try{
    var changed = [];
    LK_ALL.forEach(function(k){ var v = State[k]; if(!Array.isArray(v)) return; if(LINK.refs[k] !== undefined && LINK.refs[k] !== v) changed.push(k); LINK.refs[k] = v; });
    lkPoReceived();
    if(!changed.length){ if(LINK.pend && !lkTyping() && lkVisible()){ LINK.pend = false; renderSoon(); } return; }
    LINK.ver++;
    if(changed.some(function(k){ return LK_DRAW.indexOf(k) >= 0; })){
      if(lkVisible()){ if(lkTyping()) LINK.pend = true; else renderSoon(); }
    }
    if(changed.some(function(k){ return LK_WAKE.indexOf(k) >= 0; })){ try{ agentNudge(); }catch(e){} }
    try{ window.dispatchEvent(new CustomEvent('pesa:changed', { detail:{ what:changed, ver:LINK.ver } })); }catch(e){}
  }catch(e){}
}

/* ---- 2. received orders with no supplier invoice yet ---- */
function lkPoNoBill(){
  var linked = {}, cut = Date.now() - 90 * 86400000;
  (State.supplierInvoices || []).forEach(function(i){ if(i.poId) linked[i.poId] = 1; });
  return (State.purchaseOrders || []).filter(function(po){
    if(po.status !== 'received' || linked[po.id] || po.isMock || !po.supplierId) return false;
    var at = new Date(po.receivedAt || po.createdAt || 0).getTime();
    return at >= cut && rcPoTotal(po) > 0 && (State.suppliers || []).some(function(s){ return s.id === po.supplierId; });
  }).sort(function(a, b){ return String(b.receivedAt || b.createdAt || '').localeCompare(String(a.receivedAt || a.createdAt || '')); });
}
function lkSupName(id){ var s = (State.suppliers || []).find(function(x){ return x.id === id; }); return s ? s.name : ''; }
/* opens Add supplier invoice for that order, with the order and its total filled in; the owner types the bill's number and taps Save */
function lkOpenBill(po){
  po = po || lkPoNoBill()[0]; if(!po) return false;
  closeModal();
  setTimeout(function(){
    openSupplierInvoiceSheet(po.supplierId);
    setTimeout(function(){ try{ var s = document.getElementById('siPo'); if(s){ s.value = po.id; s.dispatchEvent(new Event('change', { bubbles:true })); } var n = document.getElementById('siNum'); if(n) n.focus(); }catch(e){} }, 60);
  }, 200);
  return true;
}
/* the owner marked an order received on this phone: Blaze offers the next step */
function lkPoReceived(){
  var now = Date.now();
  (State.purchaseOrders || []).forEach(function(po){
    var was = LINK.po[po.id]; LINK.po[po.id] = po.status;
    if(was === undefined || was === po.status || po.status !== 'received') return;
    if(!LINK.recvAt || now - LINK.recvAt > 30000) return;
    if(!(State.session && isManagerOrOwner()) || !lkPoNoBill().some(function(x){ return x.id === po.id; })) return;
    LINK.recvAt = 0;
    setTimeout(function(){
      try{
        agDock(tr('Suppliers agent: the order from') + ' ' + lkSupName(po.supplierId) + ' ' + tr('is received and your stock went up. Add the supplier invoice so Pesa knows what you owe them.'),
          [tr('Order total') + ': ' + fmtMoney(rcPoTotal(po))], null, null, [tr('Add the supplier invoice'), tr('Later')],
          function(o){ if(o === tr('Later')){ agDock(tr('Fine. It stays in Needs attention until the invoice is added. What next?')); return; } lkOpenBill(po); agDock(tr('Suppliers agent: the invoice is filled in from the order. Type the invoice number and tap Save invoice.')); });
      }catch(e){}
    }, 1300);
  });
}
document.addEventListener('click', function(e){ try{ if(e.target && e.target.closest && e.target.closest('#poMarkReceivedBtn')) LINK.recvAt = Date.now(); }catch(x){} }, true);

/* ---- 3. till close: drawer expenses and cash paid on account ---- */
function lkTillOpenCount(){ return (State.tillSessions || []).filter(function(t){ return t.status === 'open'; }).length; }
function lkTillDrawerExpenses(session){
  if(!session || !session.openedAt) return { total:0, n:0 };
  var from = new Date(session.openedAt).getTime(), one = lkTillOpenCount() <= 1, list = (State.expenses || []).filter(function(e){
    if((e.paidFrom || '') !== 'Cash drawer') return false;
    if(e.tillId) return e.tillId === session.id;
    var at = new Date(e.createdAt || 0).getTime();
    return one && at >= from && (!session.closedAt || at <= new Date(session.closedAt).getTime());
  });
  return { total:mRound2(list.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0)), n:list.length };
}
function lkTillCashIn(session){ return mRound2(Number(session && session.customerCashIn) || 0); }
/* called from the Close till screen */
function linkTillPrefill(ov, session){
  var x = lkTillDrawerExpenses(session), cin = lkTillCashIn(session), po = ov.querySelector('#tcPayout'), notes = [];
  if(x.total > 0 && po && !po.value){ po.value = x.total; notes.push(tr('Cash paid out is filled in from') + ' ' + x.n + ' ' + tr(x.n === 1 ? 'expense' : 'expenses') + ' ' + tr('paid from the cash drawer during this shift. Change it if more was paid out.')); }
  if(cin > 0) notes.push(tr('What the drawer should hold includes') + ' ' + fmtMoney(cin) + ' ' + tr('cash that customers paid on their account during this shift.'));
  if(notes.length && po){
    var d = document.createElement('div'); d.id = 'tcLinkNote'; d.style.cssText = 'font-size:12px;color:var(--text-muted);margin:-4px 0 8px;'; d.textContent = notes.join(' ');
    var f = po.closest('.field'); if(f && f.parentNode) f.parentNode.insertBefore(d, f.nextSibling);
  }
  if(x.total > 0 && po) try{ po.dispatchEvent(new Event('input', { bubbles:true })); }catch(e){}
}
/* a customer paid cash on account into this phone's open till: the till remembers it so the cash up still balances */
function linkCashIntoTill(amt){
  var cur = State.till && State.till.current;
  if(!cur || !(amt > 0)) return false;
  refs.tills.doc(cur.id).update({ customerCashIn:mRound2((Number(cur.customerCashIn) || 0) + amt) });
  return true;
}
var LK_PAY_METHODS = [['', 'Not recorded'], ['Cash', 'Cash'], ['Bank transfer', 'Bank transfer or EFT'], ['Card', 'Card'], ['Mobile wallet', 'Mobile wallet']];
function linkPayMethodHtml(){
  return '<div class="field"><label>' + tr('How was it paid?') + '</label><select id="payMethod">' + LK_PAY_METHODS.map(function(m){ return '<option value="' + m[0] + '">' + esc(tr(m[1])) + '</option>'; }).join('') + '</select></div>';
}
function linkPayMethodOf(text){
  var s = String(text || '').toLowerCase();
  if(/\b(?:e-?wallet|wallet|mobile money|blue ?wallet|easy ?wallet|pay ?to ?cell)\b/.test(s)) return 'Mobile wallet';
  if(/\b(?:eft|bank|transfer|deposit)\b/.test(s)) return 'Bank transfer';
  if(/\bcard\b/.test(s)) return 'Card';
  if(/\bcash\b/.test(s)) return 'Cash';
  return '';
}

/* ---- 5a. one picture of the business that every agent reads ---- */
var _lkCtx = { ver:-1, at:0, v:null };
function linkCtx(){
  if(_lkCtx.v && _lkCtx.ver === LINK.ver && Date.now() - _lkCtx.at < 60000) return _lkCtx.v;
  var t = todayKey(), c = { at:new Date().toISOString() };
  var sales = (State.sales || []).filter(function(s){ return s.createdAt && todayKey(new Date(s.createdAt)) === t && !s.refunded && s.status !== 'void'; });
  c.salesToday = { n:sales.length, total:mRound2(sales.reduce(function(a, s){ return a + (Number(s.total) || 0); }, 0)) };
  var prods = (State.products || []).filter(function(p){ return !p.isMock && !p.isService && p.stockQty != null; });
  c.out = prods.filter(function(p){ return p.stockQty <= 0; }).map(function(p){ return p.name; });
  c.low = prods.filter(function(p){ return p.stockQty > 0 && p.stockQty <= lowThresholdOf(p); }).map(function(p){ return p.name + ' (' + p.stockQty + ')'; });
  var owe = (State.customers || []).filter(function(x){ return (Number(x.balance) || 0) > 0.004; });
  c.customersOwe = { n:owe.length, total:mRound2(owe.reduce(function(a, x){ return a + (Number(x.balance) || 0); }, 0)) };
  c.overLimit = owe.filter(function(x){ var l = Number(x.creditLimit) || 0; return l > 0 && x.balance > l; }).map(function(x){ return x.name; });
  var supOwed = 0; (State.suppliers || []).forEach(function(s){ try{ var d = rcSupplierData(s.id); if(d.owed > 0) supOwed += d.owed; }catch(e){} });
  c.suppliersOwed = mRound2(supOwed);
  c.noBill = lkPoNoBill().map(function(po){ return lkSupName(po.supplierId) + ' ' + fmtMoney(rcPoTotal(po)); });
  c.openTills = (State.tillSessions || []).filter(function(x){ return x.status === 'open'; }).map(function(x){ return x.cashierName || ''; });
  var ex = (State.expenses || []).filter(function(e){ return String(todayKey(new Date(e.createdAt || 0))).slice(0, 7) === t.slice(0, 7); });
  c.expensesMonth = mRound2(ex.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0));
  c.overdueInvoices = (State.invoices || []).filter(function(i){ return i.type === 'invoice' && !i.paid && i.status !== 'paid' && i.status !== 'void' && i.status !== 'cancelled' && i.dueDateStr && i.dueDateStr < t; }).length;
  c.notes = (State.agentNotes || []).filter(function(n){ return n.status !== 'dismissed' && n.status !== 'done'; }).length;
  _lkCtx = { ver:LINK.ver, at:Date.now(), v:c };
  return c;
}
function lkNames(list){ return list.length ? list.slice(0, 3).join(', ') + (list.length > 3 ? ' ' + tr('and') + ' ' + (list.length - 3) + ' ' + tr('more') : '') : ''; }
function linkTeamStatus(){
  var c = linkCtx(), L = [];
  L.push(tr('Sell agent') + ': ' + c.salesToday.n + ' ' + tr(c.salesToday.n === 1 ? 'sale today' : 'sales today') + ', ' + fmtMoney(c.salesToday.total) + '.');
  L.push(tr('Stock agent') + ': ' + (c.out.length || c.low.length ? (c.out.length ? c.out.length + ' ' + tr('out of stock') + ' (' + lkNames(c.out) + ')' : '') + (c.out.length && c.low.length ? ', ' : '') + (c.low.length ? c.low.length + ' ' + tr('running low') + ' (' + lkNames(c.low) + ')' : '') + '.' : tr('nothing is low.')));
  L.push(tr('Customers agent') + ': ' + (c.customersOwe.n ? c.customersOwe.n + ' ' + tr(c.customersOwe.n === 1 ? 'customer owes' : 'customers owe') + ' ' + fmtMoney(c.customersOwe.total) + (c.overLimit.length ? ', ' + tr('over their limit') + ': ' + lkNames(c.overLimit) : '') + '.' : tr('nobody owes you anything.')));
  L.push(tr('Suppliers agent') + ': ' + tr('you owe suppliers') + ' ' + fmtMoney(c.suppliersOwed) + (c.noBill.length ? '. ' + tr('Received orders with no supplier invoice yet') + ': ' + lkNames(c.noBill) : '') + '.');
  L.push(tr('Expenses agent') + ': ' + fmtMoney(c.expensesMonth) + ' ' + tr('spent this month.'));
  L.push(tr('Till agent') + ': ' + (c.openTills.length ? c.openTills.length + ' ' + tr(c.openTills.length === 1 ? 'till open' : 'tills open') : tr('no till is open')) + '.');
  if(c.overdueInvoices) L.push(tr('Invoices') + ': ' + c.overdueInvoices + ' ' + tr('past their due date.'));
  if(c.notes) L.push(tr('Pesa AI Assistant') + ': ' + c.notes + ' ' + tr(c.notes === 1 ? 'note waiting in the Alert centre.' : 'notes waiting in the Alert centre.'));
  return { text:tr('Here is the whole team on one page. Every agent reads the same records, so they all agree.'), lines:L };
}

/* ---- 5b. hand-offs: after a job, the agent whose part it touched says what it means for them ---- */
function lkSnap(){
  var s = { stock:{}, bal:{}, po:{}, si:{}, ex:{}, wa:{} };
  (State.products || []).forEach(function(p){ if(p.stockQty != null) s.stock[p.id] = p.stockQty; });
  (State.customers || []).forEach(function(c){ s.bal[c.id] = Number(c.balance) || 0; });
  (State.purchaseOrders || []).forEach(function(p){ s.po[p.id] = p.status; });
  (State.supplierInvoices || []).forEach(function(i){ s.si[i.id] = 1; });
  (State.expenses || []).forEach(function(e){ s.ex[e.id] = 1; });
  (State.wastage || []).forEach(function(w){ s.wa[w.id] = 1; });
  return s;
}
function linkHandoffs(s){
  var L = []; if(!s) return L;
  var low = (State.products || []).filter(function(p){ return s.stock[p.id] != null && p.stockQty != null && p.stockQty < s.stock[p.id] && p.stockQty <= lowThresholdOf(p); });
  if(low.length) L.push(tr('Stock agent') + ': ' + low.slice(0, 3).map(function(p){ return p.name + ' ' + (p.stockQty <= 0 ? tr('is out of stock') : tr('is low') + ' (' + p.stockQty + ' ' + tr('left') + ')'); }).join(', ') + '. ' + tr('Say: what should I reorder'));
  (State.customers || []).forEach(function(c){
    var b = Number(c.balance) || 0, was = s.bal[c.id];
    if(was == null || Math.abs(b - was) < 0.005) return;
    var lim = Number(c.creditLimit) || 0;
    L.push(tr('Customers agent') + ': ' + c.name + ' ' + (b <= 0.004 ? tr('is fully paid up.') : tr('now owes') + ' ' + fmtMoney(b) + (lim > 0 && b > lim ? ', ' + tr('over the credit limit of') + ' ' + fmtMoney(lim) : '') + '.'));
  });
  (State.purchaseOrders || []).forEach(function(p){
    if(p.status === 'received' && s.po[p.id] && s.po[p.id] !== 'received' && lkPoNoBill().some(function(x){ return x.id === p.id; }))
      L.push(tr('Suppliers agent') + ': ' + tr('the order from') + ' ' + lkSupName(p.supplierId) + ' ' + tr('is received. Say: add the supplier invoice for the last order'));
  });
  (State.supplierInvoices || []).forEach(function(i){
    if(s.si[i.id]) return;
    try{ L.push(tr('Suppliers agent') + ': ' + tr('you now owe') + ' ' + lkSupName(i.supplierId) + ' ' + fmtMoney(rcSupplierData(i.supplierId).owed) + '.'); }catch(e){}
  });
  if((State.expenses || []).some(function(e){ return !s.ex[e.id]; })){
    var mk = todayKey().slice(0, 7), mt = (State.expenses || []).filter(function(e){ return todayKey(new Date(e.createdAt || 0)).slice(0, 7) === mk; }).reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0);
    L.push(tr('Expenses agent') + ': ' + fmtMoney(mRound2(mt)) + ' ' + tr('spent this month so far, and the books have it.'));
  }
  (State.wastage || []).forEach(function(w){
    if(s.wa[w.id]) return;
    var p = (State.products || []).find(function(x){ return x.id === w.productId; });
    if(p && p.stockQty != null) L.push(tr('Stock agent') + ': ' + p.name + ' ' + tr('has') + ' ' + p.stockQty + ' ' + tr('left after the write off.'));
  });
  return L.slice(0, 4);
}

/* ---- 5c. several jobs in one go ---- */
var LK_STOP_RE = /\b(?:cancel(?:led)?|stopped|nothing was (?:saved|done|changed|sent)|did not work|did not open|was closed|could not)\b/i;
/* "add 10 milk and change the price of rice to 50": two jobs when each side starts with its own job word. "make an invoice for Maria and add 2 milk" stays one */
var LK_DO = '(?:add|change|raise|lower|increase|rename|receive|record|order|put|stop|take|write off|sell|open|close|clock (?:in|out)|run payroll|file the month|print|export|set|turn (?:on|off)|call|show|make)';
function lkAnd(t){
  if(!new RegExp('^(?:please\\s+)?' + LK_DO + '\\b', 'i').test(t) || /^(?:please\s+)?(?:sell|make|print|remind|show|open)\b/i.test(t) && !/^(?:please\s+)?open the till\b/i.test(t) || /\b(?:invoice|quote|quotation|bill|him|her|them|it|reminder)\b/i.test(t)) return null;
  var ps = t.split(new RegExp('\\s*,?\\s+(?:and|en|und)\\s+(?=' + LK_DO + '\\s+\\S)', 'i')).map(function(s){ return s.replace(/^(?:also|please)\s+/i, '').replace(/[.,]+$/, '').trim(); });
  return ps.length > 1 && ps.every(function(s){ return /\s/.test(s); }) ? ps : null;
}
function linkSplit(raw){
  var t = String(raw || '').trim();
  if(!t || t.length > 400) return null;
  if(/\b(?:e-?mail|mail|whatsapp|sms|message|saying|says|subject|body|letter|write|draft|note|if|when)\b/i.test(t) || /@/.test(t)) return null;
  var parts = t.split(/\s*(?:;|\n|,?\s+and\s+then\s+|,?\s+then\s+|,?\s+after\s+that\s+|,?\s+afterwards\s+)\s*/i)
    .map(function(s){ return s.replace(/^(?:and|then|also|please)\s+/i, '').replace(/[.,]+$/, '').trim(); }).filter(function(s){ return s.length > 1; });
  if(parts.length < 2) parts = lkAnd(t);
  return parts ? parts.slice(0, 5) : null;
}
function lkChainNext(){
  clearTimeout(LINK.timer); LINK.timer = 0;
  if(!LINK.chain.length){ LINK.total = 0; return; }
  var step = LINK.chain.shift();
  LINK.step = step; LINK.stepAt = Date.now(); LINK.running = true;
  try{ agDockSay(step); } finally { LINK.running = false; }
  var at = LINK.stepAt;
  /* a step that only shows something carries on by itself; one that opened a form waits for its own Confirm */
  setTimeout(function(){
    if(LINK.stepAt !== at || !LINK.chain.length) return;
    var busy = document.getElementById('bzYes') || document.querySelector('#modalRoot .overlay') || _bdNeed || (typeof _bzJob !== 'undefined' && _bzJob) || (typeof _watch !== 'undefined' && _watch && _watch.busy);
    if(!busy) lkChainSoon(900);
  }, 1700);
}
function lkChainSoon(ms){ clearTimeout(LINK.timer); LINK.timer = setTimeout(lkChainNext, ms || 1200); }
function lkChainStop(){ var n = LINK.chain.length; LINK.chain = []; LINK.total = 0; clearTimeout(LINK.timer); LINK.timer = 0; return n; }
function linkChainStart(parts){
  lkChainStop();
  LINK.chain = parts.slice(); LINK.total = parts.length;
  lkChainNext();
}
function lkChainPick(o){
  if(o === tr('Stop the list')){ var n = lkChainStop(); agDock(tr('Stopped.') + ' ' + n + ' ' + tr(n === 1 ? 'job was not done.' : 'jobs were not done.') + ' ' + tr('What next?')); return; }
  lkChainNext();
}

(function(){
  setInterval(lkWatch, 1200);
  if(typeof checkLowStockAlerts === 'function'){ var cl = checkLowStockAlerts; checkLowStockAlerts = function(){ var out = cl.apply(this, arguments); try{ agentNudge(); }catch(e){} return out; }; }
  if(typeof sdFinAttention === 'function'){
    var fa = sdFinAttention;
    sdFinAttention = function(now){
      var items = fa.apply(this, arguments);
      try{
        var nb = lkPoNoBill();
        if(nb.length){ items = items.concat([sdItem('warn', tr('Orders received with no supplier invoice yet') + ', ' + fmtMoney(mRound2(nb.reduce(function(a, po){ return a + rcPoTotal(po); }, 0))) + ': ' + sdNames(nb.map(function(po){ return lkSupName(po.supplierId); })), tr('Add the invoice so what you owe suppliers is right.'), 'link-bill', 'Add invoice')]); items = sdOrder(items); }
      }catch(e){}
      return items;
    };
  }
  if(typeof sdFinGo === 'function'){ var fg = sdFinGo; sdFinGo = function(key){ if(key === 'link-bill'){ lkOpenBill(); return; } return fg.apply(this, arguments); }; }
  if(typeof smartAlerts === 'function'){
    var sa = smartAlerts;
    smartAlerts = function(){
      var al = sa.apply(this, arguments);
      try{
        if(State.session && isManagerOrOwner()){
          var nb = lkPoNoBill();
          if(nb.length) al = al.concat([{ id:'link-bill', level:'med', title:nb.length + ' ' + (nb.length === 1 ? 'received order has' : 'received orders have') + ' no supplier invoice yet', body:nb.slice(0, 3).map(function(po){ return lkSupName(po.supplierId) + ' ' + fmtMoney(rcPoTotal(po)); }).join(', ') + '. Add the invoice so what you owe suppliers is right.', go:'link:bill', label:'Add invoice' }]);
        }
      }catch(e){}
      return al;
    };
  }
  if(typeof openSmartSection === 'function'){ var os = openSmartSection; openSmartSection = function(k){ if(k === 'link:bill'){ lkOpenBill(); return; } return os.apply(this, arguments); }; }

  /* commands every agent understands */
  function own(raw){
    var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, '');
    if(!q) return null;
    var staff = false; try{ staff = isManagerOrOwner(); }catch(e){}
    if(/^(?:(?:blaze|pesa)[\s,]+)?(?:(?:business|shop|agents?|everyone)(?:'s)?\s+(?:status|overview|summary|update|report)|what (?:is|are) (?:everyone|the agents|my agents) (?:doing|working on|seeing)|show (?:me )?(?:the|my|all) agents|(?:the\s+)?agents?\s+team)$/.test(q)){
      if(!staff) return { text:tr('Only the owner or a manager can see the whole business.') };
      return linkTeamStatus();
    }
    var m = q.match(/^(?:please\s+)?(?:add|record|capture|enter|book|do)\s+(?:the\s+|a\s+)?(?:supplier\s+)?(?:invoice|bill)\s+(?:for|from|of)\s+(?:the\s+|that\s+|my\s+)?(?:last|latest|received|that|newest)?\s*(?:order|purchase order|po|delivery)(?:\s+(?:of\s+)?n?\$?\s*([\d.,]+))?$/);
    if(m && staff){
      var po = lkPoNoBill()[0], a = (typeof paAgent === 'function' && paAgent('suppliers')) || { name:tr('Suppliers agent') };
      if(!po) return { text:a.name + ': ' + tr('every received order already has its supplier invoice.') };
      var amt = m[1] ? paNum(m[1]) : rcPoTotal(po);
      if(typeof paFormJob !== 'function') return { text:a.name + ': ' + tr('opening the supplier invoice.'), run:function(){ lkOpenBill(po); } };
      return paFormJob(a, { say:tr('opening Add supplier invoice for the order from') + ' ' + lkSupName(po.supplierId) + '.', lines:[tr('Order total') + ': ' + fmtMoney(rcPoTotal(po)), tr('Type the invoice number on the form if the supplier gave one.')],
        open:function(){ handleDrawerAction('tab-stock'); openSupplierInvoiceSheet(po.supplierId); }, fields:[['siPo', po.id, 'Matches received order'], ['siAmt', amt, 'Amount billed']],
        button:'siSave', buttonName:'Save invoice', confirmLabel:'Save invoice', done:tr('The supplier invoice is saved, so what you owe') + ' ' + lkSupName(po.supplierId) + ' ' + tr('is up to date.') });
    }
    return null;
  }
  if(typeof agentParse === 'function'){
    var ap = agentParse;
    agentParse = function(raw){ var r = null; try{ r = own(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); };
  }
  if(typeof docSmartParse === 'function'){
    var dp = docSmartParse;
    docSmartParse = function(t){
      var parts = LINK.running ? null : linkSplit(t), staff = false; try{ staff = isManagerOrOwner(); }catch(e){}
      if(parts && staff) return { text:tr('That is') + ' ' + parts.length + ' ' + tr('jobs. I will do them one after the other in the Blaze bar at the bottom, and each save still waits for your Confirm.'),
        lines:parts.map(function(p, i){ return (i + 1) + '. ' + p; }), confirmLabel:'Start', confirm:function(){ try{ closeAgentPanel(); }catch(e){} setTimeout(function(){ linkChainStart(parts); }, 350); return tr('Started in the Blaze bar.'); } };
      return dp.apply(this, arguments);
    };
  }
  if(typeof agDockSay === 'function'){
    var ds = agDockSay;
    agDockSay = function(text){
      var t = String(text || ''), staff = false; try{ staff = isManagerOrOwner(); }catch(e){}
      if(!LINK.running){
        var parts = staff && !(typeof _bzJob !== 'undefined' && _bzJob && _bzJob.field) ? linkSplit(t) : null;
        if(parts){ linkChainStart(parts); return; }
        if(LINK.chain.length && /^(?:cancel|stop|never ?mind|forget it)\b/i.test(t)){ lkChainStop(); }
      }
      LINK.snap = lkSnap();
      return ds.apply(this, arguments);
    };
  }
  if(typeof agDock === 'function'){
    var dk = agDock;
    agDock = function(text, lines, confirmLabel, onConfirm, options, onPick){
      var t = String(text || ''), done = /What next\?\s*$/.test(t);
      lines = (lines || []).slice();
      if(done && LINK.snap){ try{ lines = lines.concat(linkHandoffs(LINK.snap)); }catch(e){} LINK.snap = null; }
      if(LINK.chain.length && !/^Working on it/.test(t)){
        var n = LINK.total - LINK.chain.length;
        if(LK_STOP_RE.test(t) && !onConfirm){ var left = lkChainStop(); lines.push(tr('I stopped the list here.') + ' ' + left + ' ' + tr(left === 1 ? 'job was not done.' : 'jobs were not done.')); }
        else if(done){ lines.push(tr('Job') + ' ' + n + ' ' + tr('of') + ' ' + LINK.total + ' ' + tr('done. Next') + ': ' + LINK.chain[0]); lkChainSoon(1400); }
        else if(!onConfirm && !(options && options.length)){ lines.push(tr('Next') + ': ' + LINK.chain[0]); options = [tr('Carry on'), tr('Stop the list')]; onPick = lkChainPick; }
        else lines.push(tr('After this') + ': ' + LINK.chain[0]);
      }
      return dk.call(this, text, lines, confirmLabel, onConfirm, options, onPick);
    };
  }
  try{ window.PesaCtx = linkCtx; window.PesaLink = LINK; }catch(e){}
})();

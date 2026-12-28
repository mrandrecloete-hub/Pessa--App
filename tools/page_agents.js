/* ---- Page agents (2026-12-17) ----
 * Every page in Pesa has its own agent. When the owner gives Blaze a command, Blaze passes it to the agent of the page the
 * command is about, or to the agent of the page that is open. The agent works inside its page the way a person would: it opens
 * the page's own form, fills it in in front of the owner and, after the owner taps Confirm, presses the page's own Save or Send
 * button. Filling in is free; anything that saves, sends, records money or changes stock waits for the Confirm tap, and removals
 * are never done from here. The Email agent sends to any address the owner types, also only after the Confirm tap.
 * This block only wraps agentParse, agentBlazeJob, agDock and agWatchShow, so the Blaze code in tools/agent.js is unchanged. */
var PA_STOP = /\b(delete|remove|erase|wipe|void|reset|log ?out|sign ?out|deactivate|revoke|disable|clear all|factory)\b/i;
var PA_RISKY = /\b(save|send|pay|record|confirm|close|charge|submit|adjust|apply|approve|transfer|post|sell|buy|order|issue|file|open till|refund|share|upload|import|restore|accept|sign|finish|complete|email|whatsapp)\b/i;
var _paSent = false, _paActive = null, _paList = null, _paMail = null;

function paLow(s){ return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function paNum(s){ var m = String(s || '').replace(/(\d),(?=\d{3}\b)/g, '$1').match(/(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(',', '.')) : NaN; }
function paEmailIn(s){ var m = String(s || '').match(/[A-Za-z0-9._%+]+(?:[A-Za-z0-9._%+-]*)@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/); return m ? m[0] : ''; }
function paPhoneIn(s){ var m = String(s || '').match(/(?:\+?264|0)\s?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}/); return m ? m[0].replace(/[\s-]/g, '') : ''; }
function paNice(s){ return String(s || '').trim().replace(/\s+/g, ' ').replace(/\b\w/g, function(c){ return c.toUpperCase(); }); }
function paVisible(el){ return !!(el && el.isConnected && el.offsetParent !== null && !el.disabled); }
function paMe(){ try{ return senderIdentity(); }catch(e){ return { name:(State.settings && State.settings.shopName) || 'Pesa' }; } }

/* ---- the agents ---- */
/* on a page with no agent of its own (Home), Blaze himself is the one on the page */
var PA_BLAZE = { id:'blaze', name:'Blaze', page:'this page', acts:[], tips:['how much did I sell today?', 'what is low on stock?'] };
function paAgents(){
  if(_paList) return paMine(_paList);
  var own = [
    { id:'sell', name:'Sell agent', page:'Sell', tab:'sell', key:'tab-sell', words:/\b(sell|checkout|new sale|cart)\b/, sheet:/^(charge|cart|sell|take payment)/i, tips:['sell 2 bread and 1 milk', 'sell 2 bread cash'] },
    { id:'stock', name:'Stock agent', page:'Stock', tab:'stock', key:'tab-stock', words:/\b(stock|inventory|products?)\b/, sheet:/product|stock item/i, tips:['add product Bread price 18 cost 12 stock 20', 'add 10 stock to Bread', 'change price of Bread to 20'] },
    { id:'credit', name:'Customers agent', page:'Customers and credit', tab:'credit', key:'tab-credit', words:/\b(customers?|credit|debtors?)\b/, sheet:/customer|record payment|statement/i, acts:[paAddCustomer, paCustomerPayment, paStatement], tips:['add customer Maria 0812345678', 'record payment 200 from Maria', 'statement for Maria'] },
    { id:'expenses', name:'Expenses agent', page:'Expenses', tab:'expenses', key:'tab-expenses', words:/\bexpenses?\b/, sheet:/expense/i, tips:['add expense 150 for transport'] },
    { id:'till', name:'Till agent', page:'Till', tab:'till', key:'tab-till', words:/\b(till|cash up|float)\b/, sheet:/till/i, acts:[paOpenTill, paCloseTill], tips:['open the till with 500 float', 'close the till counted 2300'] },
    { id:'hr', name:'HR agent', page:'HR dashboard', key:'dept-hr', words:/\b(hr|human resources)\b/, sheet:/^(hr dashboard|hr settings|leave|employees|attendance|staff records|payroll)/i, acts:[paHrAct, paAddStaff], tips:['who is late today?', 'approve John\u2019s leave', 'what needs attention in HR?', 'when is pay day?', 'add employee Maria cashier'] },
    { id:'finance', name:'Finance agent', page:'Finance and Accounting', key:'dept-fin', words:/\b(finance|accounting|bookkeeping)\b/, sheet:/^(finance dashboard|accounting|budgets|cash flow|expenses by category|suppliers and ageing|customers who owe you)$/i, acts:[paFinAct], tips:['show my profit this month', 'who owes me?', 'record an expense of N$200 for fuel', 'what needs attention in my books?', 'close the month'] },
    { id:'team', name:'Team agent', page:'Employee tracking', tab:'team', key:'tab-team', words:/\b(team|staff|employees?|cashiers?)\b/, sheet:/staff|employee|team|leave/i, acts:[paAddStaff], tips:['add staff member Anna cashier', 'message Anna the delivery comes at 10'] },
    { id:'records', name:'Records agent', page:'Records', tab:'records', key:'tab-records', words:/\b(records|history)\b/, tips:['search Bread'] },
    { id:'me', name:'My page agent', page:'My page', tab:'me', key:'tab-me', words:/\bmy (page|shifts?|payslips?)\b/, tips:['what can you do here'] },
    { id:'invoices', name:'Invoices agent', page:'Invoices', tab:'invoices', key:'tab-invoices', words:/\b(invoices?|quotes?|quotations?|receipts?)\b/, sheet:/invoice|quote|receipt/i, tips:['make an invoice for Maria', 'email the last invoice to name@mail.com'] },
    { id:'reports', name:'Reports agent', page:'Reports', tab:'reports', key:'tab-reports', words:/\b(reports?|month end)\b/, sheet:/report/i, tips:['how much profit this month?', 'file the month'] },
    { id:'reconcile', name:'Bank agent', page:'Reconciliation', tab:'reconcile', key:'tab-reconcile', words:/\b(reconcil\w*|bank)\b/, sheet:/reconcil|bank/i, tips:['open Reconciliation'] },
    { id:'suppliers', name:'Suppliers agent', page:'Suppliers', key:'suppliers', words:/\bsuppliers?\b/, sheet:/supplier/i, acts:[paAddSupplier, paPaySupplier], tips:['add supplier Namib Wholesale 0612345678', 'pay supplier Namib Wholesale 1500'] },
    { id:'wastage', name:'Wastage agent', page:'Wastage', key:'wastage', words:/\b(wastage|waste|shrinkage)\b/, sheet:/wastage/i, acts:[paWastage], tips:['record wastage 3 Bread expired'] },
    { id:'branches', name:'Branches agent', page:'Branches', key:'branches', words:/\bbranch(es)?\b/, sheet:/branch/i, acts:[paAddBranch], tips:['add branch Main Street at 12 Main Street, Windhoek'] },
    { id:'inbox', name:'Messages agent', page:'Messages', key:'inbox', words:/\b(messages?|inbox|chat)\b/, sheet:/message|inbox|compose/i, tips:['message everyone the shop opens at 9 tomorrow'] },
    { id:'forensic', name:'Forensics agent', page:'Forensics', key:'forensic', words:/\bforensi\w*/, sheet:/^forensic/i, tips:['is anyone stealing?', 'check for fraud', 'any sign of money laundering?', 'make the forensic report'] },
    { id:'settings', name:'Settings agent', page:'Settings', key:'settings', words:/\bsettings?\b/, sheet:/^settings/i, tips:['set my business phone', 'turn on dark mode', 'set low stock alert to 5'] },
    { id:'email', name:'Email agent', page:'Email', key:'settings', words:/\be-?mails?\b/, tips:['email name@mail.com saying the order is ready', 'email the last invoice to name@mail.com', 'email statement for Maria to name@mail.com'] }
  ];
  var extra = [['records', 'tab-records', 'Records'], ['me', 'tab-me', 'My page'], ['smart', 'smart', 'Pesa Smart Tools'], ['agent', 'agent', 'Blaze settings'], ['compat', 'compat', 'Phone check'],
    ['pilotform', 'pilotform', 'Pilot form'], ['helpsearch', 'helpsearch', 'Help'], ['bio', 'bio', 'Fingerprint or face'], ['install', 'install', 'Install Pesa']];
  var seen = {}; own.forEach(function(a){ seen[a.key] = 1; a.acts = a.acts || []; });
  seen['tab-dashboard'] = 1;   /* the owner asked on 2026-12-19 for no Home page agent: on Home, Blaze answers as himself */
  var all = own.slice();
  try{
    AGENT_PAGES.forEach(function(p){
      if(seen[p[1]]) return; seen[p[1]] = 1;
      all.push({ id:'p-' + p[1], name:p[2] + ' agent', page:p[2], key:p[1], words:p[0], sheet:new RegExp('^' + (/^(?:Pesa|About|Pay)\b/.test(p[2]) ? p[2] : String(p[2]).split(/\s+/)[0]), 'i'), acts:[], tips:['open ' + p[2], 'what can you do here'] });
    });
  }catch(e){}
  extra.forEach(function(x){ if(seen[x[1]]) return; seen[x[1]] = 1; all.push({ id:'x-' + x[0], name:x[2] + ' agent', page:x[2], key:x[1], words:new RegExp('\\b' + x[2].toLowerCase() + '\\b'), acts:[], tips:['open ' + x[2], 'what can you do here'] }); });
  _paList = all;
  return paMine(all);
}
/* only the agents whose page this person can open: an owner has no My page, and the licence page is off until it is used */
function paMine(list){
  var tabs = null; try{ tabs = State.session ? roleTabs(State.session.role) : null; }catch(e){}
  return list.filter(function(a){ return !(tabs && (a.key === 'tab-me' || a.key === 'tab-records') && tabs.indexOf(a.key.slice(4)) < 0) && !(a.key === 'licence' && !licOn()) && !(a.key === 'forensic' && !isOwner()); });
}
function paAgent(id){ paAgents(); return _paList.find(function(a){ return a.id === id; }); }
function paTopSheet(){
  var mr = document.getElementById('modalRoot'), ov = mr && mr.querySelector('.overlay');
  if(!ov){ var ar = document.getElementById('authModalRoot'); ov = ar && ar.querySelector('.overlay'); }
  return ov || null;
}
function paSheetTitle(ov){ var h = ov && ov.querySelector('.sheet-head h2, h2'); return h ? h.textContent.trim() : ''; }
/* the agent of the page on screen right now: the open form first, then the tab */
function paHere(){
  var ov = paTopSheet(), t = paSheetTitle(ov), pos = paPosRoot();
  if(ov){
    var a = (ov._paKey && paAgents().find(function(x){ return x.key === ov._paKey; })) || paAgents().find(function(x){ return paLow(x.page) === paLow(t); }) || paAgents().find(function(x){ return x.sheet && x.sheet.test(t); });
    return { agent:a || { id:'sheet', name:(t ? t : 'This page') + ' agent', page:t || 'this page', acts:[], tips:['fill a field with a value', 'press a button by its name', 'save it'] }, sheet:ov, title:t };
  }
  if(pos) return { agent:paAgents().find(function(x){ return x.key === 'terminal'; }) || PA_BLAZE, sheet:null, title:'' };
  var tab = (typeof State !== 'undefined' && State.tab) || 'dashboard';
  return { agent:paAgents().find(function(x){ return x.tab === tab; }) || PA_BLAZE, sheet:null, title:'' };
}
function paPosRoot(){ var r = document.getElementById('posRoot'); return r && r.style.display === 'block' && r.innerHTML ? r : null; }
/* waits only as long as the page needs, never a fixed time */
function paWait(ok, then, max){
  var t0 = Date.now();
  (function look(){ var y = false; try{ y = ok(); }catch(e){} if(y || Date.now() - t0 > (max || 900)) then(); else setTimeout(look, 30); })();
}
/* Blaze hands a sentence to the agent of another page: open it, wait until that agent is on duty, then do it */
function paSend(a, rest){
  var run = function(){
    paMark(a); paOpen(a);
    paWait(function(){ return paHere().agent === a; }, function(){ _paSent = true; try{ var r = null; try{ r = agentParse(rest); }catch(e){} paExec(r, a); } finally { _paSent = false; } });
  };
  run._paSelf = true;
  return { agent:a, text:tr('Blaze passed this to the') + ' ' + a.name + ': ' + rest, run:run };
}
/* "open pilot form": every agent can open its own page */
function paOpenAct(text, q){
  var m = q.match(/^(?:please\s+)?(?:open|go to|show(?: me)?|take me to)\s+(?:the\s+|my\s+)?(.+?)(?:\s+(?:page|screen))?$/); if(!m) return null;
  var a = paAgents().find(function(x){ var n = paLow(x.page); return n === m[1] || n === 'my ' + m[1]; }) || (m[1].length > 4 && paAgents().find(function(x){ return paLow(x.page).indexOf(m[1]) === 0; })); if(!a) return null;
  return { agent:a, page:a.key, text:tr('Opening') + ' ' + tr(a.page) + '.' };
}
/* "find milk" on a page with no search box: the agent of the page that has it looks it up there */
function paFindAct(text, q){
  var m = text.replace(/[?!.]+$/, '').trim().match(/^(?:search(?: for)?|find|look up)\s+(?:me\s+)?(?:the\s+|a\s+)?(.{2,40})$/i); if(!m || _paSent || /\b(?:web|internet|google|online|pictures?|photos?|images?)\b/i.test(m[1])) return null;
  var v = paLow(m[1]), has = function(list){ return (list || []).some(function(x){ return !x.deleted && paLow(x.name).indexOf(v) > -1; }); };
  var id = has(State.products) ? 'stock' : has(State.customers) ? 'credit' : has(State.suppliers) ? 'suppliers' : has(State.users) ? 'team' : ''; if(!id || paHere().agent.id === id) return null;
  return paSend(paAgent(id), 'search ' + m[1]);
}
function paOpen(a){ try{ closeModal(); }catch(e){} try{ if(POS.open && a.key !== 'terminal') posClose(); }catch(e){} try{ handleDrawerAction(a.key); }catch(e){} }
function paMark(a){ _paActive = { name:a.name, at:Date.now() }; try{ paMarkDock(); }catch(e){} }
function paMarkDock(){
  var d = document.getElementById('bzDock'); if(!d) return;
  var s = d.querySelector('div > span'); if(!s) return;
  var busy = !!d.querySelector('.bz-think') || (typeof _watch !== 'undefined' && !!_watch.busy);
  var t = tr(busy ? 'Working' : 'Ready to help');      // one name in his bar: Blaze. The agents show their names on their own page (owner, 2026-12-27)
  if(s.textContent !== t) s.textContent = t;
}

/* ---- working inside a page ---- */
function paSetField(el, v){
  if(!el || el.type === 'password' || el.disabled || v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v))) return false;
  v = String(v);
  if(el.tagName === 'SELECT'){
    var lv = v.toLowerCase(), ops = Array.prototype.slice.call(el.options);
    var opt = ops.find(function(o){ return o.value.toLowerCase() === lv || o.textContent.trim().toLowerCase() === lv; }) || ops.find(function(o){ return lv && o.textContent.toLowerCase().indexOf(lv) > -1; });
    if(!opt) return false; el.value = opt.value;
  } else el.value = v;
  try{ el.dispatchEvent(new Event('input', { bubbles:true })); el.dispatchEvent(new Event('change', { bubbles:true })); }catch(e){}
  return true;
}
function paShowFill(a, filled, then){
  if(!filled.length || !agWatchOn() || _watch.busy){ then(false); return; }
  var steps = [{ say:a.name + ' ' + tr('is on the page'), wait:120 }];
  filled.forEach(function(f){
    steps.push({ say:a.name + ': ' + tr('filling in') + ' ' + f.label, find:function(){ return f.el.isConnected ? f.el : null; }, look:220, wait:70, run:async function(){
      if(f.el.tagName === 'SELECT' || /^(number|date)$/.test(f.el.type)) return;
      await agWatchType(f.el, f.value, 30, 14);   /* leaves a box alone once the owner types in it */
    } });
  });
  agWatchRun(steps, function(stopped){ filled.forEach(function(f){ if(f.el.isConnected && f.el.tagName !== 'SELECT' && !agWatchTouched(f.el)) f.el.value = f.value; }); then(stopped); }, filled);
}
/* opens the page's form, fills it in, then asks for Confirm before pressing the form's own button */
function paFormJob(a, o){
  var run = function(){
    paMark(a);
    try{ closeModal(); o.open(); }catch(e){ agDock(a.name + ': ' + tr('that page did not open.')); return; }
    paWait(function(){ return !(o.fields || []).length || document.getElementById(o.fields[0][0]); }, function(){
      var filled = [];
      (o.fields || []).forEach(function(f){ var el = document.getElementById(f[0]); if(paSetField(el, f[1])) filled.push({ el:el, label:f[2] || f[0], value:el.tagName === 'SELECT' ? '' : String(f[1]) }); });
      paShowFill(a, filled, function(stopped){
        if(stopped){ agDock(a.name + ': ' + tr('stopped. The form stays as it is and nothing was saved.')); return; }
        if(o.noPress){ agDock(a.name + ': ' + (o.fillOnly || tr('the form is filled in. Check it and finish it yourself.')), o.lines); return; }
        agDock(a.name + ': ' + tr('the form is filled in and nothing is saved yet. Check it, then tap') + ' ' + tr(o.confirmLabel || 'Confirm') + ' ' + tr('and I press') + ' ' + tr(o.buttonName || 'Save') + ' ' + tr('for you.'), o.lines, o.confirmLabel || 'Confirm', function(){ paPress(a, o.button, o.buttonName || 'Save', o.done); });
      });
    });
  };
  run._paSelf = true;
  return { agent:a, text:a.name + ': ' + o.say, lines:o.lines || [], run:run };
}
function paPress(a, spec, name, done){
  var b = typeof spec === 'function' ? spec() : (typeof spec === 'string' ? document.getElementById(spec) : spec);
  if(!b || !b.isConnected){ agDock(a.name + ': ' + tr('the form was closed, so nothing was done.')); return; }
  paMark(a);
  var ov = b.closest('.overlay');
  function finish(){
    paWait(function(){ return ov && !ov.isConnected; }, function(){
      var open = ov && ov.isConnected && b.isConnected && paVisible(b);
      agDock(a.name + ': ' + (open && ov ? tr('I pressed') + ' ' + name + '. ' + tr('The form is still open, so check its message.') : (done || tr('Done.')) + ' ' + tr('What next?')));
    });
  }
  if(agWatchOn() && !_watch.busy){
    agWatchRun([{ say:a.name + ': ' + tr('pressing') + ' ' + name, find:function(){ return b.isConnected ? b : null; }, click:true, look:300 }], function(stopped){
      if(stopped) agDock(a.name + ': ' + tr('stopped before pressing') + ' ' + name + '. ' + tr('Nothing was done.')); else finish();
    });
  } else { try{ b.click(); }catch(e){} finish(); }
}
/* a job on the page that is already open */
function paLive(a, text, lines, fn){ var run = function(){ paMark(a); fn(); }; run._paSelf = true; return { agent:a, live:true, text:a.name + ': ' + text, lines:lines || [], run:run }; }

/* ---- what the agents do on their own pages ---- */
function paCustomerIn(text){
  var q = paLow(text), best = null;
  (State.customers || []).forEach(function(c){ var n = paLow(c.name); if(n.length > 1 && q.indexOf(n) > -1 && (!best || n.length > paLow(best.name).length)) best = c; });
  return best;
}
function paSupplierIn(text){
  var q = paLow(text), best = null;
  (State.suppliers || []).forEach(function(s){ var n = paLow(s.name); if(n.length > 1 && q.indexOf(n) > -1 && (!best || n.length > paLow(best.name).length)) best = s; });
  return best;
}
function paNameFrom(rest){
  return paNice(String(rest || '').replace(paEmailIn(rest), ' ').replace(/(?:\+?264|0)\s?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}/, ' ')
    .split(/,|\s+(?:phone|cell|mobile|tel|email|e-mail|with|limit|credit limit|at|in|address|who|as)\b|\s+\d/i)[0].replace(/^(?:called|named)\s+/i, ''));
}
function paAddCustomer(text){
  var m = text.match(/^(?:please\s+)?(?:add|create|new|register|save)\s+(?:a\s+)?(?:new\s+)?(?:credit\s+)?customer\b\s*(.*)$/i); if(!m) return null;
  var a = paAgent('credit'), rest = m[1], name = paNameFrom(rest), phone = paPhoneIn(rest), email = paEmailIn(rest), lim = (rest.match(/limit\s*(?:of|is)?\s*n?\$?\s*(\d+(?:[.,]\d+)?)/i) || [])[1];
  if(!name) return { agent:a, text:a.name + ': ' + tr('what is the customer\u2019s name? For example: add customer Maria 0812345678.') };
  var lines = ['Name: ' + name].concat(phone ? ['Phone: ' + phone] : []).concat(email ? ['Email: ' + email] : []).concat(lim ? ['Credit limit: ' + fmtMoney(paNum(lim))] : []);
  return paFormJob(a, { say:tr('opening Add customer and filling it in for') + ' ' + name + '.', lines:lines, open:function(){ handleDrawerAction('tab-credit'); openCustomerSheet(null); },
    fields:[['cfName', name, 'Name'], ['cfPhone', phone, 'Phone'], ['cfEmail', email, 'Email'], ['cfLimit', lim ? paNum(lim) : '', 'Credit limit']], button:'cfSave', buttonName:'Save', confirmLabel:'Save customer', done:name + ' ' + tr('is saved as a customer.') });
}
function paCustomerPayment(text){
  var t = text.replace(/[?!.]+$/, ''), m = t.match(/^(?:please\s+)?(?:record|log|capture|receive|take)\s+(?:a\s+)?payment\s+(?:of\s+)?n?\$?\s*([\d.,]+)\s+(?:from|for|by)\s+(.+)$/i), amt, who;
  if(m){ amt = paNum(m[1]); who = m[2]; }
  else if((m = t.match(/^(.+?)\s+(?:paid|has paid|settled|payed)\s+(?:me\s+|us\s+)?n?\$?\s*([\d.,]+)/i))){ who = m[1]; amt = paNum(m[2]); }
  else return null;
  var a = paAgent('credit'), c = paCustomerIn(who);
  if(!c) return m && /payment/i.test(t) ? { agent:a, text:a.name + ': ' + tr('I could not find a customer called') + ' ' + paNice(who) + '.' } : null;
  if(!(amt > 0)) return { agent:a, text:a.name + ': ' + tr('how much did') + ' ' + c.name + ' ' + tr('pay?') };
  return paFormJob(a, { say:tr('opening Record payment for') + ' ' + c.name + ' ' + tr('and filling in') + ' ' + fmtMoney(amt) + '.', lines:[c.name + ' ' + tr('owes') + ' ' + fmtMoney(c.balance || 0) + ' ' + tr('now.')],
    open:function(){ handleDrawerAction('tab-credit'); openPaymentSheet(c); }, fields:[['payAmt', amt, 'Amount'], ['payMethod', typeof linkPayMethodOf === 'function' ? linkPayMethodOf(text) : '', 'How it was paid'], ['payNote', 'Recorded by Blaze', 'Note']], button:'paySave', buttonName:'Save', confirmLabel:'Record payment', done:tr('Payment of') + ' ' + fmtMoney(amt) + ' ' + tr('from') + ' ' + c.name + ' ' + tr('is recorded.') });
}
function paStatement(text){
  if(paEmailIn(text)) return null;
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:show|open|make|get|print|download|prepare)?\s*(?:me\s+)?(?:the\s+|a\s+)?statement(?:\s+of\s+account)?\s+(?:for|of)\s+(.+)$/i); if(!m) return null;
  var a = paAgent('credit'), c = paCustomerIn(m[1]);
  if(!c) return { agent:a, text:a.name + ': ' + tr('I could not find a customer called') + ' ' + paNice(m[1]) + '.' };
  var run = function(){ paMark(a); closeModal(); handleDrawerAction('tab-credit'); openStatementSheet(c); agDock(a.name + ': ' + tr('this is the statement for') + ' ' + c.name + '. ' + tr('Tap Download or Print there, or tell me to email it to an address.')); };
  run._paSelf = true;
  return { agent:a, text:a.name + ': ' + tr('opening the statement for') + ' ' + c.name + '.', run:run };
}
function paAddSupplier(text){
  var m = text.match(/^(?:please\s+)?(?:add|create|new|register|save)\s+(?:a\s+)?(?:new\s+)?supplier\b\s*(.*)$/i); if(!m) return null;
  var a = paAgent('suppliers'), rest = m[1], name = paNameFrom(rest), phone = paPhoneIn(rest), email = paEmailIn(rest), who = (rest.match(/contact(?: person)?\s+(?:is\s+)?([a-z]+(?:\s+[a-z]+)?)/i) || [])[1];
  if(!name) return { agent:a, text:a.name + ': ' + tr('what is the supplier\u2019s name? For example: add supplier Namib Wholesale 0612345678.') };
  return paFormJob(a, { say:tr('opening Add supplier and filling it in for') + ' ' + name + '.', lines:['Name: ' + name].concat(phone ? ['Phone: ' + phone] : []).concat(email ? ['Email: ' + email] : []),
    open:function(){ openSupplierFormSheet(null, function(){}); }, fields:[['supName', name, 'Name'], ['supContact', who ? paNice(who) : '', 'Contact person'], ['supPhone', phone, 'Phone'], ['supEmail', email, 'Email']],
    button:'supSave', buttonName:'Save', confirmLabel:'Save supplier', done:name + ' ' + tr('is saved as a supplier.') });
}
function paPaySupplier(text){
  var t = text.replace(/[?!.]+$/, '');
  if(!/^(?:please\s+)?(?:pay|record (?:a )?payment to|record (?:a )?supplier payment (?:to|for))\b/i.test(t) || !/supplier|\bpay\b/i.test(t)) return null;
  var s = paSupplierIn(t); if(!s) return /supplier/i.test(t) ? { agent:paAgent('suppliers'), text:paAgent('suppliers').name + ': ' + tr('I could not find that supplier. Check the name under Suppliers.') } : null;
  var a = paAgent('suppliers'), amt = paNum(t.replace(new RegExp(s.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '));
  if(!(amt > 0)) return { agent:a, text:a.name + ': ' + tr('how much did you pay') + ' ' + s.name + '?' };
  return paFormJob(a, { say:tr('opening Record payment for') + ' ' + s.name + ' ' + tr('and filling in') + ' ' + fmtMoney(amt) + '.', lines:[tr('This records a payment you already made. It does not move any money.')],
    open:function(){ openSupplierPaymentSheet(s.id); }, fields:[['spAmt', amt, 'Amount paid']], button:'spSave', buttonName:'Save', confirmLabel:'Record payment', done:tr('Payment of') + ' ' + fmtMoney(amt) + ' ' + tr('to') + ' ' + s.name + ' ' + tr('is recorded.') });
}
function paWastage(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:record|log|add|write off)\s+(?:wastage|waste|shrinkage)\s+(?:of\s+)?(\d+(?:[.,]\d+)?)\s*(?:x\s+)?(.+)$/i); if(!m) return null;
  var a = paAgent('wastage'), qty = paNum(m[1]), low = paLow(m[2]), p = agentFindProduct(m[2]);
  if(!p){ var nm = m[2].replace(/,?\s*(?:because|as|since|they|it|which|that)\s.*$/i, '').replace(/[,\s]+(?:expired|spoiled|rotten|sour|off|stale|damaged|broken|stolen|missing|bad)$/i, '').trim(); if(nm) p = docPick(nm); }   // "3 milk, they are sour" when the product is "Milk 1L"; only when one product fits
  if(!p) return { agent:a, text:a.name + ': ' + tr('I could not find that product. Use the name as it is on the Stock page.') };
  var reason = /expir|spoil|rotten|sour|off\b|stale/.test(low) ? 'spoilage' : /theft|stolen|missing/.test(low) ? 'theft' : /damag|broke/.test(low) ? 'damage' : 'other';
  return paFormJob(a, { say:tr('opening Record wastage for') + ' ' + qty + ' x ' + p.name + ' (' + reason + ').', lines:[tr('This takes') + ' ' + qty + ' ' + tr('off the stock of') + ' ' + p.name + '.'],
    open:function(){ openRecordWastageSheet(function(){}); }, fields:[['wProd', p.id, 'Product'], ['wQty', qty, 'Quantity'], ['wReason', reason, 'Reason']], button:'wSaveBtn', buttonName:'Save', confirmLabel:'Record wastage', done:tr('Wastage is recorded and the stock is updated.') });
}
function paAddBranch(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:add|create|new|open)\s+(?:a\s+)?(?:new\s+)?branch\s+(?:called\s+|named\s+)?(.+?)(?:\s+(?:at|in|address)\s+(.+))?$/i); if(!m) return null;
  var a = paAgent('branches'), name = paNice(m[1]);
  return paFormJob(a, { say:tr('opening Add branch and filling it in for') + ' ' + name + '.', lines:['Name: ' + name].concat(m[2] ? ['Address: ' + m[2]] : []),
    open:function(){ openBranchFormSheet(null, function(){}); }, fields:[['brName', name, 'Branch name'], ['brAddr', m[2] || '', 'Address']], button:'brSave', buttonName:'Save', confirmLabel:'Save branch', done:name + ' ' + tr('is saved as a branch.') });
}
function paOpenTill(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:open|start)\s+(?:the\s+|my\s+)?till\b(.*)$/i); if(!m) return null;
  if(/\b(page|screen|tab|section)\b/i.test(m[1])) return null;
  var a = paAgent('till');
  if(State.till && State.till.current) return { agent:a, text:a.name + ': ' + tr('the till is already open.') };
  var amt = paNum(m[1]);
  return paFormJob(a, { say:tr('opening the till') + (amt >= 0 && isFinite(amt) ? ' ' + tr('with a float of') + ' ' + fmtMoney(amt) : '') + '.', open:function(){ handleDrawerAction('tab-till'); openStartTillSheet(); },
    fields:[['tsFloat', isFinite(amt) ? amt : '', 'Opening float']], noPress:!isFinite(amt), fillOnly:tr('count the cash in the drawer, type it in, then tap Open till.'), button:'tsOpenBtn', buttonName:'Open till', confirmLabel:'Open till', done:tr('The till is open.') });
}
function paCloseTill(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:close|end|cash up)\s+(?:the\s+|my\s+)?till\b(.*)$/i); if(!m) return null;
  var a = paAgent('till'), cur = State.till && State.till.current;
  if(!cur) return { agent:a, text:a.name + ': ' + tr('no till is open right now.') };
  var amt = paNum(m[1]);
  return paFormJob(a, { say:tr('opening Close till') + (isFinite(amt) ? ' ' + tr('with') + ' ' + fmtMoney(amt) + ' ' + tr('counted') : '') + '.', open:function(){ handleDrawerAction('tab-till'); openCloseTillSheet(cur); },
    fields:[['tcCounted', isFinite(amt) ? amt : '', 'Cash counted']], noPress:true, fillOnly:tr('check the count and the difference, then tap Close till yourself. Closing the till stays your step.') });
}
/* HR and Finance agents: the work is in the smart dashboards block (sdHrAgentAct, sdFinAgentAct) */
function paHrAct(text, q){ return typeof sdHrAgentAct === 'function' ? sdHrAgentAct(text, q) : null; }
function paFinAct(text, q){ return typeof sdFinAgentAct === 'function' ? sdFinAgentAct(text, q) : null; }
function paAddStaff(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:add|create|new|register)\s+(?:a\s+)?(?:new\s+)?(?:staff(?: member)?|employee|worker|team member|cashier|stock clerk)\b\s*(.*)$/i); if(!m) return null;
  var a = paAgent('team'), rest = m[1], low = paLow(text), name = paNameFrom(rest.replace(/\b(cashier|stock clerk|manager|hr|finance|accountant)\b/ig, ' ')), email = paEmailIn(rest);
  var role = /stock clerk/.test(low) ? 'stock clerk' : /cashier/.test(low) ? 'cashier' : /manager/.test(low) ? 'manager' : /\bhr\b/.test(low) ? 'hr' : /finance/.test(low) ? 'finance' : /accountant/.test(low) ? 'accountant' : '';
  if(!name) return { agent:a, text:a.name + ': ' + tr('what is their name? For example: add staff member Anna cashier.') };
  return paFormJob(a, { say:tr('opening Add staff and filling it in for') + ' ' + name + '.', lines:['Name: ' + name].concat(role ? ['Role: ' + role] : []),
    open:function(){ handleDrawerAction('tab-team'); openStaffSheet(null); }, fields:[['sfName', name, 'Name'], ['sfEmail', email, 'Email'], ['sfRole', role, 'Role']], noPress:true,
    fillOnly:tr('type a password for') + ' ' + name + ', ' + tr('then tap Save. I never fill in passwords.') });
}

/* ---- what every agent can do on any page ---- */
function paScope(){ var ov = paTopSheet(); return ov || paPosRoot() || document.getElementById('app') || document.body; }
function paButtons(scope){
  return Array.prototype.slice.call(scope.querySelectorAll('button, [role="button"], a.btn, .segbtn, .tab-btn')).filter(function(b){
    return paVisible(b) && !b.closest('#bzDock, #agentRoot, #agWatchOv') && paLow(b.textContent || b.getAttribute('aria-label') || '').length > 0;
  });
}
function paLabelOf(b){ var c = function(s){ return paLow(s).replace(/[^\w\s&']/g, ' ').replace(/\s+/g, ' ').trim(); }; return c(b.textContent) || c(b.getAttribute('aria-label') || b.title); }      // a round + button only has its hidden name
function paPressAct(text, q){
  var m = q.match(/^(?:please\s+)?(?:press|tap|click|hit|push)\s+(?:on\s+)?(?:the\s+)?(.+?)(?:\s+button)?$/); if(!m) return null;
  var h = paHere(), a = h.agent, want = m[1].replace(/[^\w\s&']/g, ' ').replace(/\s+/g, ' ').trim(), bs = paButtons(paScope());
  var b = bs.find(function(x){ return paLabelOf(x) === want; }) || bs.find(function(x){ return paLabelOf(x).indexOf(want) === 0; }) || bs.find(function(x){ return paLabelOf(x).indexOf(want) > -1; });
  if(!b && !h.sheet && /^(?:add|new) (?:a |new )?(?:product|item|customer|client|expense)s?$/.test(want)) b = bs.find(function(x){ return x.id === 'fabBtn' && a.words && a.words.test(want); });      // the round + button, whatever the language
  if(!b && !_paSent && !h.sheet){ var o = paAgents().find(function(x){ return x !== a && x.words && x.words.test(want); }); if(o) return paSend(o, 'press ' + want); }
  if(!b) return { agent:a, text:a.name + ': ' + tr('I cannot see a button called') + ' "' + m[1] + '" ' + tr('on this page.'), lines:bs.length ? [tr('Buttons here:') + ' ' + bs.slice(0, 8).map(function(x){ return String(x.textContent || x.getAttribute('aria-label')).trim().slice(0, 24); }).join(', ')] : [] };
  var label = String(b.textContent || b.getAttribute('aria-label')).trim().slice(0, 40);
  if(PA_STOP.test(label)) return { agent:a, text:a.name + ': ' + tr('removing, resetting or signing out is never done by Blaze. Press') + ' ' + label + ' ' + tr('yourself if you mean it.') };
  if(PA_RISKY.test(label)) return paLive(a, tr('I will press') + ' ' + label + ' ' + tr('after you tap Confirm.'), [], function(){ agDock(a.name + ': ' + tr('press') + ' ' + label + '?', [], 'Confirm', function(){ paPress(a, b, label); }); });
  return paLive(a, tr('pressing') + ' ' + label + '.', [], function(){ paPress(a, b, label, tr('I pressed') + ' ' + label + '.'); });
}
function paFieldIn(scope, want){
  var best = null;
  Array.prototype.forEach.call(scope.querySelectorAll('input, textarea, select'), function(el){
    if(!paVisible(el) || el.type === 'password' || /^(hidden|checkbox|radio|file|button|submit)$/.test(el.type) || el.closest('#bzDock, #agentRoot')) return;
    var lab = el.labels && el.labels[0] ? el.labels[0].textContent : ''; if(!lab){ var f = el.closest('.field, .ae-row'); var l = f && f.querySelector('label'); lab = l ? l.textContent : ''; }
    var names = [paLow(lab).replace(/\(optional\)/g, '').trim(), paLow(el.placeholder || ''), paLow(el.getAttribute('aria-label') || '')].filter(Boolean);
    var score = names.reduce(function(s, n){ return Math.max(s, n === want ? 3 : n.indexOf(want) === 0 ? 2 : n.indexOf(want) > -1 ? 1 : 0); }, 0);
    if(score && (!best || score > best.score)) best = { el:el, score:score, label:(lab || el.placeholder || want).trim() };
  });
  return best;
}
function paFillAct(text, q){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:fill(?: in)?|set|put|type|enter|write|change)\s+(?:the\s+)?(.+?)\s+(?:with|to|as|=|:)\s+(.+)$/i); if(!m) return null;
  var h = paHere(); if(!h.sheet && !/^(?:fill|type|enter|put)\b/i.test(text)) return null;
  var f = paFieldIn(paScope(), paLow(m[1]).replace(/\s+(field|box)$/, '')); if(!f) return null;
  if(f.el.type === 'password') return null;
  var a = h.agent, v = m[2].trim().replace(/^["']|["']$/g, '');
  return paLive(a, tr('filling in') + ' ' + f.label + '.', [f.label + ': ' + v], function(){
    if(!paSetField(f.el, v)){ agDock(a.name + ': ' + f.label + ' ' + tr('did not take') + ' "' + v + '".'); return; }
    paShowFill(a, f.el.tagName === 'SELECT' ? [] : [{ el:f.el, label:f.label, value:f.el.value }], function(){ agDock(a.name + ': ' + f.label + ' ' + tr('is filled in. Nothing is saved until you say save it and tap Confirm.')); });
  });
}
function paSearchAct(text, q){
  var t0 = text.replace(/[?!.]+$/, '').trim(), m = t0.match(/^(?:search|search for)\s+(.+)$/i) || t0.match(/^(?:find|look up|filter)\s+(.+?)\s+(?:here|on this page)$/i); if(!m) return null;
  var scope = paScope(), el = Array.prototype.slice.call(scope.querySelectorAll('input')).find(function(x){ return paVisible(x) && (x.type === 'search' || /search|find|filter/i.test((x.id || '') + ' ' + (x.placeholder || ''))) && !x.closest('#bzDock, #agentRoot'); });
  var a = paHere().agent, v = m[1];
  if(!el){      // no search box here: open the row that has the name
    if(!_paSent) return null;
    var row = Array.prototype.slice.call(scope.querySelectorAll('.row')).find(function(x){ return paVisible(x) && paLow(x.textContent).indexOf(paLow(v)) > -1; }); if(!row) return null;
    return paLive(a, tr('here is') + ' ' + v + '.', [], function(){ row.scrollIntoView({ block:'center' }); row.click(); agDock(a.name + ': ' + tr('here is') + ' ' + v + '.'); });
  }
  return paLive(a, tr('searching for') + ' ' + v + '.', [], function(){ paSetField(el, v); paShowFill(a, [{ el:el, label:tr('search'), value:v }], function(){ agDock(a.name + ': ' + tr('these are the results for') + ' ' + v + '.'); }); });
}
function paSaveAct(text, q){
  if(!/^(?:please\s+)?(?:save|save it|save this|save the form|submit|submit it|finish it|send it now)$/.test(q)) return null;
  if(typeof _bzJob !== 'undefined' && _bzJob) return null;
  var h = paHere(); if(!h.sheet) return null;
  var a = h.agent, b = paButtons(h.sheet).find(function(x){ return /btn-primary/.test(x.className) && !PA_STOP.test(x.textContent); }) || paButtons(h.sheet).find(function(x){ return /^(save|send|submit|done|record|open till)/i.test(String(x.textContent).trim()); });
  if(!b) return { agent:a, text:a.name + ': ' + tr('I cannot see a Save button on this form.') };
  var label = String(b.textContent).trim().slice(0, 40);
  return paLive(a, tr('I will press') + ' ' + label + ' ' + tr('after you tap Confirm.'), [], function(){ agDock(a.name + ': ' + tr('press') + ' ' + label + ' ' + tr('on') + ' ' + (h.title || tr('this form')) + '?', [], 'Confirm', function(){ paPress(a, b, label); }); });
}
function paHelpAct(text, q){
  if(!/^(what can (you|i|this agent|the agent) do here|help( me)? (here|on this page)|what can this page do|what does this (page|agent) do|who is (on|working on) this page)$/.test(q)) return null;
  var a = paHere().agent;
  return { agent:a, text:a.name + ': ' + tr('on') + ' ' + (a.page || tr('this page')) + ' ' + tr('I can do these for you. Anything that saves, sends or records money waits for your Confirm tap.'), lines:(a.tips || []).filter(function(x){ return !/^(?:open |what can you do)/.test(x); }).concat(paButtons(paScope()).map(function(b){ return String(b.textContent || b.getAttribute('aria-label')).trim().replace(/\s+/g, ' '); }).filter(function(x, i, l){ return x.length > 2 && x.length < 28 && !PA_STOP.test(x) && l.indexOf(x) === i; }).slice(0, 4).map(function(x){ return 'press ' + x; }), [tr('fill a field, for example: fill name with Maria'), tr('save it')]) };
}
function paAgentsAct(text, q){
  if(!/^(?:show|list|open|see)?\s*(?:me\s+)?(?:all\s+)?(?:the\s+|your\s+|my\s+)?(?:page\s+)?agents$|^(?:what|which) (?:page )?agents (?:do you have|are there)$|^who are your agents$/.test(q)) return null;
  var run = function(){ paOpenAgentsSheet(); }; run._paSelf = true;
  return { agent:{ name:'Blaze' }, text:tr('Every page has its own agent. Opening the list.'), run:run };
}
function paOpenAgentsSheet(){
  var list = paAgents();
  var html = '<div class="sheet-head"><h2>' + esc(tr('Blaze page agents')) + '</h2></div>' +
    '<div class="banner">' + esc(tr('Every page has its own agent. Tell Blaze what to do and the agent of that page does it there: it opens the form, fills it in and presses the button. Anything that saves, sends, records money or changes stock waits for your Confirm tap.')) + '</div>' +
    '<div class="rowlist">' + list.map(function(a){
      return '<div class="row" data-pa="' + esc(a.id) + '" style="cursor:pointer;"><div class="main"><div class="title">' + esc(a.name) + '</div><div class="sub">' + esc((atFor(a).length ? atFor(a).map(function(t){ return tr(t[0]); }) : (a.tips || []).slice(0, 2)).join(' \u00b7 ')) + '</div></div></div>';
    }).join('') + '</div>';
  var ov = openSheet(html);
  ov.querySelectorAll('[data-pa]').forEach(function(el){
    el.addEventListener('click', function(){
      var a = paAgent(el.getAttribute('data-pa')); if(!a) return;
      paOpen(a); paMark(a);
      var tl = atFor(a).map(function(t){ return tr(t[0]); });
      agDock(a.name + ': ' + tr('I am on') + ' ' + a.page + '. ' + tr('Tell me what to do here.'), tl.length ? [tr('Or tap one of my smart tools:')] : (a.tips || []).slice(0, 3), null, null, tl.length ? tl : null, tl.length ? function(x){ agDockSay(x); } : null);
    });
  });
}
/* "on the stock page, press add product": open that agent's page first, then hand it the rest */
function paOnPage(text){
  var m = text.replace(/[?!.]+$/, '').match(/^(?:please\s+)?(?:on|in|at|go to|open)\s+(?:the\s+|my\s+)?(.+?)\s+(?:page|screen|tab)\s*(?:,|and then|and|then)?\s+(.{3,})$/i); if(!m) return null;
  var w = paLow(m[1]), a = paAgents().find(function(x){ return x.words && x.words.test(w); }) || paAgents().find(function(x){ return paLow(x.page).indexOf(w) > -1; });
  if(!a) return null;
  var rest = m[2];
  return paSend(a, rest);
}
function paExec(r, a){
  if(!r){ agDock((a ? a.name + ': ' : '') + tr('I did not understand that.')); return; }
  if(r.confirm){
    agDock(r.text, r.lines, r.confirmLabel, function(){ Promise.resolve().then(r.confirm).then(function(m){ agDock((m || tr('Done.')) + ' ' + tr('What next?')); }, function(){ agDock(tr('That did not work. Nothing was changed.')); }); });
    return;
  }
  agDock(r.text, r.lines);
  if(r.run){ if(r.run._paSelf) r.run(); else agWatchShow(r.run); }
  else if(r.page && r.open !== false){ try{ handleDrawerAction(r.page); }catch(e){} }
  else if(r.go){ try{ openSmartSection(r.go); }catch(e){} }
}

/* ---- the Email agent: any address the owner types, sent only after Confirm ---- */
function paFindInvoice(text, q){
  var list = (State.invoices || []).slice(), wantR = /\breceipt\b/.test(q) && !/\binvoice\b/.test(q);
  list = list.filter(function(r){ return wantR ? r.type === 'receipt' : r.type !== 'receipt'; });
  var num = (text.match(/\b((?:inv|rec|r)[\w\/-]*\d+|\d{3,})\b/i) || [])[1];
  if(num){ var n = paLow(num); var hit = list.find(function(r){ return paLow(r.number) === n || paLow(r.number).replace(/^\D+0*/, '') === n.replace(/^\D+0*/, ''); }); if(hit) return hit; }
  var c = paCustomerIn(text);
  if(c){ var byC = list.find(function(r){ return r.customerId === c.id || paLow(r.billToName) === paLow(c.name); }); if(byC) return byC; }
  var byName = list.find(function(r){ var b = paLow(r.billToName); return b.length > 2 && b !== 'customer' && q.indexOf(b) > -1; }); if(byName) return byName;
  if(/\b(last|latest|newest|recent|that|this)\b/.test(q)) return list[0] || null;
  return null;
}
function paFindQuote(text, q){
  var list = (State.quotes || []).slice().sort(function(a, b){ return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
  var num = (text.match(/\b(quo[\w\/-]*\d+)\b/i) || [])[1];
  if(num){ var hit = list.find(function(x){ return paLow(x.number) === paLow(num); }); if(hit) return hit; }
  var c = paCustomerIn(text);
  if(c){ var byC = list.find(function(x){ return x.customerId === c.id || paLow(x.billToName) === paLow(c.name); }); if(byC) return byC; }
  var byName = list.find(function(x){ var b = paLow(x.billToName); return b.length > 2 && q.indexOf(b) > -1; }); if(byName) return byName;
  if(/\b(last|latest|newest|recent|that|this)\b/.test(q)) return list[0] || null;
  return null;
}
function paEmailAct(text, q){
  var to = paEmailIn(text); if(!to) return null;
  if(!/\b(e-?mail|mail|send|forward)\b/.test(q.replace(paLow(to), ' '))) return null;
  var a = paAgent('email'), me = paMe(), contact = '', job = null, rest = text.replace(to, ' ');
  try{ contact = senderContactLine(); }catch(e){}
  var lq = paLow(rest);
  if(/\b(invoice|receipt)s?\b/.test(lq)){
    var rec = paFindInvoice(rest, lq);
    if(!rec){ _paMail = { to:to, kind:'invoice', at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('which invoice? Say its number, the customer\u2019s name or "the last invoice".') }; }
    var ictx = documentSendCtx(rec, rec.type === 'receipt' ? 'receipt' : 'invoice', { customerId:rec.customerId || null });
    job = { what:(rec.type === 'receipt' ? 'Receipt ' : 'Invoice ') + rec.number, ctx:ictx, name:rec.billToName && rec.billToName !== 'Customer' ? rec.billToName : '' };
  } else if(/\b(quote|quotation)s?\b/.test(lq)){
    var qu = paFindQuote(rest, lq);
    if(!qu){ _paMail = { to:to, kind:'quote', at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('which quote? Say its number, the customer\u2019s name or "the last quote".') }; }
    var qt = fmtMoney(draftTotal(qu));
    job = { what:'Quote ' + qu.number, name:qu.billToName || '', ctx:{
      title:tr('Send quote'), summaryHtml:esc('Quote ' + qu.number) + ' \u00b7 <strong class="num">' + esc(qt) + '</strong>', subject:'Quote ' + qu.number + ' from ' + me.name, defaultRecipient:'manual',
      emailBody:function(name, hasPdf){ return ['Dear ' + (name || 'Sir/Madam') + ',', '', (hasPdf ? 'Please find attached' : 'Here are the details of') + ' quote ' + qu.number + ' from ' + me.name + '.', '', 'Quoted total: ' + qt, qu.validUntil ? 'Valid until: ' + fmtDateNice(qu.validUntil) : '', '', contact ? 'If you have any questions, please contact us on ' + contact + '.' : 'If you have any questions, simply reply to this message.', '', 'Kind regards,', me.name].join('\n').replace(/\n\n\n/g, '\n\n'); },
      shortText:function(name){ return 'Hello' + (name ? ' ' + name : '') + ', quote ' + qu.number + ' from ' + me.name + ': ' + qt + '.'; },
      buildFile:async function(){ var d = await btQuotePdf(qu); return d ? new File([d.output('blob')], qu.number + '.pdf', { type:'application/pdf' }) : null; },
      audit:{ action:'invoice_shared', entityType:'quote', entityId:qu.id, label:'Quote ' + qu.number }
    } };
  } else if(/\bstatement\b/.test(lq)){
    var c = paCustomerIn(rest);
    if(!c){ _paMail = { to:to, kind:'statement', at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('whose statement? For example: email statement for Maria to name@mail.com.') }; }
    var S = null;
    job = { what:'Statement of account for ' + c.name, name:c.name, prepare:async function(){ var led = await customerLedgerOnce(c.id); var d = new Date(); d.setDate(d.getDate() - 90); S = statementBuild(c, led, todayKey(d), todayKey()); }, ctx:{
      title:tr('Send statement'), summaryHtml:esc('Statement for ' + c.name), subject:'Statement of account from ' + me.name, defaultRecipient:'manual',
      emailBody:function(name, hasPdf){ return ['Dear ' + (name || c.name) + ',', '', (hasPdf ? 'Please find attached' : 'Here is') + ' your statement of account from ' + me.name + ' for the last 90 days.', '', S ? 'Balance owing: ' + fmtMoney(S.closing) : 'Balance owing: ' + fmtMoney(c.balance || 0), '', contact ? 'If you have any questions, please contact us on ' + contact + '.' : 'If you have any questions, simply reply to this message.', '', 'Kind regards,', me.name].join('\n'); },
      shortText:function(name){ return 'Hello ' + (name || c.name) + ', your balance with ' + me.name + ' is ' + fmtMoney(S ? S.closing : (c.balance || 0)) + '.'; },
      buildFile:async function(){ if(!S) return null; var d = await statementPdf(c, S); return d ? new File([d.output('blob')], 'statement-' + c.name.replace(/\s+/g, '-') + '.pdf', { type:'application/pdf' }) : null; },
      audit:{ action:'other', entityType:'statement', entityId:c.id, label:'Statement for ' + c.name }
    } };
  } else {
    var sub = (rest.match(/\bsubject\s*:?\s*["\u201c]?([^"\u201d\n]+?)["\u201d]?(?=\s+(?:saying|say|that|message|body|and say|telling)\b|$)/i) || [])[1] || '';
    var body = (rest.match(/\b(?:saying|that says|to say|and say|telling (?:him|her|them)|message|body)\s*:?\s+([\s\S]+)$/i) || [])[1] || '';
    if(!body){ var mt = rest.match(/\b(?:that|about)\s+([\s\S]{3,})$/i); if(mt) body = mt[1]; }
    if(!body){ var lo = rest.replace(/^\s*(?:please\s+)?(?:send\s+(?:an?\s+)?e-?mail|e-?mail|mail|send)\s+(?:to\s+)?/i, '').replace(/\s+(?:to|at)\s*$/i, '').trim(); if(lo.split(/\s+/).length >= 3) body = lo; }
    body = String(body || '').replace(/^["\u201c]|["\u201d]$/g, '').trim();
    if(/^(?:(?:please|sent|send|e-?mail|mail|an?|the|to)\b\s*)+$/i.test(body)) body = '';
    if(!body){ _paMail = { to:to, kind:'body', at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('what should the email to') + ' ' + to + ' ' + tr('say? Type the message and tap Send, for example: The order is ready.') }; }
    body = body.charAt(0).toUpperCase() + body.slice(1);
    if(!/[.!?]$/.test(body)) body += '.';
    var subject = sub ? paNice(sub) : 'Message from ' + me.name;
    job = { what:'Email', name:'', plain:true, ctx:{ subject:subject, emailBody:function(){ return ['Hello,', '', body, '', 'Kind regards,', me.name].join('\n'); }, defaultRecipient:'manual', audit:{ action:'other', entityType:'email', entityId:null, label:'Email' } } };
  }
  var ready = false; try{ ready = !!emailSendCfg(); }catch(e){}
  var withPdf = !!(job.ctx.buildFile && ready && emailAttachOn());
  var lines = [tr('To:') + ' ' + to, tr('Subject:') + ' ' + job.ctx.subject];
  var withLink = !!(job.ctx.buildFile && ready && pdfLinkReady());
  if(job.ctx.buildFile) lines.push(withPdf ? tr('The PDF goes with it.') : withLink ? tr('A link to the PDF goes in the email.') : ready ? tr('The details go in the email. Attaching the PDF needs the attachment option under Notifications in Settings.') : tr('The PDF can be added in the next step.'));
  if(job.plain) lines.push(job.ctx.emailBody('', false).split('\n')[2]);
  _paMail = null;
  function audit(how){ try{ var u = job.ctx.audit || {}; logAudit(u.action || 'other', u.entityType || 'email', u.entityId || null, (u.label || job.what) + ' ' + how + ' to ' + to + ' by the Email agent at the owner request'); }catch(e){} }
  /* without direct sending (or when it fails) the email is shown ready on screen, with buttons the owner taps: never a silent nothing */
  async function showReady(why){
    if(job.prepare){ try{ await job.prepare(); }catch(e){} }
    if(job.plain){ paMailSheet(to, job.ctx.subject, job.ctx.emailBody('', false), why); audit('prepared'); return why + ' ' + tr('The email is ready on the screen: tap Open in email app or Open in Gmail, then Send.'); }
    var ctx = Object.assign({}, job.ctx, { defaultRecipient:'manual', manualEmail:to, manualName:job.name || '' });
    try{ closeModal(); }catch(e){}
    try{ closeAgentPanel(); }catch(e){}
    openSendSheet(ctx);
    return why + ' ' + tr('The send page is open with') + ' ' + to + ' ' + tr('filled in. Tap Email or Gmail there to send it.');
  }
  if(ready) return { agent:a, text:a.name + ': ' + tr('send') + ' ' + (job.plain ? tr('this email') : job.what) + ' ' + tr('to') + ' ' + to + '? ' + tr('It goes only when you tap Send email.'), lines:lines, confirmLabel:'Send email', confirm:async function(){
    try{
      paMark(a);
      if(job.prepare) await job.prepare();
      var file = null, link = '', linkWhy = ''; if(withPdf || withLink){ try{ file = await job.ctx.buildFile(); }catch(e){ file = null; } }
      if(file && withLink){ var lk = await pdfLinkMake(file, file.name); if(lk.ok) link = '\n\n' + tr('Open the PDF') + ': ' + lk.link + '\n' + tr('This link works for') + ' ' + lk.days + ' ' + tr('days.'); else linkWhy = lk.reason; }
      var att = !!file && withPdf, plainB = job.ctx.emailBody(job.name, false) + link;
      var res = await emailSendNow(to, job.ctx.subject, att ? job.ctx.emailBody(job.name, true) + link : plainB, att ? { file:file } : null, plainB);
      if(!res.ok) return await showReady(paMailWhy(res));
      audit('emailed');
      try{ syncNowSafe(); }catch(e){}
      return tr('Sent to') + ' ' + to + '.' + (job.ctx.buildFile ? ' ' + ((withPdf || withLink) && !file ? tr('The PDF could not be made, so the details went without it.') : emailPdfNote({ attached:!!res.attached, wanted:att, why:res.pdfWhy, size:file ? file.size : 0, link:!!link, linkWhy:linkWhy })) : '') + ' ' + tr('If it does not arrive, check spam, and check that your EmailJS template sends To email {{to_email}}.');
    }catch(e){ return tr('The email could not be sent because of an error in Pesa:') + ' ' + String(e && e.message || e).slice(0, 120) + '. ' + tr('Nothing was sent.'); }
  } };
  return { agent:a, text:a.name + ': ' + tr('Pesa cannot send emails by itself yet, so I will get this one ready for you to send to') + ' ' + to + '. ' + tr('To let me send straight away, add your EmailJS details in Settings, Notifications and email.'), lines:lines, confirmLabel:'Get it ready', confirm:async function(){
    paMark(a);
    try{ return await showReady(tr('Email sending is not set up yet.')); }
    catch(e){ return tr('I could not open the email because of an error in Pesa:') + ' ' + String(e && e.message || e).slice(0, 120) + '.'; }
  } };
}
/* why a direct send did not go, in plain words */
function paMailPending(){ return _paMail && Date.now() - _paMail.at < 5 * 60000 ? _paMail : null; }
function paMailWhy(res){
  if(!res || res.reason === 'not_configured') return tr('Email sending is not set up yet: add your EmailJS service ID, public key and message template in Settings, Notifications and email.');
  if(res.reason === 'daily_limit') return tr('Today\u2019s limit of 30 emails from this phone is used up, so it was not sent.');
  if(res.reason === 'network') return tr('There is no internet connection, so it was not sent.');
  var d = String(res.detail || ''), hint = '';
  if(/public key|user id|user_id/i.test(d)) hint = tr('Check the public key in Settings, Notifications and email.');
  else if(/template/i.test(d)) hint = tr('Check the message template ID in Settings, Notifications and email.');
  else if(/service/i.test(d)) hint = tr('Check the service ID in Settings, Notifications and email.');
  else if(/non-browser|disabled|blocked|origin|domain/i.test(d)) hint = tr('In your EmailJS account, under Account, Security, allow this website.');
  else if(/limit|quota|429/i.test(d)) hint = tr('Your EmailJS account has used up its emails for now.');
  else hint = tr('Check the EmailJS details in Settings, Notifications and email.');
  return tr('EmailJS did not send it') + (d ? ' (' + d + ')' : '') + '. ' + hint;
}
/* the email on screen: To, Subject, the message, and buttons that open the phone's own email app or Gmail */
function paMailSheet(to, subject, body, why){
  try{ closeModal(); }catch(e){}
  try{ closeAgentPanel(); }catch(e){}
  var mailto = 'mailto:' + encodeURIComponent(to).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  var gm = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Email ready to send') + '</h2></div>' +
    (why ? '<div class="banner">' + esc(why) + '</div>' : '') +
    '<div class="field"><label>' + tr('To') + '</label><input id="pmTo" type="email" value="' + esc(to) + '"></div>' +
    '<div class="field"><label>' + tr('Subject') + '</label><input id="pmSub" value="' + esc(subject) + '"></div>' +
    '<div class="field"><label>' + tr('Message') + '</label><textarea id="pmBody" rows="7">' + esc(body) + '</textarea></div>' +
    '<div class="actions" style="flex-wrap:wrap;gap:8px;">' +
      '<a class="btn btn-primary btn-block" id="pmApp" href="' + esc(mailto) + '" style="text-decoration:none;justify-content:center;">' + tr('Open in email app') + '</a>' +
      '<a class="btn btn-ghost btn-block" id="pmGmail" href="' + esc(gm) + '" target="_blank" rel="noopener" style="text-decoration:none;justify-content:center;">' + tr('Open in Gmail') + '</a>' +
      '<button class="btn btn-ghost btn-block" id="pmCopy" type="button">' + tr('Copy the message') + '</button>' +
    '</div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin-top:8px;">' + tr('Nothing is sent until you tap Send in your email app or Gmail.') + '</div>', { center:true });
  function cur(){ return { to:ov.querySelector('#pmTo').value.trim(), su:ov.querySelector('#pmSub').value, bo:ov.querySelector('#pmBody').value }; }
  function relink(){
    var c = cur();
    ov.querySelector('#pmApp').href = 'mailto:' + encodeURIComponent(c.to).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(c.su) + '&body=' + encodeURIComponent(c.bo);
    ov.querySelector('#pmGmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(c.to) + '&su=' + encodeURIComponent(c.su) + '&body=' + encodeURIComponent(c.bo);
  }
  ['#pmTo', '#pmSub', '#pmBody'].forEach(function(id){ ov.querySelector(id).addEventListener('input', relink); });
  ov.querySelector('#pmCopy').addEventListener('click', function(){ var c = cur(); try{ copyText('To: ' + c.to + '\nSubject: ' + c.su + '\n\n' + c.bo, tr('Email copied')); }catch(e){} });
  return ov;
}

/* ---- Blaze hands each command to the agents ---- */
function paPre(text, q){
  var fns = [paAgentsAct, paHelpAct, paEmailAct, paOnPage];
  for(var i = 0; i < fns.length; i++){ var r = fns[i](text, q); if(r) return r; }
  return null;
}
/* the page agents' own jobs: the agent of the page on screen is asked first, then the others, then the jobs every agent can do on any page */
function paActs(text, q){
  var here = paHere().agent, list = [here].concat(paAgents().filter(function(x){ return x !== here; }));
  for(var j = 0; j < list.length; j++){
    var acts = list[j].acts || [];
    for(var k = 0; k < acts.length; k++){ var r2 = acts[k](text, q); if(r2) return r2; }
  }
  var live = [paSaveAct, paPressAct, paFillAct, paSearchAct, paFindAct, paOpenAct];
  for(var n = 0; n < live.length; n++){ var r3 = live[n](text, q); if(r3) return r3; }
  return null;
}
function paFirst(text, q){ return paPre(text, q) || paActs(text, q); }
/* Blaze already does this itself (asks Confirm, or fills a form): keep that working as it is */
function paBaseActs(r){ return !!(r && (r.confirm || r.run || r.choices) && !/^(I cannot do that one by myself yet|I did not understand|I am not sure)/.test(r.text || '')); }
function paFinish(r){
  if(r.agent && r.agent.name) _paActive = { name:r.agent.name, at:Date.now() };
  if(r.run && !r.confirm){
    r.run._paSelf = true;
    var panel = document.getElementById('agentRoot');
    if(r.live && panel && panel.firstChild){ closeAgentPanel(); setTimeout(r.run, 250); return { text:r.text, lines:r.lines }; }
    r.open = true;
  }
  return r;
}
function paTag(r, text){
  if(!r || !r.text || /^(I did not understand|I am not sure)/.test(r.text)) return;
  var a = r.page ? paAgents().find(function(x){ return x.key === r.page; }) : null;
  if(!a){ var low = paLow(text); a = paAgents().find(function(x){ return x.words && x.words.test(low); }); }
  if(a){ r.agentName = a.name; _paActive = { name:a.name, at:Date.now() }; }
}
(function(){
  if(typeof agentParse !== 'function') return;
  /* remember which page opened the sheet on screen, so the right agent is on duty whatever its title says */
  if(typeof handleDrawerAction === 'function'){
    var hda = handleDrawerAction;
    handleDrawerAction = function(key){
      var was = paTopSheet(), tag = function(){ var ov = paTopSheet(); if(ov && ov !== was && !ov._paKey) ov._paKey = key; return !!ov && ov !== was; }, out = hda.apply(this, arguments);
      if(!tag() && !/^tab-/.test(key)) paWait(tag, function(){}, 600);
      return out;
    };
  }
  var base = agentParse;
  agentParse = function(raw){
    var text = String(raw || '').trim(), q = paLow(text).replace(/[?!.]+$/, ''), staff = false;
    try{ staff = isManagerOrOwner(); }catch(e){}
    if(!q || !staff) return base(raw);
    var r = null, b, pm = paMailPending();
    _paMail = null;
    if(pm && !paEmailIn(text) && !/^(open|go to|go back|show|add|record|sell|close|press|tap|fill|create|make|new|on the|change|edit|search|find|delete|remove|what|how|who|why|where|when)\b/.test(q)){
      if(/^(cancel|stop|never ?mind|forget it|no|leave it)\b/.test(q)) return { text:tr('Cancelled. No email was sent.') };
      var t2 = pm.kind === 'body' ? 'email ' + pm.to + ' saying ' + text : 'email ' + (pm.kind === 'statement' ? 'statement for ' : pm.kind + ' ') + text + ' to ' + pm.to;
      try{ r = paEmailAct(t2, paLow(t2)); }catch(e){ r = null; }
      if(r) return paFinish(r);
    }
    try{ r = paPre(text, q); }catch(e){ r = null; }
    if(r) return paFinish(r);
    b = base(raw);
    if(!paBaseActs(b)){ try{ r = paActs(text, q); }catch(e){ r = null; } if(r) return paFinish(r); }
    try{ paTag(b, text); }catch(e){}
    return b;
  };
  if(typeof agentBlazeJob === 'function'){
    var bj = agentBlazeJob;
    agentBlazeJob = function(t){
      try{ var s = String(t || '').trim(), q = paLow(s).replace(/[?!.]+$/, ''); if(isManagerOrOwner() && (paMailPending() || paFirst(s, q))) return false; }catch(e){}
      return bj(t);
    };
  }
  /* while Blaze waits for what an email should say (or which invoice), the next words belong to that email */
  if(typeof agFormMatch === 'function'){ var fmx = agFormMatch; agFormMatch = function(t){ return paMailPending() ? null : fmx(t); }; }
  if(typeof agJobMatch === 'function'){ var jmx = agJobMatch; agJobMatch = function(t){ return paMailPending() ? null : jmx(t); }; }
  if(typeof agDockSay === 'function'){
    var dsx = agDockSay;
    agDockSay = function(text){
      var t = String(text || ''), mail = (paEmailIn(t) && /^\W*(?:please\s+)?(?:blaze[\s,]+)?(?:e-?mail|mail|send|forward)\b/i.test(t)) || !!paMailPending();
      if(!mail || typeof _bzJob === 'undefined' || !_bzJob || (_bzJob.field && !paMailPending())) return dsx.apply(this, arguments);
      var keep = _bzJob; _bzJob = null;
      try{ return dsx.apply(this, arguments); } finally { if(!_bzJob) _bzJob = keep; }
    };
  }
  if(typeof agWatchShow === 'function'){
    var ws = agWatchShow;
    agWatchShow = function(open, label){ if(open && open._paSelf){ open(); return; } return ws(open, label); };
  }
  if(typeof agDock === 'function'){
    var dk = agDock;
    agDock = function(){ var out = dk.apply(this, arguments); try{ paMarkDock(); }catch(e){} return out; };
  }
  try{ setInterval(function(){ try{ paMarkDock(); }catch(e){} }, 1500); }catch(e){}
})();

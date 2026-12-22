/* ============================== BLAZE SPEAKS UP ==============================
 * Owner, 2026-12-22: make Blaze more proactive with the model he has now. The model is not asked to do any of this, because tests showed
 * it ignores such instructions (0 of 8 answers). The app does it, from the shop's own records:
 *  1. Speaks up: the most urgent thing that needs the owner shows in the Blaze bar with one button. Each one at most once a day, at least
 *     LD_GAP apart, never on the Sell page, on the POS, with items in the cart, with a form open or while typing, and it steps aside the
 *     moment a sale starts. Owners and managers only. Switch in the Blaze panel, or say "stop speaking up".
 *  2. Next step: an answer that has no button of its own gets one that fits it (ldNext), for the rules and for the model's answers.
 *  3. A few everyday sentences the rules read wrongly or not at all are read as the command they mean (LD_SAY).
 * Buttons only open a page or ask Blaze the next question. Nothing here sends, pays, saves or changes anything. */
var LD = { due:0, say:'' }, LD_GAP = 30 * 60000, LD_WAIT = 6000;
function ldStaff(){ try{ return !!(State.session && isManagerOrOwner() && !isRestricted()); }catch(e){ return false; } }
function ldOn(){ try{ return agentOn() && localStorage.getItem('pesa_lead_off') !== '1'; }catch(e){ return true; } }
function ldSet(on){ try{ if(on) localStorage.removeItem('pesa_lead_off'); else localStorage.setItem('pesa_lead_off', '1'); }catch(e){} }
function ldKey(){ var ws = 'default', u = 'guest'; try{ ws = WS.id || 'default'; }catch(e){} try{ u = State.session.userId || 'guest'; }catch(e){} return 'pesa_lead_' + ws + ':' + u; }
function ldSeen(){ var o = null; try{ o = JSON.parse(localStorage.getItem(ldKey()) || 'null'); }catch(e){} return o && o.day === todayKey() && o.ids ? o : { day:todayKey(), ids:{}, at:o && o.at || 0 }; }
function ldMark(id){ var o = ldSeen(); o.ids[id] = 1; o.at = Date.now(); try{ localStorage.setItem(ldKey(), JSON.stringify(o)); }catch(e){} }
function ldPro(){ try{ return smPro(); }catch(e){ return false; } }

/* what needs the owner now, most urgent first. Every figure comes from the records. */
function ldList(){
  var L = [], add = function(id, text, lines, label, go){ L.push({ id:id, text:text, lines:lines || [], label:label, go:go }); };
  try{ agentRiskFindings().filter(function(f){ return f.level === 'high'; }).forEach(function(f){ var till = f.key.indexOf('short|') === 0 && ldPro(); add('risk-' + f.key.split('|').slice(0, 2).join('-'), f.title + '.', [f.body], till ? 'Look at the till' : 'Open risk warnings', function(){ openSmartSection(till ? 'sm:loss' : 'risk'); }); }); }catch(e){}
  try{
    var re = reorderSuggestions(), out = re.filter(function(r){ return r.stock <= 0 && r.perDay > 0; }), low = re.length - out.length;
    if(out.length) add('out', out.slice(0, 2).map(function(r){ return r.product.name; }).join(' ' + tr('and') + ' ') + ' ' + tr(out.length === 1 ? 'is out of stock and customers buy it.' : 'are out of stock and customers buy them.'), [out.length > 2 ? out.length - 2 + ' ' + tr('more are out of stock.') : '', low ? low + ' ' + tr(low === 1 ? 'more is running low.' : 'more are running low.') : ''], 'See what to order', openReorderSheet);
  }catch(e){}
  try{
    var late = lateCustomers();
    if(late.length){ var c = late[0], sum = late.reduce(function(a, x){ return a + Number(x.balance); }, 0);
      add('late', c.name + ' ' + tr('owes') + ' ' + fmtMoney(c.balance) + ' ' + tr('and has not paid for') + ' ' + customerDaysLate(c) + ' ' + tr('days') + '.', late.length > 1 ? [late.length + ' ' + tr('customers are late') + ', ' + fmtMoney(sum) + ' ' + tr('in all') + '.'] : [], 'Write the reminder', function(){ docDebtorChaseRequest('chase debtors').confirm(); }); }
  }catch(e){}
  try{ if(ldPro()){ var b = smPriceAdvice().low.filter(function(x){ return x.below; }); if(b.length) add('below', b[0].product.name + ' ' + tr('sells for') + ' ' + fmtMoney(b[0].sell) + ' ' + tr('but costs you') + ' ' + fmtMoney(b[0].cost) + '.', b.length > 1 ? [b.length + ' ' + tr('products sell below cost.')] : [], 'Check the prices', function(){ openSmartSection('sm:price'); }); } }catch(e){}
  /* the other alerts Pesa already works out: urgent ones, and the monthly jobs that are due */
  try{ smartAlerts().filter(function(a){ return a.go && !/^(?:reorder|late|sm-|agent-|thinmargin|risk)/.test(a.id) && (a.level === 'high' || /^auto-(?:rep|sup|inv)$/.test(a.id)); }).forEach(function(a){ add('al-' + a.id, tr(a.title) + '.', a.body ? [tr(a.body)] : [], a.label || 'Open', function(){ openSmartSection(a.go); }); }); }catch(e){}
  return L.map(function(x){ x.lines = x.lines.filter(Boolean); return x; });
}
/* true when nobody is busy: no sale, form, typing, other question or window */
function ldSelling(){ try{ return State.tab === 'sell' || !!(State.cart && State.cart.length) || !!POS.open; }catch(e){ return true; } }
function ldFree(){
  try{
    if(document.hidden || !ldStaff() || !agentReady() || !lkVisible() || ldSelling() || lkTyping()) return false;
    if(document.querySelector('#modalRoot .overlay,#authModalRoot .overlay,#agentRoot > *,#pesaIntro') || document.getElementById('bzDock') || _bzJob || LINK.chain.length) return false;
    if(!smAuto() && ldPro() && smMorningOn() && localStorage.getItem(smMorningKey()) !== todayKey()) return false;   // the morning report goes first
    return true;
  }catch(e){ return false; }
}
function ldShow(x){
  ldMark(x.id);
  agDock(x.text, x.lines, x.label, function(){ agDockClose(); setTimeout(x.go, 60); });
  var d = document.getElementById('bzDock'); if(d) d.setAttribute('data-lead', x.id);
  try{ logAudit('other', 'agent', null, 'Blaze spoke up: ' + x.text); }catch(e){}
}
function ldTick(){
  try{
    var d = document.getElementById('bzDock');
    if(d && d.hasAttribute('data-lead') && ldSelling()){ agDockClose(); return; }   // a sale starts: Blaze steps aside
    if((navigator.webdriver && !window.__leadForce) || !ldOn() || !ldFree()){ LD.due = 0; return; }
    if(!LD.due){ LD.due = Date.now() + LD_WAIT; return; } if(Date.now() < LD.due) return;
    LD.due = 0;
    var s = ldSeen(); if(Date.now() - s.at < LD_GAP) return;
    var x = ldList().filter(function(i){ return !s.ids[i.id]; })[0]; if(x) ldShow(x);
  }catch(e){}
}
setInterval(ldTick, 2000);

/* ---- the next step after an answer. q is the question, used the tools the model read (if any) ---- */
var LD_NEXT = [
  [/\b(?:owes?|owing|debts?|debtors?|debiteure|skuld)\b(?!.*\bdo i owe\b)/, /customers_owing/, 'Write the reminders', 'chase debtors', function(){ return State.customers.some(function(c){ return Number(c.balance) > 0; }); }],
  [/\b(?:low|out of stock|reorder|running out|voorraad)\b/, /low_stock|out_of_stock/, 'See what to order', 'what should I order', function(){ return reorderSuggestions().length > 0; }],
  [/\b(?:not selling|slow|dead stock)\b/, /slow_movers/, 'Check my prices', 'price advice', ldPro],
  [/\b(?:best|top) (?:sellers?|selling|products?)\b/, /top_products/, 'Show what is not selling', 'what is not selling'],
  [/\b(?:compare|than last|down|forecast)\b/, /compare_periods/, 'See the top sellers', 'top sellers this week'],
  [/\b(?:profit|margin|wins)\b/, /profit_and_loss/, 'Check my prices', 'price advice', ldPro],
  [/\b(?:till|short|kasregister)\b/, /till_status/, 'See the loss alerts', 'loss alerts', ldPro],
  [/\b(?:sales?|sold|sell|takings|turnover|verkope)\b/, /shop_summary|sales_by_period/, 'Compare with last week', 'compare this week with last week']
];
function ldNext(q, used){
  if(!ldStaff() || !ldOn()) return null;
  q = String(q || '').toLowerCase(); used = (used || []).join(' ');
  for(var i = 0; i < LD_NEXT.length; i++){ var n = LD_NEXT[i];
    if(!(used ? n[1].test(used) : n[0].test(q)) || q.replace(/[?!.]+$/, '') === n[3].toLowerCase()) continue;
    try{ if(!n[4] || n[4]()) return { label:tr(n[2]), say:n[3] }; }catch(e){}
    return null; }
  return null;
}

/* ---- everyday sentences, read as the command they mean ---- */
var LD_SAY = [
  [/^(?:my |the )?(?:business|shop|sales|trade|things) (?:is|are|has been|have been) (?:very |so |too |really )?(?:slow|quiet|down|bad|low|dropping)(?: (?:today|this week|lately|now|these days))?$|^why (?:is|are) (?:my |the )?(?:business|sales|shop) (?:so )?(?:slow|quiet|down|bad|low)$/, 'compare this week with last week'],
  [/^what(?:'s| is| are)? (?:my |the )?(?:running )?low(?: on stock| in stock| now)?$|^wat (?:is|raak) (?:laag|min)$/, 'show low stock'],
  [/^(?:what|wat) (?:do i need|must i|should i|do we need|must we|should we|moet ek) (?:to )?(?:buy|restock|stock up on|get|koop|bestel)(?: today| now| this week)?$/, 'what should I order']
];
function ldRead(t){
  var q = String(t || '').trim().toLowerCase().replace(/^(?:(?:hi|hey|blaze|please|ok|so|eish)[\s,]+)*/, '').replace(/[?!.]+$/, '').replace(/\s+/g, ' ').replace(/ (?:please|pls|thanks|boss)$/, '');
  for(var i = 0; i < LD_SAY.length; i++) if(LD_SAY[i][0].test(q)) return LD_SAY[i][1];
  return '';
}
function ldSwitch(t){
  var q = String(t || '').trim().toLowerCase().replace(/^(?:(?:blaze|please)[\s,]+)*/, '').replace(/[?!.]+$/, '');
  if(/^(?:stop|do not|don'?t) (?:speak(?:ing)? up|(?:give|giving) me tips|pop(?:ping)? up)$|^turn off (?:blaze )?(?:tips|speaking up)$/.test(q)){ ldSet(false); return { text:tr('Okay. I will wait until you ask me. Say "speak up" to switch this on again.') }; }
  if(/^(?:start )?speak(?:ing)? up(?: again)?$|^turn on (?:blaze )?(?:tips|speaking up)$/.test(q)){ ldSet(true); return { text:tr('Okay. I will tell you when something needs you, but never during a sale.') }; }
  return null;
}
(function(){
  docSmartParse = (function(orig){ return function(t){
    var r = ldSwitch(t); if(r) return r;
    var as = ldStaff() ? ldRead(t) : '';
    r = orig.call(this, as || t);
    try{ if(r && !r.confirm && !r.run && !r.page && !r.go && !r.open && !r.choices && !r.next && !/did not understand|cannot do that one|not sure/i.test(r.text)) r.next = ldNext(as || t); }catch(e){}
    return r;
  }; })(docSmartParse);
  agDock = (function(orig){ return function(){ var d = document.getElementById('bzDock'); if(d) d.removeAttribute('data-lead'); return orig.apply(this, arguments); }; })(agDock);
})();

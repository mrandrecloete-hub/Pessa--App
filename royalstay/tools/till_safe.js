/* ============================== TILL SAFETY ==============================
 * Four gaps closed at the owner's request (2026-12-28):
 *  1. cash paid out of the drawer that is not a recorded expense needs a reason, and a cashier needs a manager or the owner
 *  2. the person who worked the till counts first and only then sees what should be there; every count is kept
 *  3. items taken off a sale, and sales cancelled before payment, are written in the Activity log
 *  4. many refunds, discounts, cancelled sales or payouts by one person raise a warning (never an accusation) */
function tillBlind(session){
  if(!State.session || isOwner()) return false;
  return isRestricted() || !!(session && session.cashierId && session.cashierId === State.session.userId);
}
function tillBlindHtml(session, t){
  return '<div class="tillcard"><div class="section-title" style="margin-top:0;">'+tr('Sales this shift')+'</div>' +
    '<div class="tillrow"><span class="l">'+tr('Opening float')+'</span><span class="v num">'+fmtMoney(session.openingFloat||0)+'</span></div>' +
    '<div class="tillrow grand"><span class="l">'+tr('Total items sold')+'</span><span class="v">'+t.itemTotal+'</span></div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin-top:6px;">'+tr('Count the cash first. RoyalStay shows the amounts after your count.')+'</div></div>';
}
/* expenses that were paid from the drawer while this till was open */
function lkTillDrawerExpenses(session){
  if(!session || !session.openedAt) return { total:0, n:0 };
  var from = new Date(session.openedAt).getTime(), one = (State.tillSessions || []).filter(function(t){ return t.status === 'open'; }).length <= 1, list = (State.expenses || []).filter(function(e){
    if((e.paidFrom || '') !== 'Cash drawer') return false;
    if(e.tillId) return e.tillId === session.id;
    var at = new Date(e.createdAt || 0).getTime();
    return one && at >= from && (!session.closedAt || at <= new Date(session.closedAt).getTime());
  });
  return { total:mRound2(list.reduce(function(a, e){ return a + (Number(e.amount) || 0); }, 0)), n:list.length };
}
/* the close screen starts with those expenses filled in, so nobody types them twice */
function linkTillPrefill(ov, session){
  var x = lkTillDrawerExpenses(session), po = ov.querySelector('#tcPayout'); if(!(x.total > 0) || !po || po.value) return;
  po.value = x.total; var d = document.createElement('div'); d.id = 'tcLinkNote'; d.style.cssText = 'font-size:12px;color:var(--text-muted);margin:-4px 0 8px;';
  d.textContent = tr('Cash paid out is filled in from') + ' ' + x.n + ' ' + tr(x.n === 1 ? 'expense' : 'expenses') + ' ' + tr('paid from the cash drawer during this shift. Change it if more was paid out.');
  var f = po.closest('.field'); if(f && f.parentNode) f.parentNode.insertBefore(d, f.nextSibling); po.dispatchEvent(new Event('input', { bubbles:true }));
}
/* cash taken from the drawer beyond the expenses already recorded as paid from it */
function tillPayoutExtra(session, payout){ var x = 0; try{ x = lkTillDrawerExpenses(session).total || 0; }catch(e){} return Math.max(0, mRound2((Number(payout) || 0) - x)); }

/* ---- what leaves a sale before it is paid ---- */
var _cw = { items:{}, gone:[] }, _cwBoot = false;
function cwKey(){ return 'pesa_cart_watch_' + WS.id; }
function cwText(list){
  var m = {}, amt = 0; list.forEach(function(x){ var k = x.name; m[k] = (m[k] || 0) + x.qty; amt += mMul(x.price, x.qty); });
  var names = Object.keys(m);
  return { amount:amt / 100, text:names.slice(0, 6).map(function(k){ return mRound2(m[k]) + ' x ' + k; }).join(', ') + (names.length > 6 ? ' and ' + (names.length - 6) + ' more' : '') };
}
function cwLog(kind, list, who){
  if(!list.length) return;
  var t = cwText(list), me = State.session ? State.session.name : '';
  logAudit('other', 'cart', null, (kind === 'cancel' ? 'Sale cancelled before payment: ' : kind === 'left' ? 'Sale left unpaid when RoyalStay was closed' + (who && who !== me ? ' (' + who + ')' : '') + ': ' : 'Items taken off a sale before payment: ') + t.text + ', ' + fmtMoney(t.amount), null, { cartKind:kind, cartAmount:t.amount, cartBy:who || me });
}
function cwCart(){
  var o = {}; (State.cart || []).forEach(function(i){ if(i.discount || i.promo || i.bookingId || i.tabId || i.activityId || i.apptId || i.channelLogId || isMockId(i.productId) || !(Number(i.qty) > 0)) return; o[i.productId] = { name:String(i.name || ''), qty:Number(i.qty), price:Number(i.unitPrice) || 0 }; });
  return o;
}
function cwKeep(){
  try{
    if(Object.keys(_cw.items).length) localStorage.setItem(cwKey(), JSON.stringify({ who:State.session ? State.session.name : '', items:_cw.items }));
    else localStorage.removeItem(cwKey());
  }catch(e){}
}
/* a stay, a bar tab, an activity or an appointment is not lost when it leaves the cart: it stays open on its own page */
/* called every time the cart is drawn, so every way of taking something off is seen, also by voice or by Blaze */
function cartWatch(){
  try{
    if(!State.session) return;
    if(!_cwBoot) cartWatchBoot();
    var now = cwCart(), was = _cw.items, off = [];
    Object.keys(was).forEach(function(k){ var d = mRound2(was[k].qty - (now[k] ? now[k].qty : 0)); if(d > 0) off.push({ name:was[k].name, qty:d, price:was[k].price }); });
    _cw.gone = _cw.gone.concat(off); _cw.items = now;
    if(!Object.keys(now).length && _cw.gone.length){ cwLog('cancel', _cw.gone); _cw.gone = []; }
    cwKeep();
  }catch(e){}
}
/* the sale is paid (or became a lay by): only what was taken off on the way is written */
function cartWatchPaid(){ try{ cwLog('off', _cw.gone); _cw = { items:{}, gone:[] }; cwKeep(); }catch(e){} }
function cartWatchBoot(){
  if(!State.session || _cwBoot) return; _cwBoot = true;
  try{
    var raw = localStorage.getItem(cwKey()); if(!raw) return; localStorage.removeItem(cwKey());
    if(sessionStorage.getItem('pesa_cart_keep')) return;   // RoyalStay updated itself and puts the sale back
    var o = JSON.parse(raw), has = cwCart(), l = Object.keys(o.items || {}).filter(function(k){ return !has[k]; }).map(function(k){ return o.items[k]; });
    cwLog('left', l, o.who);
  }catch(e){}
}
setInterval(function(){ if(!_cwBoot && State.session && State.ready && State.ready.products) cartWatchBoot(); }, 4000);

/* ---- signs per person ---- */
function tillPeople(days){
  var since = Date.now() - days * 86400000, P = {}, owners = {};
  (State.users || []).forEach(function(u){ if(u.role === 'owner') owners[u.name] = 1; });
  function p(n){ n = n || 'Unknown'; return P[n] || (P[n] = { ref:0, refT:0, disc:0, discT:0, can:0, canT:0, out:0, outT:0, re:0 }); }
  function inR(d){ return new Date(d).getTime() >= since; }
  (State.sales || []).forEach(function(s){
    if(!inR(s.createdAt)) return; var x = p(s.cashierName);
    if(s.refundOf){ x.ref++; x.refT += Math.abs(Number(s.total) || 0); }
    else if(s.discount && s.discount.amount > 0){ x.disc++; x.discT += Number(s.discount.amount) || 0; }
  });
  (State.auditLog || []).forEach(function(a){ if((a.cartKind === 'cancel' || a.cartKind === 'left') && inR(a.createdAt)){ var x = p(a.cartBy || a.userName); x.can++; x.canT += Number(a.cartAmount) || 0; } });
  (State.tillSessions || []).forEach(function(t){
    if(t.status !== 'closed' || !inR(t.closedAt || t.openedAt)) return; var x = p(t.cashierName);
    if(t.payoutExtra > 0){ x.out++; x.outT += Number(t.payoutExtra) || 0; }
    var c = t.counts || []; if(c.length > 1 && Math.abs((Number(c[0].variance) || 0) - (Number(t.variance) || 0)) >= 0.01) x.re++;
  });
  Object.keys(owners).forEach(function(n){ delete P[n]; });
  return P;
}
function tillPeopleFlags(days){
  var week = days <= 7, lim = week ? { ref:4, disc:8, can:6, out:3, re:2 } : { ref:8, disc:20, can:15, out:6, re:3 }, P = tillPeople(days), out = [], span = week ? ' this week' : ' in ' + days + ' days';
  function add(n, k, count, title, body){ if(count >= lim[k]) out.push({ key:'ts' + k + '|' + n + '|' + Math.floor(count / lim[k]), level:count >= 2 * lim[k] ? 'high' : 'med', title:n + ': ' + title + span, body:body }); }
  Object.keys(P).forEach(function(n){
    var x = P[n];
    add(n, 'ref', x.ref, x.ref + ' refunds or voids', 'Worth ' + fmtMoney(x.refT) + '. Compare them with the receipts and the reasons under Sales and refunds.');
    add(n, 'disc', x.disc, x.disc + ' discounts', 'Worth ' + fmtMoney(x.discT) + '. Check who approved them.');
    add(n, 'can', x.can, x.can + ' sales cancelled before payment', 'Worth ' + fmtMoney(x.canT) + '. The Activity log shows the items and the times.');
    add(n, 'out', x.out, 'cash paid out at ' + x.out + ' cash ups', 'Worth ' + fmtMoney(x.outT) + ' with no recorded expense. Ask for the slips.');
    add(n, 're', x.re, 'count changed after seeing the difference ' + x.re + ' times', 'Every count is kept in the till session. Open it to compare them.');
  });
  return out;
}

/* ============================== THE LODGE: bookings, rates, deposits, front desk, housekeeping and lodge reports ==============================
 * Money: a payment for a stay goes on the guest's own account (customers and their ledger) and into the till on the day it is received. At check out
 * the bill is a normal sale for the full amount, and what was paid earlier settles part of it (the credit part of the sale). So sales, VAT, the till
 * and the books agree. booking.payments keeps the list, booking.deposit the total, booking.depositUsed what a sale has already used.
 * Room prices are worked out night by night and saved on the booking (booking.nightly), so a later change of rates never changes an old booking.
 * Wording avoids dashes on purpose. The levy figure is an estimate, to be confirmed with the Namibia Tourism Board. */
var LG_PAY = [['cash', 'Cash'], ['card', 'Card'], ['bank', 'Bank transfer (EFT)'], ['wallet', 'Mobile wallet']];
var LG_MEALS = [['', 'Room only'], ['bb', 'Bed and breakfast'], ['dbb', 'Dinner, bed and breakfast'], ['fb', 'All meals']];
var LG_CANCEL = ['Guest changed plans', 'Did not pay in time', 'Flight or travel problem', 'Illness', 'Booked by mistake', 'Lodge could not host', 'Other'];
/* sizes only, no colours: room under every page for the round assistant button, and a wide board on a computer */
(function(){ var c = document.createElement('style'); c.textContent = '.stats + .rowlist{margin-top:12px;}@media (max-width:700px){.overlay:not(.center) > .sheet{padding-bottom:calc(88px + env(safe-area-inset-bottom,0px));}}@media (min-width:1000px){.sheet:has(.lg-board){max-width:min(1180px,92vw);}}'; document.head.appendChild(c); })();
function lgCfg(){ return Object.assign({ seasons:[], plans:[], childPct:50, singlePct:0, levyPct:2, acts:[], bank:'', terms:'', inTime:'14:00', outTime:'10:00' }, (State.settings || {}).lodge || {}); }
function lgSet(patch){ btSave({ lodge:Object.assign({}, (State.settings || {}).lodge || {}, patch) }); }
function lgNum(v){ var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function lgBk(id){ return vList('hosBookings').find(function(x){ return x.id === id; }); }
/* a spa appointment can hold a deposit exactly as a stay does: both keep their payments in pm_ fields, on the guest's own account */
function lgSpa(a){ return Object.assign({}, a, { guestName:a.clientName, phone:a.clientPhone, spa:true }); }
function lgHo(id){ var b = lgBk(id); if(b) return b; var a = vList('appointments').find(function(x){ return x.id === id; }); return a ? lgSpa(a) : null; }
function lgHoPatch(b, doc){ vPatch(b.spa ? 'appointments' : 'hosBookings', b.id, doc); }
function lgHolders(){ return vList('hosBookings').concat(vList('appointments').filter(function(a){ return a.payV; }).map(lgSpa)); }
function lgPayName(m){ return m === 'moved' ? 'Moved from another booking' : (LG_PAY.find(function(x){ return x[0] === m; }) || ['', ''])[1]; }
/* money held on one booking is carried to another (spa to room, or a new date). The till is not touched: the money came in once */
function lgMoveHeld(from, to){
  lgSettleOld(from); from = lgHo(from.id); to = lgHo(to.id); var n = lgHeld(from); if(!(n > 0)) return 0; lgSettleOld(to); to = lgHo(to.id);
  if(lgCust(from).id !== lgCust(to).id){ lgAccount(from, -n, { method:'', kind:'payout', note:'Moved to ' + (to.spa ? 'another appointment' : 'stay ' + lgRef(to)) }); lgAccount(to, n, { method:'', note:'Moved from the appointment of ' + from.guestName }); }
  [[from, -n], [to, n]].forEach(function(x){ var one = { payV:1 }; one['pm_' + uid('p')] = { at:new Date().toISOString(), amount:x[1], method:'moved', ref:'', by:State.session ? State.session.name : '', tillId:'' }; one.deposit = mRound2(lgPaid(Object.assign({}, x[0], one))); lgHoPatch(x[0], one); });
  logAudit('other', from.spa ? 'appointment' : 'booking', from.id, 'Moved ' + fmtMoney(n) + ' paid by ' + from.guestName + ' to ' + (to.spa ? 'another appointment' : to.roomName)); return n;
}
function lgRef(b){ return b.ref || String(b.id || '').replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase(); }
function lgLive(b){ return b.status === 'reserved' || b.status === 'in'; }
function lgIsHold(b){ return b.status === 'reserved' && !!b.hold; }
function lgReady(r){ return (r.status || 'clean') === 'clean' || r.status === 'inspected'; }
function lgPax(b){ return (Number(b.adults) || 1) + (Number(b.children) || 0); }
function lgPaxText(b){ var a = Number(b.adults) || 1, c = Number(b.children) || 0; return a + ' ' + tr(a === 1 ? 'adult' : 'adults') + (c ? ', ' + c + ' ' + tr(c === 1 ? 'child' : 'children') : ''); }
function lgMealName(k){ var m = LG_MEALS.find(function(x){ return x[0] === (k || ''); }); return tr(m ? m[1] : 'Room only'); }
function lgPlan(id){ return lgCfg().plans.find(function(p){ return p.id === id; }) || null; }
function lgStatusName(b){ return tr(b.status === 'in' ? 'In house' : b.status === 'out' ? 'Checked out' : b.status === 'cancelled' ? (b.noShow ? 'Did not arrive' : 'Cancelled') : b.hold ? 'On hold' : 'Reserved'); }
function lgWarn(m){ return '<div class="banner" style="display:block;border-color:#F2C25A;">' + m + '</div>'; }

/* ---- prices, night by night ---- */
function lgSeason(d){ return lgCfg().seasons.find(function(s){ return s.from && s.to && s.from <= d && s.to >= d; }) || null; }
function lgNight(room, d, planId, ad, ch){
  var c = lgCfg(), p = lgPlan(planId), s = lgSeason(d), kid = Math.max(0, lgNum(c.childPct)) / 100, amt = Number(room.rate) || 0; ad = Math.max(0, Number(ad) || 0); ch = Math.max(0, Number(ch) || 0);
  if(room.rateBasis === 'person'){ amt = amt * (ad + ch * kid); if(ad === 1 && !ch) amt = amt * (1 + Math.max(0, lgNum(c.singlePct)) / 100); }
  if(s) amt = amt * (1 + lgNum(s.pct) / 100);
  if(p) amt = amt * (p.pct == null || p.pct === '' ? 100 : lgNum(p.pct)) / 100 + lgNum(p.add) * (ad + ch * kid);
  return Math.max(0, mRound2(amt));
}
function lgQuote(room, a, c, planId, ad, ch){
  var out = []; for(var d = a, i = 0; d < c && i < 370; d = vAddDays(d, 1), i++) out.push(lgNight(room, d, planId, ad, ch));
  return { nightly:out, total:mRound2(vSum(out, function(x){ return x; })) };
}
function lgNightly(b){
  var n = vNights(b.checkIn, b.checkOut); if(Array.isArray(b.nightly) && b.nightly.length === n) return b.nightly.map(function(x){ return Number(x) || 0; });
  var a = []; for(var i = 0; i < n; i++) a.push(Number(b.rate) || 0); return a;
}
/* the nights as bill lines: nights of the same price are one line */
function lgRoomLines(b){
  var by = [], m = {}; lgNightly(b).forEach(function(x){ if(!m[x]){ m[x] = { amt:x, n:0 }; by.push(m[x]); } m[x].n++; }); return by;
}
/* ---- money received for a stay ---- */
/* each payment is its own field on the booking (pm_...), so payments taken on two devices at once both survive a sync */
function lgPays(b){ return Object.keys(b).filter(function(k){ return k.indexOf('pm_') === 0 && b[k] && b[k].amount; }).map(function(k){ return b[k]; }).sort(function(a, c){ return String(a.at).localeCompare(String(c.at)); }); }
function lgPaid(b){ return b.payV ? mRound2(vSum(lgPays(b), function(p){ return p.amount; })) : (Number(b.deposit) || 0); }
function lgHeld(b){ if(!b.payV && !lgLive(b)) return 0; return Math.max(0, mRound2(lgPaid(b) - (Number(b.depositUsed) || 0))); }
function lgCust(b){
  var c = vClientsList().find(function(x){ return x.id === b.customerId; }) || vClientsList().find(function(x){ return String(x.name).toLowerCase() === String(b.guestName).toLowerCase(); }); if(c) return c;
  var id = b.customerId || uid('c'), doc = { name:b.guestName, phone:b.phone || '', balance:0, createdAt:new Date().toISOString() }; refs.customers.doc(id).set(doc);
  c = Object.assign({ id:id }, doc); if(!vClientsList().some(function(x){ return x.id === id; })) State.customers = vClientsList().concat([c]); return vClientsList().find(function(x){ return x.id === id; });
}
/* one movement on the guest's account: plus is money received, minus is money given back */
function lgAccount(b, amount, entry){
  var c = lgCust(b), nb = mRound2((Number(c.balance) || 0) - amount);
  refs.customers.doc(c.id).update({ balance:nb }); c.balance = nb;
  refs.customers.doc(c.id).collection('ledger').add(Object.assign({ type:amount >= 0 ? 'payment' : 'charge', amount:mRound2(Math.abs(amount)), createdAt:new Date().toISOString(), balanceAfter:nb, bookingId:b.id }, entry)); return c;
}
function lgAddPayment(b, amount, method, ref, by){
  amount = mRound2(amount); if(!amount) return b; lgSettleOld(b);
  var till = State.till && State.till.current, at = new Date().toISOString(), name = (LG_PAY.find(function(x){ return x[0] === method; }) || ['', 'Other'])[1];
  lgAccount(b, amount, amount > 0 ? { method:method, note:(b.spa ? 'Paid for the spa' : 'Paid for stay ' + lgRef(b)) + ', ' + name + (ref ? ', ' + ref : '') } : { method:method, kind:'payout', note:(b.spa ? 'Money given back for the spa' : 'Money given back for stay ' + lgRef(b)) + ', ' + name });
  var one = { payV:1 }; one['pm_' + uid('p')] = { at:at, amount:amount, method:method, ref:ref || '', by:State.session ? State.session.name : '', approvedBy:by || '', tillId:till ? till.id : '' };
  one.deposit = mRound2(lgPaid(Object.assign({}, lgHo(b.id) || b, one))); lgHoPatch(b, one);
  logAudit(amount > 0 ? 'create' : 'other', b.spa ? 'appointment' : 'booking', b.id, (amount > 0 ? 'Received ' : 'Gave back ') + fmtMoney(Math.abs(amount)) + ' (' + name + ') for ' + b.guestName + (by ? '. Approved by ' + by : '')); syncNowSafe();
  return lgHo(b.id) || b;
}
/* a deposit typed on a booking before this version was never put on the guest's account: do it once, on the day it is needed */
function lgSettleOld(b){
  var f = lgHo(b.id) || b; if(f.payV) return; if(!(Number(f.deposit) > 0)){ lgHoPatch(f, { payV:1 }); return; }
  var at = f.createdAt || new Date().toISOString(), amt = mRound2(f.deposit);
  lgAccount(f, amt, { note:(f.spa ? 'Deposit for the spa' : 'Deposit for stay ' + lgRef(f)) + ', recorded earlier' }); lgHoPatch(f, { payV:1, pm_old:{ at:at, amount:amt, method:'', ref:'', by:'', tillId:'' } });
}
/* the till: money for stays received at this till counts with its own takings */
(function(){ var base = tillTotals; tillTotals = function(tillId){
  var t = base(tillId), add = 0; if(!tillId) return t;
  lgHolders().forEach(function(b){ lgPays(b).forEach(function(p){ if(p.tillId === tillId && t.totals[p.method] != null){ t.totals[p.method] = mRound2(t.totals[p.method] + p.amount); add = mRound2(add + p.amount); } }); });
  t.stays = add; t.early = mRound2(vSum((State.sales || []).filter(function(s){ return s.tillId === tillId; }), function(s){ return s.depositUsed; }));
  t.totals.credit = mRound2((t.totals.credit || 0) - t.early); return t;
}; var card = tillSummaryCardHtml; tillSummaryCardHtml = function(s, t){
  return card(s, t) + (t.early ? '<div class="banner" style="display:block;margin-top:8px;">' + tr('Settled with money guests paid earlier') + ': <b>' + fmtMoney(t.early) + '</b></div>' : '') + (t.stays ? '<div class="banner" style="display:block;margin-top:8px;">' + tr('Payments for stays and the spa, included in the amounts above') + ': <b>' + fmtMoney(t.stays) + '</b></div>' : '');
}; })();
function lgPaymentsOn(day){ var o = { total:0 }; lgHolders().forEach(function(b){ lgPays(b).forEach(function(p){ if(p.method !== 'moved' && todayKey(new Date(p.at)) === day){ o[p.method || 'other'] = mRound2((o[p.method || 'other'] || 0) + p.amount); o.total = mRound2(o.total + p.amount); } }); }); return o; }

/* what the charge screen takes off because it was paid before */
function lgAdvance(total){
  var seen = {}, parts = [], left = total;
  (State.cart || []).forEach(function(i){ var id = i.bookingId || i.apptId; if(!id || seen[id]) return; seen[id] = 1; var b = lgHo(id); if(!b) return; lgSettleOld(b); b = lgHo(id); var a = Math.min(left, lgHeld(b)); if(a > 0.004){ a = mRound2(a); parts.push({ id:b.id, amount:a }); left = mRound2(left - a); } });
  if(!parts.length) return null; return { amount:mRound2(vSum(parts, function(p){ return p.amount; })), parts:parts, cust:lgCust(lgHo(parts[0].id)) };
}
function lgAdvanceUsed(sale){
  (sale.depositParts || []).forEach(function(p){ var b = lgHo(p.id); if(b) lgHoPatch(b, { depositUsed:mRound2((Number(b.depositUsed) || 0) + p.amount) }); });
  // a sale that is wholly on credit already goes on the account by itself; in a split sale only the part paid earlier must be taken off it
  if(sale.depositUsed > 0 && sale.paymentMethod !== 'credit' && sale.depositParts && sale.depositParts.length){
    var b0 = lgHo(sale.depositParts[0].id), c = lgCust(b0), nb = mRound2((Number(c.balance) || 0) + sale.depositUsed);
    refs.customers.doc(c.id).update({ balance:nb }); c.balance = nb;
    refs.customers.doc(c.id).collection('ledger').add({ type:'charge', amount:sale.depositUsed, note:'Sale on credit', createdAt:new Date().toISOString(), balanceAfter:nb, bookingId:b0.id });
  }
}

/* a refund of a bill that was partly settled with earlier payments: that part is owed to the guest again, and can be given back from the booking */
function lgRefunded(sale, rec){
  var used = Number(sale.depositUsed) || 0; if(!(used > 0) || !(Number(sale.total) > 0)) return;
  var back = 0; if(saleIsSplit(rec)) salePayParts(rec).forEach(function(q){ if(q.method === 'credit') back = mRound2(back + Math.abs(q.amount)); }); else back = mRound2(used * Math.min(1, Math.abs(rec.total) / sale.total));
  rec.depositUsed = -Math.min(back, used); var left = Math.min(back, used);
  (sale.depositParts || []).forEach(function(p){ var b = lgHo(p.id); if(!b || left < 0.005) return; var x = mRound2(Math.min(left, p.amount, Number(b.depositUsed) || 0)); left = mRound2(left - x); lgHoPatch(b, { depositUsed:mRound2((Number(b.depositUsed) || 0) - x) }); });
  if(sale.paymentMethod !== 'credit' && sale.customerId && back > 0){
    var c = vClientsList().find(function(x){ return x.id === sale.customerId; }); if(!c) return; var nb = mRound2((Number(c.balance) || 0) - back);
    refs.customers.doc(c.id).update({ balance:nb }); c.balance = nb;
    refs.customers.doc(c.id).collection('ledger').add({ type:'refund', amount:back, note:'Refund of ' + (sale.receiptNo || 'sale'), createdAt:new Date().toISOString(), balanceAfter:nb });
  }
}
/* end of day: sales by way of payment, what guests paid earlier, and what was received for stays today */
(function(){ var fig = btEodFigures, txt = btEodText;
  btEodFigures = function(day){ var f = fig(day); f.early = mRound2(vSum(btSalesBetween(day, day), function(s){ return s.depositUsed; })); f.by.credit = mRound2(f.by.credit - f.early); f.stays = lgPaymentsOn(day); return f; };
  btEodText = function(f){ return txt(f) + (f.early ? '\nSettled with money guests paid earlier: ' + fmtMoney(f.early) : '') + (f.stays && f.stays.total ? '\nReceived for stays and the spa today: ' + fmtMoney(f.stays.total) : ''); };
})();

/* ---- the booking board ---- */
var _lgFrom = '', _lgTab = 'now', _lgFind = '';
function lgBoard(from, days){
  var rooms = vRooms(), t = todayKey(), keys = []; for(var i = 0; i < days; i++) keys.push(vAddDays(from, i));
  if(!rooms.length) return '';
  var live = vList('hosBookings').filter(function(b){ return b.status !== 'cancelled' && b.checkIn < vAddDays(from, days) && b.checkOut > from; }).concat(calRows().filter(function(b){ return b.checkIn < vAddDays(from, days) && b.checkOut > from; })), clash = 0;
  var cell = 'border:1px solid rgba(255,255,255,.10);height:34px;padding:1px;', col = function(b){ return b.status === 'site' ? ['#8E5BD0', '#fff'] : b.status === 'in' ? ['#2B57D4', '#fff'] : b.status === 'out' ? ['#4B5675', '#fff'] : b.hold ? ['repeating-linear-gradient(45deg,#F2C25A,#F2C25A 6px,#D9A53C 6px,#D9A53C 12px)', '#1b1300'] : ['#F2C25A', '#1b1300']; };
  var rows = rooms.map(function(r){
    var out = '', mine = live.filter(function(b){ return b.roomId === r.id; }).sort(function(a, b){ return String(a.checkIn).localeCompare(String(b.checkIn)); });
    for(var i = 0; i < days;){
      var d = keys[i], here = mine.filter(function(b){ return b.checkIn <= d && b.checkOut > d; }), b = here.find(function(x){ return x.status !== 'out'; }) || here[0];
      if(here.filter(function(x){ return x.status !== 'out'; }).length > 1) clash++;
      if(!b){ var we = [0, 6].indexOf(new Date(d + 'T12:00:00').getDay()) >= 0; out += '<td style="' + cell + 'background:' + (r.status === 'maintenance' && d === t ? 'rgba(220,70,70,.45)' : we ? 'rgba(255,255,255,.07)' : 'transparent') + ';">' + (d >= t ? '<button type="button" data-free="' + r.id + '|' + d + '" aria-label="' + esc(tr('Book') + ' ' + r.name + ' ' + vDayLabel(d)) + '" style="width:100%;height:30px;min-height:0;background:none;border:0;padding:0;cursor:pointer;"></button>' : '') + '</td>'; i++; continue; }
      var n = 1; while(i + n < days && keys[i + n] < b.checkOut && !mine.some(function(x){ return x !== b && x.status !== 'out' && b.status === 'out' && x.checkIn <= keys[i + n] && x.checkOut > keys[i + n]; })) n++;
      var c = col(b); out += '<td colspan="' + n + '" style="' + cell + '"><button type="button" ' + (b.status === 'site' ? 'data-calgo' : 'data-st') + '="' + esc(b.id) + '" title="' + esc(b.guestName) + '" style="display:block;width:100%;max-width:' + (n * 44) + 'px;height:30px;min-height:0;border:0;border-radius:7px;padding:0 6px;background:' + c[0] + ';color:' + c[1] + ';font-size:11.5px;font-weight:700;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;">' + esc(b.guestName) + '</button></td>'; i += n;
    }
    return '<tr><th scope="row" style="' + cell + 'position:sticky;left:0;z-index:1;background:#0d1638;color:#EAEFFB;text-align:left;padding:2px 8px;white-space:nowrap;font-size:12px;max-width:120px;overflow:hidden;text-overflow:ellipsis;">' + esc(r.name) + '</th>' + out + '</tr>';
  }).join('');
  var free = keys.map(function(d){ return rooms.filter(function(r){ return !(r.status === 'maintenance' && d === t) && !live.some(function(b){ return b.roomId === r.id && b.status !== 'out' && b.checkIn <= d && b.checkOut > d; }); }).length; });   // an out of order room is not free today
  return (clash ? lgWarn('<b>' + tr('Two bookings are on the same room on the same night.') + '</b> ' + tr('Open them and move one to another room.')) : '') +
    '<div style="display:flex;gap:6px;align-items:center;margin:6px 0;"><button class="btn btn-ghost" type="button" data-mv="-7" aria-label="' + esc(tr('One week back')) + '" style="padding:6px 12px;">&lsaquo;</button><input id="lbFrom" type="date" value="' + from + '" aria-label="' + esc(tr('First day')) + '" style="flex:1;min-width:0;padding:8px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#F6F9FF;font-size:14px;"><button class="btn btn-ghost" type="button" data-mv="0" style="padding:6px 12px;">' + tr('Today') + '</button><button class="btn btn-ghost" type="button" data-mv="7" aria-label="' + esc(tr('One week on')) + '" style="padding:6px 12px;">&rsaquo;</button></div>' +
    '<div class="lg-board" style="overflow-x:auto;border-radius:12px;"><table style="border-collapse:collapse;font-size:11px;color:#EAEFFB;table-layout:fixed;width:' + (120 + days * 44) + 'px;"><colgroup><col style="width:120px;">' + keys.map(function(){ return '<col style="width:44px;">'; }).join('') + '</colgroup><tr><th style="' + cell + 'position:sticky;left:0;z-index:1;background:#0d1638;color:#EAEFFB;">' + tr('Room') + '</th>' + keys.map(function(d){ var x = new Date(d + 'T12:00:00'); return '<th style="' + cell + (d === t ? 'background:#1f6bff;color:#fff;' : '') + '">' + x.toLocaleDateString(uiLocale(), { weekday:'short' }).slice(0, 2) + '<br><b>' + x.getDate() + '</b></th>'; }).join('') + '</tr>' + rows +
    '<tr><th style="' + cell + 'position:sticky;left:0;z-index:1;background:#0d1638;color:#EAEFFB;">' + tr('Free rooms') + '</th>' + free.map(function(n){ return '<td style="' + cell + 'text-align:center;font-weight:700;">' + Math.max(0, n) + '</td>'; }).join('') + '</tr></table></div>' +
    '<div class="sub" style="margin:6px 0 10px;font-size:12.5px;line-height:1.5;"><span style="color:#5b84ff;">&#9632;</span> ' + tr('In house') + ' &nbsp;<span style="color:#F2C25A;">&#9632;</span> ' + tr('Reserved') + ' (' + tr('striped is on hold') + ') &nbsp;<span style="color:#7e8bb3;">&#9632;</span> ' + tr('Checked out') + (live.some(function(b){ return b.status === 'site'; }) ? ' &nbsp;<span style="color:#a97be6;">&#9632;</span> ' + tr('Taken on a booking site') : '') + '<br>' + tr('Tap an open day to book it, or a name to open the booking.') + '</div>';
}
function lgBkRow(b){
  var f = stayFolio(b), late = lgIsHold(b) && b.holdUntil && b.holdUntil < todayKey();
  return '<button class="row" type="button" data-st="' + b.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(b.guestName) + (b.groupId ? ' · ' + tr('group') : '') + '</div><div class="sub">' + esc(b.roomName ? b.roomName + ' · ' : '') + esc(vDayLabel(b.checkIn)) + ' ' + tr('to') + ' ' + esc(vDayLabel(b.checkOut)) + ' · ' + nightsTxt(f.nights) + ' · ' + lgPaxText(b) + '</div>' + (lgIsHold(b) && b.holdUntil ? '<div class="sub"' + (late ? ' style="color:#ff9d8a;"' : '') + '>' + tr(late ? 'The hold ended on' : 'Held until') + ' ' + esc(vDayLabel(b.holdUntil)) + '</div>' : '') + '</div><div class="trail"><span class="rolebadge">' + lgStatusName(b) + '</span>' + (lgLive(b) ? '<div class="sub num">' + (f.due > 0.004 ? tr('To pay') + ' ' + fmtMoney(f.due) : tr('Paid')) + '</div>' : '') + '</div></button>';
}
function openBookingsSheet(from){
  var t = todayKey(); if(typeof from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(from)) _lgFrom = from; if(!_lgFrom) _lgFrom = t;
  var days = window.innerWidth > 900 ? 28 : 14, all = vList('hosBookings'), q = _lgFind.toLowerCase();
  var tabs = [['now', 'Current'], ['arr', 'Arriving'], ['in', 'In house'], ['hold', 'On hold'], ['old', 'Past']];
  var list = all.filter(function(b){
    if(q) return (b.guestName + ' ' + lgRef(b) + ' ' + (b.phone || '') + ' ' + (b.groupName || '') + ' ' + (b.agentRef || '')).toLowerCase().indexOf(q) >= 0;
    return _lgTab === 'now' ? lgLive(b) : _lgTab === 'arr' ? b.status === 'reserved' && b.checkIn <= vAddDays(t, 7) : _lgTab === 'in' ? b.status === 'in' : _lgTab === 'hold' ? lgIsHold(b) : !lgLive(b);
  }).sort(function(a, b){ return _lgTab === 'old' && !q ? String(b.checkIn).localeCompare(String(a.checkIn)) : String(a.checkIn).localeCompare(String(b.checkIn)); });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Room bookings') + '</h2></div><div class="actions" style="margin:0 0 6px;"><button class="btn btn-primary" id="bkNew" type="button">' + tr('New booking') + '</button><button class="btn btn-ghost" id="bkFree" type="button">' + tr('Find a free room') + '</button></div>' + lgBoard(_lgFrom, days) +
    '<div class="field"><input id="bkFind" type="search" value="' + esc(_lgFind) + '" placeholder="' + esc(tr('Search name, phone or booking number')) + '" aria-label="' + esc(tr('Search bookings')) + '"></div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px;">' + tabs.map(function(x){ return '<button type="button" class="btn ' + (_lgTab === x[0] && !q ? 'btn-primary' : 'btn-ghost') + '" data-bt="' + x[0] + '" style="padding:7px 12px;flex:0 0 auto;">' + tr(x[1]) + '</button>'; }).join('') + '</div>' +
    (list.length ? '<div class="rowlist">' + list.slice(0, 80).map(lgBkRow).join('') + '</div>' : '<div class="empty"><div class="t">' + tr(q ? 'No booking matches that' : 'No bookings here') + '</div></div>') +
    (isManagerOrOwner() ? rsBar(rsBtn('bkCal', 'Booking site calendars')) : '') + '<div class="actions"><button class="btn btn-ghost btn-block" id="bkClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#bkClose').addEventListener('click', closeModal); rsOn(ov, 'bkCal', rsGo(openCalSync));
  ov.querySelector('#bkNew').addEventListener('click', function(){ closeModal(); openStayForm(null); });
  ov.querySelector('#bkFree').addEventListener('click', function(){ closeModal(); openFindRoom(); });
  var fd = ov.querySelector('#lbFrom'); if(fd) fd.addEventListener('change', function(){ if(fd.value) openBookingsSheet(fd.value); });
  ov.querySelectorAll('[data-mv]').forEach(function(x){ x.addEventListener('click', function(){ var n = Number(x.getAttribute('data-mv')); openBookingsSheet(n ? vAddDays(_lgFrom, n) : todayKey()); }); });
  ov.querySelector('#bkFind').addEventListener('change', function(){ _lgFind = this.value.trim(); openBookingsSheet(); });
  ov.querySelectorAll('[data-bt]').forEach(function(x){ x.addEventListener('click', function(){ _lgTab = x.getAttribute('data-bt'); _lgFind = ''; openBookingsSheet(); }); });
  ov.querySelectorAll('[data-free]').forEach(function(x){ x.addEventListener('click', function(){ var p = x.getAttribute('data-free').split('|'); closeModal(); openStayForm(null, { roomId:p[0], checkIn:p[1], checkOut:vAddDays(p[1], 1) }); }); });
  ov.querySelectorAll('[data-st]').forEach(function(x){ x.addEventListener('click', function(){ var b = lgBk(x.getAttribute('data-st')); closeModal(); if(b) openStayView(b); }); });
}

/* ---- find a free room, with the price for the whole stay ---- */
function openFindRoom(p){
  var t = todayKey(); p = Object.assign({ a:t, c:vAddDays(t, 1), ad:2, ch:0, plan:'' }, p || {}); var plans = lgCfg().plans, ok = p.c > p.a;
  var free = ok ? vRooms().filter(function(r){ return vRoomFree(r.id, p.a, p.c) && !(r.status === 'maintenance' && p.a <= t); }).map(function(r){ return { r:r, q:lgQuote(r, p.a, p.c, p.plan, p.ad, p.ch), fits:(Number(r.capacity) || 2) >= p.ad + p.ch }; }).sort(function(x, y){ return (y.fits - x.fits) || x.q.total - y.q.total; }) : [];
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Find a free room') + '</h2></div><div class="field-row">' + vField('Check in', '<input id="frA" type="date" value="' + p.a + '">') + vField('Check out', '<input id="frC" type="date" value="' + p.c + '">') + '</div><div class="field-row">' + vField('Adults', '<input id="frAd" type="number" inputmode="numeric" min="1" value="' + p.ad + '">') + vField('Children', '<input id="frCh" type="number" inputmode="numeric" min="0" value="' + p.ch + '">') + '</div>' +
    (plans.length ? vField('Rate', '<select id="frPl">' + vOpts(plans.map(function(x){ return [x.id, x.name]; }), p.plan, 'Standard rate') + '</select>') : '') +
    (!ok ? lgWarn(tr('Check out must be after check in.')) : free.length ? '<div class="section-title">' + free.length + ' ' + tr(free.length === 1 ? 'room is free' : 'rooms are free') + '</div><div class="rowlist">' + free.map(function(x){ return '<button class="row" type="button" data-fr="' + x.r.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(x.r.name) + '</div><div class="sub">' + esc(tr(x.r.type || '')) + ' · ' + tr('sleeps') + ' ' + (x.r.capacity || 2) + (x.fits ? '' : ' · ' + tr('too small for this group')) + '</div></div><div class="trail num"><b>' + fmtMoney(x.q.total) + '</b><div class="sub">' + nightsTxt(x.q.nightly.length) + '</div></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No room is free for these dates.') + '</div></div>') +
    rsBar(rsBtn('frBack', 'Back')));
  function read(){ var g = function(i){ var e = ov.querySelector(i); return e ? e.value : ''; }; return { a:g('#frA') || t, c:g('#frC') || vAddDays(t, 1), ad:Math.max(1, parseInt(g('#frAd'), 10) || 1), ch:Math.max(0, parseInt(g('#frCh'), 10) || 0), plan:g('#frPl') }; }
  ov.querySelectorAll('input,select').forEach(function(e){ e.addEventListener('change', function(){ var n = read(); if(e.id === 'frA' && n.c <= n.a) n.c = vAddDays(n.a, 1); openFindRoom(n); }); });
  ov.querySelectorAll('[data-fr]').forEach(function(x){ x.addEventListener('click', function(){ closeModal(); openStayForm(null, { roomId:x.getAttribute('data-fr'), checkIn:p.a, checkOut:p.c, adults:p.ad, children:p.ch, planId:p.plan }); }); });
  rsOn(ov, 'frBack', rsGo(openBookingsSheet));
}

/* ---- make or change a booking ---- */
function openStayForm(b, pre){
  var rooms = vRooms(), t = todayKey(), cfg = lgCfg(), v = Object.assign({ checkIn:t, checkOut:vAddDays(t, 1), adults:2, children:0, planId:'', source:'Walk in' }, pre || {}, b || {});
  if(!rooms.length){ toast(tr('Add your rooms first.')); openRoomsSheet(); return; }
  if(!b && !v.roomId){ var open1 = rooms.find(function(r){ return r.status !== 'maintenance' && vRoomFree(r.id, v.checkIn, v.checkOut); }); if(open1) v.roomId = open1.id; }   // start with a room that is free
  if(b && !rooms.some(function(r){ return r.id === b.roomId; })){ var hid = vList('hosRooms').find(function(r){ return r.id === b.roomId; }); if(hid) rooms = rooms.concat([hid]); }
  var unit = function(r){ return r.name + ' (' + fmtMoney(r.rate || 0) + (r.rateBasis === 'person' ? ' ' + tr('per person') : '') + ')'; };
  var ov = openSheet('<div class="sheet-head"><h2>' + tr(b ? 'Edit booking' : 'New room booking') + '</h2></div>' + vField('Guest name', '<input id="sfGuest" list="sfGuests" value="' + esc(v.guestName || '') + '"><datalist id="sfGuests">' + vClientsList().map(function(c){ return '<option value="' + esc(c.name) + '">'; }).join('') + '</datalist>') +
    '<div class="field-row">' + vField('Phone or WhatsApp', '<input id="sfPhone" inputmode="tel" value="' + esc(v.phone || '') + '">') + vField('Email (optional)', '<input id="sfMail" type="email" value="' + esc(v.email || '') + '">') + '</div>' +
    '<div class="field-row">' + vField('Check in', '<input id="sfIn" type="date" value="' + v.checkIn + '">') + vField('Check out', '<input id="sfOut" type="date" value="' + v.checkOut + '">') + '</div>' +
    '<div class="field-row">' + vField('Adults', '<input id="sfAd" type="number" inputmode="numeric" min="1" value="' + (v.adults || 1) + '">') + vField('Children', '<input id="sfCh" type="number" inputmode="numeric" min="0" value="' + (v.children || 0) + '">') + '</div>' +
    vField('Room', '<select id="sfRoom">' + vOpts(rooms.map(function(r){ return [r.id, unit(r)]; }), v.roomId || '') + '</select>') +
    '<div class="field-row">' + (cfg.plans.length ? vField('Rate', '<select id="sfPlan">' + vOpts(cfg.plans.map(function(x){ return [x.id, x.name]; }), v.planId || '', 'Standard rate') + '</select>') : '') + vField('Meals', '<select id="sfMeal">' + vOpts(LG_MEALS.map(function(x){ return [x[0], tr(x[1])]; }), v.meals || '') + '</select>') + '</div>' +
    vField('Rate per night (N$)', '<input id="sfRate" type="number" inputmode="decimal" step="0.01" value="' + (b ? b.rate : '') + '">') + '<div id="sfQuote" class="banner" style="display:block;"></div>' +
    (b ? '' : '<div class="field-row">' + vField('Payment received now (N$)', '<input id="sfDep" type="number" inputmode="decimal" step="0.01" min="0">') + vField('Paid by', '<select id="sfDepM">' + vOpts(LG_PAY.map(function(x){ return [x[0], tr(x[1])]; }), 'cash') + '</select>') + '</div>') +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="sfHold" type="checkbox"' + (v.hold ? ' checked' : '') + '> ' + tr('Only hold the room, not confirmed yet') + '</label><div id="sfHoldF"' + (v.hold ? '' : ' style="display:none;"') + '>' + vField('Hold until', '<input id="sfHoldD" type="date" value="' + (v.holdUntil || vAddDays(t, 3)) + '">') + '</div>' +
    vField('Where did the booking come from?', '<select id="sfSrc">' + vOpts(VH_SOURCES.concat(VH_SOURCES.indexOf(v.source) < 0 ? [v.source] : []).map(function(x){ return [x, tr(x)]; }), v.source) + '</select>') +
    '<div id="sfAgF"' + (v.source === 'Travel agent' ? '' : ' style="display:none;"') + '><div class="field-row">' + vField('Agent or tour operator', '<input id="sfAgent" maxlength="80" value="' + esc(v.agent || '') + '">') + vField('Their booking number', '<input id="sfAgRef" maxlength="40" value="' + esc(v.agentRef || '') + '">') + '</div></div>' +
    vField('Food needs and allergies', '<input id="sfDiet" maxlength="160" value="' + esc(v.diet || '') + '" placeholder="' + esc(tr('e.g. vegetarian, no nuts')) + '">') + vField('Arrival time (optional)', '<input id="sfEta" type="time" value="' + esc(v.eta || '') + '">') +
    vField('Notes (arrival time, meals, requests)', '<textarea id="sfNotes" rows="2">' + esc(v.notes || '') + '</textarea>') + (b ? '' : '<div id="sfMore"></div>') +
    '<div id="sfErr"></div><div class="actions"><button class="btn btn-primary btn-block" id="sfSave" type="button">' + tr('Save booking') + '</button><button class="btn btn-ghost" id="sfBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  var $ = function(i){ return ov.querySelector('#' + i); }, rateEl = $('sfRate'), manual = !!(b && (b.rateManual || !Array.isArray(b.nightly))), nightly = null, more = {};
  function room(){ return rooms.find(function(x){ return x.id === $('sfRoom').value; }); }
  function pax(){ return { ad:Math.max(1, parseInt($('sfAd').value, 10) || 1), ch:Math.max(0, parseInt($('sfCh').value, 10) || 0) }; }
  function quote(){
    var r = room(), a = $('sfIn').value, c = $('sfOut').value, box = $('sfQuote'), p = pax(); nightly = null; if(!r || !a || !c || c <= a){ box.innerHTML = tr('Check out must be after check in.'); return; }
    var plan = $('sfPlan') ? $('sfPlan').value : '', n = vNights(a, c), total, txt;
    if(manual){ var m = lgNum(rateEl.value); nightly = []; for(var i = 0; i < n; i++) nightly.push(mRound2(m)); total = mRound2(mRound2(m) * n); txt = tr('Your own price'); }
    else { var q = lgQuote(r, a, c, plan, p.ad, p.ch); nightly = q.nightly; total = q.total; rateEl.value = nightly.length ? mRound2(total / nightly.length) : ''; txt = lgRoomLines({ checkIn:a, checkOut:c, nightly:nightly }).map(function(x){ return x.n + ' x ' + fmtMoney(x.amt); }).join(' + '); }
    var free = vRoomFree(r.id, a, c, b ? b.id : v.calId), cap = Number(r.capacity) || 2;
    box.innerHTML = '<b>' + fmtMoney(total) + '</b> ' + tr('for') + ' ' + nightsTxt(n) + ' (' + txt + ')' + (manual ? ' <button type="button" class="btn btn-ghost" id="sfAuto" style="padding:3px 10px;min-height:0;">' + tr('Use the normal price') + '</button>' : '') + (free ? '' : '<br><b style="color:#ff9d8a;">' + tr('That room is already booked for those dates. Choose another room or other dates.') + '</b>') + (p.ad + p.ch > cap ? '<br>' + tr('This room sleeps') + ' ' + cap + '.' : '') + (r.status === 'maintenance' ? '<br>' + tr('This room is out of order now.') : '');
    var au = $('sfAuto'); if(au) au.addEventListener('click', function(){ manual = false; quote(); }); extra(a, c, plan);
  }
  function extra(a, c, plan){   // more rooms for the same party
    var box = $('sfMore'); if(!box) return; var free = rooms.filter(function(r){ return r.id !== $('sfRoom').value && r.status !== 'maintenance' && vRoomFree(r.id, a, c); }); Object.keys(more).forEach(function(k){ if(!free.some(function(r){ return r.id === k; })) delete more[k]; });
    box.innerHTML = free.length ? '<details' + (Object.keys(more).length ? ' open' : '') + '><summary style="cursor:pointer;padding:8px 0;font-weight:700;">' + tr('Book more rooms for this group') + '</summary>' + free.slice(0, 60).map(function(r){ return '<label class="check" style="display:flex;gap:8px;align-items:center;margin:6px 0;"><input type="checkbox" data-mr="' + r.id + '"' + (more[r.id] ? ' checked' : '') + '> ' + esc(unit(r)) + '</label>'; }).join('') + '<div class="sub">' + tr('Each room is its own booking, for the same number of guests. You can change each one, and charge them together.') + '</div></details>' : '';
    box.querySelectorAll('[data-mr]').forEach(function(x){ x.addEventListener('change', function(){ if(x.checked) more[x.getAttribute('data-mr')] = 1; else delete more[x.getAttribute('data-mr')]; }); });
  }
  ['sfIn', 'sfOut', 'sfAd', 'sfCh', 'sfRoom', 'sfPlan'].forEach(function(i){ var e = $(i); if(e) e.addEventListener('change', function(){ if(i === 'sfIn' && $('sfOut').value <= $('sfIn').value) $('sfOut').value = vAddDays($('sfIn').value, 1); if(i === 'sfPlan'){ var p = lgPlan(e.value); if(p && p.meals != null) $('sfMeal').value = p.meals; } quote(); }); });
  rateEl.addEventListener('input', function(){ manual = true; quote(); });
  $('sfHold').addEventListener('change', function(){ $('sfHoldF').style.display = this.checked ? '' : 'none'; }); $('sfSrc').addEventListener('change', function(){ $('sfAgF').style.display = this.value === 'Travel agent' ? '' : 'none'; });
  $('sfGuest').addEventListener('change', function(){ var c = vClientsList().find(function(x){ return String(x.name).toLowerCase() === $('sfGuest').value.trim().toLowerCase(); }); if(!c) return; if(!$('sfPhone').value) $('sfPhone').value = c.phone || ''; if(!$('sfMail').value) $('sfMail').value = c.email || ''; if(!$('sfDiet').value) $('sfDiet').value = c.diet || ''; });
  quote();
  $('sfBack').addEventListener('click', function(){ closeModal(); if(b) openStayView(lgBk(b.id) || b); else openBookingsSheet(); });
  $('sfSave').addEventListener('click', function(){
    function fail(m){ $('sfErr').innerHTML = '<div class="banner">' + esc(tr(m)) + '</div>'; }
    quote(); var g = $('sfGuest').value.trim(), a = $('sfIn').value, c = $('sfOut').value, r = room(), p = pax(), rate = parseFloat(rateEl.value), dep = $('sfDep') ? mRound2(lgNum($('sfDep').value)) : 0, hold = $('sfHold').checked, plan = $('sfPlan') ? $('sfPlan').value : '';
    if(!g) return fail('Enter the guest name.'); if(!a || !c || c <= a) return fail('Check out must be after check in.'); if(!isFinite(rate) || rate < 0) return fail('Enter the rate per night.'); if(dep < 0) return fail('Enter the amount.');
    if(!vRoomFree(r.id, a, c, b ? b.id : v.calId)) return fail('That room is already booked for those dates. Choose another room or other dates.');
    if(hold && !$('sfHoldD').value) return fail('Choose until when to hold the room.');
    if(!uiOnce('staysave', 900)) return;
    var phone = $('sfPhone').value.trim(), mail = $('sfMail').value.trim(), diet = $('sfDiet').value.trim(), cust = b && b.customerId && String(b.guestName).toLowerCase() === g.toLowerCase() ? lgCust(b) : vClientsList().find(function(x){ return String(x.name).toLowerCase() === g.toLowerCase(); });
    // money already received stays with the guest who paid it
    if(b && lgHeld(b) > 0 && (!cust || cust.id !== (b.customerId || lgCust(b).id))) return fail('Money was received under the first name. Give it back first, or keep the name and put the new name in the notes.');
    if(!cust) cust = lgCust({ customerId:uid('c'), guestName:g, phone:phone });
    var cp = {}; if(phone && !cust.phone) cp.phone = phone; if(mail && !cust.email) cp.email = mail; if(diet && diet !== cust.diet) cp.diet = diet; if(Object.keys(cp).length){ refs.customers.doc(cust.id).update(cp); Object.assign(cust, cp); }
    var ids = [r.id].concat(b ? [] : Object.keys(more)), grp = ids.length > 1 ? uid('gr') : (b ? b.groupId || '' : ''), now = new Date().toISOString(), first = null;
    ids.forEach(function(rid, i){
      var rm = rooms.find(function(x){ return x.id === rid; }), q = i ? lgQuote(rm, a, c, plan, p.ad, p.ch) : null, nn = i && !manual ? q.nightly : nightly, avg = nn.length ? mRound2(vSum(nn, function(x){ return x; }) / nn.length) : 0;
      if(i && !vRoomFree(rid, a, c)) return;
      var old = b ? Object.assign({}, lgBk(b.id) || b) : {}, doc = Object.assign({}, old, { guestName:g, customerId:cust.id, phone:phone, email:mail, adults:p.ad, children:p.ch, roomId:rm.id, roomName:rm.name, checkIn:a, checkOut:c, rate:avg, nightly:nn, rateManual:manual, normalTotal:manual ? mRound2(vSum(lgQuote(rm, a, c, plan, p.ad, p.ch).nightly, function(v){ return v; })) : 0, rateBy:!manual ? '' : old.rateManual && JSON.stringify(old.nightly) === JSON.stringify(nn) ? old.rateBy || '' : (State.session ? State.session.name : ''), rateAt:!manual ? '' : old.rateManual && JSON.stringify(old.nightly) === JSON.stringify(nn) ? old.rateAt || '' : now, planId:plan, planName:plan && lgPlan(plan) ? lgPlan(plan).name : '', meals:$('sfMeal').value, source:$('sfSrc').value, agent:$('sfAgent').value.trim(), agentRef:$('sfAgRef').value.trim(), diet:diet, eta:$('sfEta').value, notes:$('sfNotes').value.trim(), hold:hold, holdUntil:hold ? $('sfHoldD').value : '', groupId:grp, groupName:grp ? old.groupName || g : '', status:b ? old.status || b.status : 'reserved', deposit:Number(old.deposit) || 0, createdAt:b ? old.createdAt || b.createdAt : now, takenBy:old.takenBy || (State.session ? State.session.name : '') });
      delete doc.id; var id = b ? b.id : uid('bk'); doc.ref = lgRef({ id:id, ref:old.ref });
      if(b){ var ch = {}; Object.keys(doc).forEach(function(k){ if(JSON.stringify(doc[k]) !== JSON.stringify(old[k])) ch[k] = doc[k]; }); vPatch('hosBookings', id, ch); } else { doc.payV = 1; if(v.ext && !i) doc.ext = v.ext; vSave('hosBookings', id, doc); }
      if(b && old.roomId !== rm.id && old.status === 'in') vPatch('hosRooms', old.roomId, { status:'dirty' });
      if(!first) first = id; logAudit(b ? 'update' : 'create', 'booking', id, (b ? 'Changed the booking of ' : 'Room booking for ') + g + ', ' + rm.name + ', ' + a + ' to ' + c + ', ' + fmtMoney(vSum(nn, function(x){ return x; })) + (manual ? ' (own price)' : ''));
    });
    if(dep > 0) lgAddPayment(lgBk(first), dep, $('sfDepM').value, '');
    syncNowSafe(); closeModal(); if(dep > 0 && $('sfDepM').value === 'cash' && !(State.till && State.till.current)) toast(tr('Saved. No till is open, so this cash is not in a till count.')); else toast(tr('Booking saved')); openStayView(lgBk(first));
  });
}

/* ---- the stay: bill, payments, check in, check out ---- */
function stayFolio(b){
  var lines = lgRoomLines(b), room = mRound2(vSum(lines, function(x){ return x.n * x.amt; })), st = b.status === 'out' ? 'closed' : 'open', tabs = vList('hosTabs').filter(function(x){ return x.bookingId === b.id && x.status === st; }), extras = mRound2(vSum(tabs, function(x){ return vSum(x.items || [], function(i){ return i.qty * i.unitPrice; }); })), paid = lgPaid(b);
  return { nights:vNights(b.checkIn, b.checkOut), lines:lines, room:room, tabs:tabs, extras:extras, total:mRound2(room + extras), paid:paid, due:mRound2(room + extras - paid) };
}
/* what happened to the bill at check out: how much was paid by then, how much went on the guest's account. Null when that sale is not on this device */
function lgSettled(b){
  if(b.status !== 'out') return null;
  var mine = (State.sales || []).filter(function(s){ return s.bookingId === b.id || (s.bookingIds || []).indexOf(b.id) >= 0; }), s = mine.find(function(x){ return Number(x.total) >= 0 && !x.isRefund && !x.refundOf; }); if(!s) return null;
  var disc = s.discount ? Number(s.discount.amount) || 0 : 0, gross = Number(b.paidTotal) || 0, all = mRound2(Number(s.total) + disc), share = all > 0 ? Math.min(1, gross / all) : 1, used = Number(s.depositUsed) || 0;
  var early = mRound2(vSum((s.depositParts || []).filter(function(p){ return p.id === b.id; }), function(p){ return p.amount; })), myDisc = mRound2(disc * share), net = Math.max(0, mRound2(gross - myDisc - early)), rest = mRound2(Number(s.total) - used);
  var cr = Math.max(0, mRound2((s.payments && s.payments.length ? vSum(s.payments.filter(function(p){ return p.method === 'credit'; }), function(p){ return p.amount; }) : s.paymentMethod === 'credit' ? Number(s.total) : 0) - used)), owe = rest > 0 ? mRound2(net * Math.min(1, cr / rest)) : 0;
  return { discount:myDisc, now:mRound2(net - owe), owe:owe, paid:mRound2(early + net - owe) };
}
/* the lines under the total of a bill */
function lgPayLines(b, f){
  var o = lgSettled(b), L = [];
  if(o){ if(o.discount) L.push([tr('Discount'), '-' + fmtMoney(o.discount)]); L.push([tr('Paid'), fmtMoney(o.paid)]); if(o.owe) L.push([tr('Put on your account at check out'), fmtMoney(o.owe)]); }
  else if(b.status === 'out') L.push([tr('Charged at check out'), fmtMoney(b.paidTotal || 0)]);
  else if(f.paid) L.push([tr('Paid'), fmtMoney(f.paid)]);
  if(lgLive(b)) L.push([tr('Balance to pay'), fmtMoney(Math.max(0, f.due))]); return L;
}
function lgGroup(b){ return b.groupId ? vList('hosBookings').filter(function(x){ return x.groupId === b.groupId && x.status !== 'cancelled'; }) : [b]; }
function lgCheckOut(list){
  if(!vCartIsFree()) return; list = list.map(function(b){ return lgBk(b.id) || b; });
  list.forEach(function(b){ var f = stayFolio(b);
    if(!f.lines.length) return;
    f.lines.forEach(function(x){ vCartAdd({ productId:'room:' + b.roomId, name:b.roomName + ', ' + x.n + (x.n === 1 ? ' night' : ' nights') + (list.length > 1 ? ', ' + b.guestName : ''), unitPrice:x.amt, qty:x.n, bookingId:b.id, roomId:b.roomId }); });
    f.tabs.forEach(function(tb){ (tb.items || []).forEach(function(i){ vCartAdd({ productId:i.productId, name:i.name, unitPrice:i.unitPrice, cost:i.cost || 0, qty:i.qty, tabId:tb.id }); }); });
  });
  vOpenCharge();
}
function openStayView(b){
  b = lgBk(b.id) || b; var f = stayFolio(b), t = todayKey(), held = lgHeld(b), g = lgGroup(b), rm = vList('hosRooms').find(function(r){ return r.id === b.roomId; }) || {}, cu = vClientsList().find(function(c){ return c.id === b.customerId; }) || {}, live = lgLive(b), so = lgSettled(b);
  var line = function(l, r, bold, sub, cls){ return '<div class="row' + (cls ? ' ' + cls : '') + '"><div class="main"><div class="title">' + (bold ? '<b>' + l + '</b>' : l) + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><div class="trail num">' + (bold ? '<b>' + r + '</b>' : r) + '</div></div>'; }, B = function(k, l, c){ return '<button class="btn ' + (c || 'btn-ghost') + '" data-sa="' + k + '" type="button">' + tr(l) + '</button>'; };
  var early = b.status === 'in' && b.checkOut > t;
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(b.guestName) + '</h2></div><div class="rowlist"><div class="row"><div class="main"><div class="title">' + esc(b.roomName) + '</div><div class="sub">' + esc(vDayLabel(b.checkIn)) + ' ' + tr('to') + ' ' + esc(vDayLabel(b.checkOut)) + ' · ' + nightsTxt(f.nights) + ' · ' + lgPaxText(b) + '<br>' + tr('Booking number') + ' ' + esc(lgRef(b)) + ' · ' + lgMealName(b.meals) + (b.planName ? ' · ' + esc(b.planName) : '') + (b.eta ? ' · ' + tr('arrives at') + ' ' + esc(b.eta) : '') + (b.agent ? '<br>' + esc(b.agent) + (b.agentRef ? ', ' + esc(b.agentRef) : '') : '') + '</div></div><div class="trail"><span class="rolebadge">' + lgStatusName(b) + '</span></div></div></div>' +
    (lgIsHold(b) ? lgWarn(tr('This room is only held.') + (b.holdUntil ? ' ' + tr(b.holdUntil < t ? 'The hold ended on' : 'Held until') + ' <b>' + esc(vDayLabel(b.holdUntil)) + '</b>.' : '')) : '') + (b.diet || cu.diet ? lgWarn('<b>' + tr('Food needs and allergies') + ':</b> ' + esc(b.diet || cu.diet)) : '') + (b.notes ? '<div class="banner" style="display:block;">' + esc(b.notes) + '</div>' : '') +
    (b.status === 'reserved' && b.checkIn <= t && !lgReady(rm) ? lgWarn(tr('The room is not ready yet') + ': ' + tr(VH_STATUS[rm.status] || '')) : '') +
    '<div class="section-title">' + tr('The bill') + '</div><div class="rowlist folio">' + f.lines.map(function(x){ return line(tr('Room') + ' (' + x.n + ' x ' + fmtMoney(x.amt) + ')', fmtMoney(x.n * x.amt)); }).join('') +
    f.tabs.map(function(x){ return line(esc(x.name), fmtMoney(vSum(x.items || [], function(i){ return i.qty * i.unitPrice; })), 0, esc((x.items || []).map(function(i){ return i.qty + ' x ' + i.name; }).join(', ').slice(0, 140))); }).join('') + line(tr('Total'), fmtMoney(f.total), 1, '', 'fo-tot') +
    (b.payV ? lgPays(b) : f.paid ? [{ at:b.createdAt, amount:f.paid }] : []).map(function(p){ return line(tr(p.amount < 0 ? 'Money given back' : 'Paid') + (p.method ? ', ' + tr(lgPayName(p.method)) : ''), fmtMoney(p.amount), 0, esc(fmtDateTime(p.at) + (p.ref ? ' · ' + p.ref : '') + (p.by ? ' · ' + p.by : ''))); }).join('') +
    (live ? line(tr(f.due < -0.004 ? 'Paid too much' : 'Balance to collect'), fmtMoney(Math.abs(f.due)), 1, '', f.due > 0.004 ? 'fo-due' : 'fo-ok') : b.status === 'out' ? (so ? (so.discount ? line(tr('Discount'), '-' + fmtMoney(so.discount)) : '') + line(tr('Paid at check out'), fmtMoney(so.now), 1) + (so.owe ? line(tr('Put on the guest’s account'), fmtMoney(so.owe), 1, '', 'fo-due') : '') : line(tr('Charged at check out'), fmtMoney(b.paidTotal || 0), 1)) : '') + (!live && held > 0 ? line(tr('Still held for this guest'), fmtMoney(held), 1) : '') + '</div>' +
    (g.length > 1 ? '<div class="section-title">' + tr('Rooms in this group') + ' (' + g.length + ')</div><div class="rowlist">' + g.filter(function(x){ return x.id !== b.id; }).map(lgBkRow).join('') + '</div>' : '') +
    '<div class="actions vs-acts" style="flex-wrap:wrap;">' + (b.status === 'reserved' ? B('in', 'Check in', 'btn-accent') : '') + (b.status === 'in' ? B('out', 'Check out and charge', 'btn-primary') : '') + (b.status === 'in' && g.filter(function(x){ return x.status === 'in'; }).length > 1 ? B('outall', 'Check out the whole group') : '') +
    (lgIsHold(b) ? B('confirm', 'Confirm the booking') : '') + (live ? B('pay', 'Receive a payment') : '') + (held > 0 && (!live || f.due < -0.004) || (live && held > 0) ? B('back$', 'Give money back') : '') + (b.status === 'in' ? B('tab', 'Add food or drinks') : '') + (live ? B('extra', 'Add another charge') + B('act', 'Book an activity') + B('edit', 'Edit') + B('card', 'Guest details') : '') + (b.status !== 'cancelled' ? B('doc', live ? 'Confirmation or bill' : 'Bill') : '') + (b.phone ? B('wa', 'WhatsApp') : '') + (b.status === 'reserved' ? B('cancel', 'Cancel booking') : '') + (b.status === 'cancelled' && b.checkOut > t ? B('again', 'Bring this booking back') : '') + B('back', 'Back') + '</div>');
  var re = function(){ closeModal(); openStayView(lgBk(b.id) || b); };
  ov.querySelectorAll('[data-st]').forEach(function(x){ x.addEventListener('click', function(){ var o = lgBk(x.getAttribute('data-st')); closeModal(); if(o) openStayView(o); }); });
  ov.querySelectorAll('[data-sa]').forEach(function(x){ x.addEventListener('click', function(){
    var a = x.getAttribute('data-sa');
    if(a === 'back'){ closeModal(); openBookingsSheet(); }
    else if(a === 'in'){
      var other = vList('hosBookings').find(function(o){ return o.id !== b.id && o.roomId === b.roomId && o.status === 'in'; });
      if(other){ toast(tr('This room is still in use by') + ' ' + other.guestName); return; }
      var go = function(){ vPatch('hosBookings', b.id, { status:'in', hold:false, holdUntil:'', checkedInAt:new Date().toISOString(), checkedInBy:State.session ? State.session.name : '' }); logAudit('other', 'booking', b.id, 'Checked in ' + b.guestName); syncNowSafe(); re(); };
      var why = b.checkIn > t ? tr('This guest is only expected on') + ' ' + vDayLabel(b.checkIn) + '.' : !lgReady(rm) ? tr('The room is not ready yet') + ': ' + tr(VH_STATUS[rm.status] || '') + '.' : '';
      if(why) confirmSheet(tr('Check in now?'), why, tr('Check in'), go); else go();
    }
    else if(a === 'confirm'){ vPatch('hosBookings', b.id, { hold:false, holdUntil:'' }); logAudit('update', 'booking', b.id, 'Confirmed the booking of ' + b.guestName); syncNowSafe(); re(); }
    else if(a === 'pay'){ closeModal(); openStayPay(b); } else if(a === 'back$'){ closeModal(); openStayPayBack(b); }
    else if(a === 'cancel'){ closeModal(); openStayCancel(b); }
    else if(a === 'again'){ if(!vRoomFree(b.roomId, b.checkIn, b.checkOut, b.id)){ toast(tr('That room is already booked for those dates. Choose another room or other dates.')); return; } vPatch('hosBookings', b.id, { status:'reserved', noShow:false }); logAudit('update', 'booking', b.id, 'Brought back the booking of ' + b.guestName); syncNowSafe(); re(); }
    else if(a === 'edit'){ closeModal(); openStayForm(b); } else if(a === 'tab'){ closeModal(); openTabForm(null, b); } else if(a === 'extra'){ closeModal(); openStayExtra(b); } else if(a === 'act'){ closeModal(); openActivityForm(b); }
    else if(a === 'card'){ closeModal(); openGuestCard(b); } else if(a === 'doc'){ closeModal(); openStayDocs(b); }
    else if(a === 'wa'){ var l = vWaLink(b.phone, lgMessage(b, lgSetAuto(b))); if(l) window.open(l, '_blank', 'noopener'); }
    else if(a === 'out' || a === 'outall'){
      var set = a === 'outall' ? g.filter(function(o){ return o.status === 'in'; }) : [b];
      if(early && a === 'out') confirmSheet(tr('Guest is leaving early?'), tr('The booking runs until') + ' ' + vDayLabel(b.checkOut) + '. ' + tr('All booked nights are charged. To charge fewer nights, edit the booking first.'), tr('Check out and charge'), function(){ lgCheckOut(set); }); else lgCheckOut(set);
    }
  }); });
}
function openStayPay(b){
  var f = stayFolio(b), due = Math.max(0, f.due), ov = openSheet(rsHead('Receive a payment') + '<div class="banner" style="display:block;">' + esc(b.guestName) + ', ' + esc(b.roomName) + '<br>' + tr('Balance to collect') + ' <b>' + fmtMoney(due) + '</b></div>' + vField('Amount received', '<input id="spAmt" type="number" inputmode="decimal" step="0.01" min="0" placeholder="' + due.toFixed(2) + '">') + vField('Paid by', '<select id="spM">' + vOpts(LG_PAY.map(function(x){ return [x[0], tr(x[1])]; }), 'cash') + '</select>') + vField('Reference (optional)', '<input id="spRef" maxlength="60">') + '<div id="spErr"></div>' + rsNote('Record it once the money is in your hand, on your card machine or in your bank account.') + rsBar(rsBtn('spSave', 'Save payment', 'btn-primary') + rsBtn('spBack', 'Back')), { center:true });
  rsOn(ov, 'spBack', rsGo(function(){ openStayView(b); }));
  rsOn(ov, 'spSave', function(){
    var n = mRound2(lgNum(ov.querySelector('#spAmt').value)), m = ov.querySelector('#spM').value; if(!(n > 0)) return rsErr(ov, 'spErr', 'Enter the amount.'); if(!uiOnce('staypay', 1200)) return;
    lgAddPayment(b, n, m, ov.querySelector('#spRef').value.trim()); if(lgIsHold(lgBk(b.id))) vPatch('hosBookings', b.id, { hold:false, holdUntil:'' });
    toast(m === 'cash' && !(State.till && State.till.current) ? tr('Saved. No till is open, so this cash is not in a till count.') : tr('Payment recorded') + ', ' + fmtMoney(n)); closeModal(); setTimeout(function(){ openStayView(lgBk(b.id)); }, 60);
  });
}
function openStayPayBack(b){
  lgSettleOld(b); b = lgBk(b.id); var held = lgHeld(b), ov = openSheet(rsHead('Give money back') + '<div class="banner" style="display:block;">' + esc(b.guestName) + '<br>' + tr('Paid and not used yet') + ' <b>' + fmtMoney(held) + '</b></div>' + vField('Amount to give back', '<input id="sbAmt" type="number" inputmode="decimal" step="0.01" min="0">') + vField('Paid by', '<select id="sbM">' + vOpts(LG_PAY.map(function(x){ return [x[0], tr(x[1])]; }), 'bank') + '</select>') + '<div id="sbErr"></div>' + rsBar(rsBtn('sbSave', 'Give money back', 'btn-primary') + rsBtn('sbBack', 'Back')), { center:true });
  rsOn(ov, 'sbBack', rsGo(function(){ openStayView(b); }));
  rsOn(ov, 'sbSave', function(){
    var n = mRound2(lgNum(ov.querySelector('#sbAmt').value)), m = ov.querySelector('#sbM').value; if(!(n > 0)) return rsErr(ov, 'sbErr', 'Enter the amount.'); if(n > held + 0.004) return rsErr(ov, 'sbErr', 'That is more than the guest has paid.');
    var go = function(ap){ if(n > lgHeld(lgBk(b.id)) + 0.004 || !uiOnce('staypay', 1200)) return; lgAddPayment(b, -n, m, '', ap ? ap.name : ''); toast(tr('Recorded')); closeModal(); setTimeout(function(){ openStayView(lgBk(b.id)); }, 60); };
    if(isRestricted()) askApprovalSheet(tr('Approve giving money back'), go); else go(null);
  });
}
function openStayCancel(b){
  lgSettleOld(b); b = lgBk(b.id); var held = lgHeld(b), ov = openSheet(rsHead('Cancel booking') + '<div class="banner" style="display:block;">' + esc(b.guestName) + ', ' + esc(b.roomName) + ', ' + esc(vDayLabel(b.checkIn)) + '</div>' + vField('Why?', '<select id="scWhy">' + vOpts([['noshow', tr('The guest did not arrive')]].concat(LG_CANCEL.map(function(x){ return [x, tr(x)]; })), LG_CANCEL[0]) + '</select>') +
    (held > 0 ? '<div class="banner" style="display:block;">' + tr('Already paid') + ' <b>' + fmtMoney(held) + '</b></div>' + vField('Cancellation fee you keep (N$)', '<input id="scFee" type="number" inputmode="decimal" step="0.01" min="0" max="' + held + '" placeholder="0.00">') + rsNote('Keep to the terms your guest agreed to. The fee is recorded as a sale. The rest stays on the guest’s account until you give it back.') : '') + '<div id="scErr"></div>' + rsBar(rsBtn('scSave', 'Cancel this booking', 'btn-danger') + rsBtn('scBack', 'Back')), { center:true });
  rsOn(ov, 'scBack', rsGo(function(){ openStayView(b); }));
  rsOn(ov, 'scSave', function(){
    var fe = ov.querySelector('#scFee'), fee = fe ? mRound2(lgNum(fe.value)) : 0, why = ov.querySelector('#scWhy').value; if(fee < 0 || fee > held + 0.004) return rsErr(ov, 'scErr', 'The fee cannot be more than the guest has paid.'); if(fee > 0 && !vCartIsFree()) return;
    if(!uiOnce('staycancel', 1200)) return;
    vList('hosTabs').forEach(function(x){ if(x.bookingId === b.id && x.status === 'open') vPatch('hosTabs', x.id, { status:'cancelled' }); }); vList('hosActivities').forEach(function(x){ if(x.bookingId === b.id && x.status === 'booked') vPatch('hosActivities', x.id, { status:'cancelled' }); });
    vPatch('hosBookings', b.id, { status:'cancelled', noShow:why === 'noshow', cancelReason:why === 'noshow' ? 'Did not arrive' : why, cancelledAt:new Date().toISOString(), cancelFee:fee, hold:false });
    logAudit('other', 'booking', b.id, (why === 'noshow' ? 'Guest did not arrive: ' : 'Cancelled booking for ') + b.guestName + (fee ? ', fee ' + fmtMoney(fee) : '')); syncNowSafe(); closeModal();
    if(fee > 0){ vCartAdd({ productId:'cancelfee', name:'Cancellation fee, ' + b.guestName, unitPrice:fee, qty:1 }); finalizeSale('credit', lgCust(b), { depositUsed:fee, depositParts:[{ id:b.id, amount:fee }], stayFee:b.id }); }
    else setTimeout(function(){ openStayView(lgBk(b.id)); }, 60);
  });
}
function lgPostTab(b, name, items){ var id = uid('tb'); vSave('hosTabs', id, { name:name, items:items, status:'open', bookingId:b.id, createdAt:new Date().toISOString(), openedBy:State.session ? State.session.name : '' }); syncNowSafe(); return id; }
function openStayExtra(b){
  var ov = openSheet(rsHead('Add another charge') + rsNote('For laundry, a transfer, firewood or anything else. It goes on the room bill and is paid at check out.') + vField('What is it for?', '<input id="seN" maxlength="80" list="seL"><datalist id="seL">' + ['Laundry', 'Airport transfer', 'Firewood', 'Packed lunch', 'Late check out', 'Extra bed', 'Park entry fee'].map(function(x){ return '<option value="' + tr(x) + '">'; }).join('') + '</datalist>') + '<div class="field-row">' + vField('How many', '<input id="seQ" type="number" inputmode="numeric" min="1" value="1">') + vField('Price each (N$)', '<input id="seP" type="number" inputmode="decimal" step="0.01" min="0">') + '</div><div id="seErr"></div>' + rsBar(rsBtn('seSave', 'Add to the room bill', 'btn-primary') + rsBtn('seBack', 'Back')), { center:true });
  rsOn(ov, 'seBack', rsGo(function(){ openStayView(b); }));
  rsOn(ov, 'seSave', function(){ var n = ov.querySelector('#seN').value.trim(), q = parseInt(ov.querySelector('#seQ').value, 10), p = mRound2(lgNum(ov.querySelector('#seP').value)); if(!n || !(q > 0) || !(p > 0)) return rsErr(ov, 'seErr', 'Enter what it is for, how many and the price.'); lgPostTab(b, n, [{ productId:'extra', name:n, unitPrice:p, cost:0, qty:q }]); logAudit('create', 'booking', b.id, 'Added ' + n + ' ' + fmtMoney(q * p) + ' to the bill of ' + b.guestName); closeModal(); setTimeout(function(){ openStayView(lgBk(b.id)); }, 60); });
}

/* ---- guest details and the registration card ---- */
function openGuestCard(b){
  var c = lgCust(b), F = [['nationality', 'Nationality', 60], ['idNo', 'ID or passport number', 40], ['address', 'Home address', 160], ['vehicle', 'Vehicle registration', 30], ['nextOfKin', 'Emergency contact', 100], ['diet', 'Food needs and allergies', 160], ['guestNote', 'What to remember for next time', 200]];
  var ov = openSheet(rsHead('Guest details') + rsNote('Only write down what you need. Ask the guest first, and keep it private.') + '<div class="sub" style="margin-bottom:8px;"><b>' + esc(c.name) + '</b></div>' + F.map(function(x){ return vField(x[1], '<input id="gc_' + x[0] + '" maxlength="' + x[2] + '" value="' + esc(c[x[0]] || '') + '">'); }).join('') + rsBar(rsBtn('gcSave', 'Save', 'btn-primary') + rsBtn('gcPrint', 'Registration card') + rsBtn('gcBack', 'Back')), { center:true });
  function save(){ var p = {}; F.forEach(function(x){ p[x[0]] = ov.querySelector('#gc_' + x[0]).value.trim(); }); refs.customers.doc(c.id).update(p); Object.assign(c, p); if(b.id) vPatch('hosBookings', b.id, { diet:p.diet, nationality:p.nationality }); syncNowSafe(); return p; }
  rsOn(ov, 'gcBack', rsGo(function(){ openStayView(b); })); rsOn(ov, 'gcSave', function(){ save(); toast(tr('Saved')); closeModal(); setTimeout(function(){ openStayView(b); }, 60); });
  rsOn(ov, 'gcPrint', function(){ var p = save(), cf = lgCfg(); lgPdf('Guest registration card', 'Guest', [['Guest', c.name], ['Booking number', lgRef(b)], ['Room', b.roomName], ['Stay', b.checkIn + ' ' + tr('to') + ' ' + b.checkOut]], [], [{ label:'Detail', width:60 }, { label:'Guest', width:122, wrap:true }], [[tr('Phone or WhatsApp'), b.phone || ''], [tr('Email'), b.email || '']].concat(F.slice(0, 6).map(function(x){ return [tr(x[1]), p[x[0]] || '']; })).concat([[tr('Guests'), lgPaxText(b)], [tr('Terms'), cf.terms || ''], [tr('Date'), ''], [tr('Signature of the guest'), '\n\n']]), [], 'registration-' + lgRef(b)); });
}
function lgPdfDoc(title, pill, details, notes, cols, rows, bold){ return acctTableDoc(getJsPDF(), { title:title, pill:pill, details:details, notes:notes, cols:cols, rows:rows, bold:bold }); }
async function lgPdf(title, pill, details, notes, cols, rows, bold, file, csv){
  if(!await ensureJsPDF()){ toast(tr('Couldn’t load the PDF engine. Check your connection and try again')); return; }
  await saveGeneratedPdf(lgPdfDoc(title, pill, details, notes, cols, rows, bold), file + '.pdf', csv ? { csv:csv } : {});
}
/* ---- confirmation, quote and bill ---- */
/* the rooms of one group that go on one paper: the same stage as this room, and not cancelled */
function lgDocRooms(b){ return lgGroup(b).filter(function(x){ return x.status === 'out' ? b.status === 'out' : lgLive(x) && lgLive(b) && lgIsHold(x) === lgIsHold(b); }); }
/* one paper for the whole group while the guests are still coming or here, and after a check out that was charged in one go */
function lgSetAuto(b){ var g = lgDocRooms(b); return g.length > 1 && (lgLive(b) || b.receiptNo && g.every(function(x){ return x.receiptNo === b.receiptNo; })) ? g : [b]; }
function lgSetLines(set){
  if(set.length === 1) return lgPayLines(set[0], stayFolio(set[0]));
  var L = [], F = set.map(stayFolio), sum = function(a, k){ return mRound2(vSum(a, function(x){ return x[k]; })); };
  if(set[0].status === 'out'){
    var o = set.map(lgSettled); if(o.some(function(x){ return !x; })) return [[tr('Charged at check out'), fmtMoney(sum(set.map(function(x){ return { p:Number(x.paidTotal) || 0 }; }), 'p'))]];
    if(sum(o, 'discount')) L.push([tr('Discount'), '-' + fmtMoney(sum(o, 'discount'))]); L.push([tr('Paid'), fmtMoney(sum(o, 'paid'))]); if(sum(o, 'owe')) L.push([tr('Put on your account at check out'), fmtMoney(sum(o, 'owe'))]); return L;
  }
  if(sum(F, 'paid')) L.push([tr('Paid'), fmtMoney(sum(F, 'paid'))]); L.push([tr('Balance to pay'), fmtMoney(Math.max(0, sum(F, 'due')))]); return L;
}
function lgGroupMessage(set){
  var b = set[0], c = lgCfg(), F = set.map(stayFolio), due = mRound2(vSum(F, function(f){ return f.due; })), refs = set.map(lgRef).join(', ');
  var L = [tr('Hello') + ' ' + b.guestName + ',', '', b.status === 'out' ? tr('Thank you for staying with us at') + ' ' + vShop() + '.' : lgIsHold(b) ? tr('We are holding these rooms for you at') + ' ' + vShop() + (b.holdUntil ? ' ' + tr('until') + ' ' + vDayLabel(set.map(function(x){ return x.holdUntil || b.holdUntil; }).sort()[0]) : '') + '.' : tr('Your booking is confirmed at') + ' ' + vShop() + '.', '', tr('Booking numbers') + ': ' + refs, tr('Rooms') + ': ' + set.length];
  set.forEach(function(x, i){ L.push('', x.roomName, vDayLabel(x.checkIn) + ' ' + tr('to') + ' ' + vDayLabel(x.checkOut) + ', ' + nightsTxt(F[i].nights) + ', ' + lgPaxText(x) + ', ' + lgMealName(x.meals), fmtMoney(F[i].total)); });
  L.push('', tr('Check in') + ' ' + tr('from') + ' ' + c.inTime + ', ' + tr('Check out') + ' ' + tr('before') + ' ' + c.outTime, '', tr('Total') + ': ' + fmtMoney(vSum(F, function(f){ return f.total; })));
  lgSetLines(set).forEach(function(x){ L.push(x[0] + ': ' + x[1]); });
  if(lgLive(b) && due > 0.004 && c.bank) L.push('', tr('Bank details') + ':', c.bank, tr('Reference') + ': ' + lgRef(b)); if(c.terms && lgLive(b)) L.push('', c.terms); return L.join('\n');
}
function lgMessage(b, set){
  if(set && set.length > 1) return lgGroupMessage(set);
  var f = stayFolio(b), c = lgCfg(), L = [tr('Hello') + ' ' + b.guestName + ',', '', b.status === 'out' ? tr('Thank you for staying with us at') + ' ' + vShop() + '.' : lgIsHold(b) ? tr('We are holding this room for you at') + ' ' + vShop() + (b.holdUntil ? ' ' + tr('until') + ' ' + vDayLabel(b.holdUntil) : '') + '.' : tr('Your booking is confirmed at') + ' ' + vShop() + '.', '', tr('Booking number') + ': ' + lgRef(b), tr('Room') + ': ' + b.roomName, tr('Check in') + ': ' + vDayLabel(b.checkIn) + ', ' + tr('from') + ' ' + c.inTime, tr('Check out') + ': ' + vDayLabel(b.checkOut) + ', ' + tr('before') + ' ' + c.outTime, tr('Guests') + ': ' + lgPaxText(b), tr('Meals') + ': ' + lgMealName(b.meals), '', tr('Total') + ': ' + fmtMoney(f.total)];
  lgPayLines(b, f).forEach(function(x){ L.push(x[0] + ': ' + x[1]); });
  if(lgLive(b) && f.due > 0.004 && c.bank) L.push('', tr('Bank details') + ':', c.bank, tr('Reference') + ': ' + lgRef(b)); if(c.terms && lgLive(b)) L.push('', c.terms); return L.join('\n');
}
/* the confirmation, quote or bill of a stay: what goes in the PDF */
function lgStayPdf(b, set){
  var out = b.status === 'out', many = set && set.length > 1;
  if(many){
    var F = set.map(stayFolio), R = [], bold = [], cc = lgCfg(), dueAll = mRound2(vSum(F, function(x){ return x.due; }));
    set.forEach(function(x, i){ bold.push(R.length); R.push([x.roomName + ', ' + vDayLabel(x.checkIn) + ' ' + tr('to') + ' ' + vDayLabel(x.checkOut) + ', ' + lgPaxText(x) + ', ' + lgMealName(x.meals), '', '', fmtMoney(F[i].total)]); F[i].lines.forEach(function(l){ R.push([tr(l.n === 1 ? 'night' : 'nights'), String(l.n), fmtMoney(l.amt), fmtMoney(l.n * l.amt)]); }); F[i].tabs.forEach(function(t){ (t.items || []).forEach(function(it){ R.push([it.name, String(it.qty), fmtMoney(it.unitPrice), fmtMoney(it.qty * it.unitPrice)]); }); }); });
    bold.push(R.length); R.push([tr('Total'), '', '', fmtMoney(vSum(F, function(x){ return x.total; }))]); lgSetLines(set).forEach(function(x){ R.push([x[0], '', '', x[1]]); }); bold.push(R.length - 1);
    var N = [tr('Check in') + ' ' + tr('from') + ' ' + cc.inTime + ', ' + tr('Check out') + ' ' + tr('before') + ' ' + cc.outTime + '.', tr('The line in bold is the total of a room. The lines below it show what it is made of.')]; if(lgLive(b) && dueAll > 0.004 && cc.bank) N.push(tr('Bank details') + ': ' + cc.bank.replace(/\n/g, ', ') + '. ' + tr('Reference') + ': ' + lgRef(b)); if(cc.terms) N.push(cc.terms); N.push(tr('This is not a tax invoice. The tax invoice or receipt is given when the stay is charged.'));
    return [out ? 'Statement of stay' : lgIsHold(b) ? 'Quote and room hold' : 'Booking confirmation', lgStatusName(b), [['Guest', b.guestName], ['Booking numbers', set.map(lgRef).join(', ')], ['Rooms', String(set.length)]], N, [{ label:'Description', width:92, wrap:true }, { label:'Number', width:22, align:'right' }, { label:'Price', width:34, align:'right' }, { label:'Amount', width:34, align:'right' }], R, bold, (out ? 'stay-' : 'booking-') + 'group-' + lgRef(b)];
  }
  var f = stayFolio(b), c = lgCfg(), rows = f.lines.map(function(x){ return [(/^\d/.test(b.roomName) ? tr('Room') + ' ' : '') + b.roomName, String(x.n), fmtMoney(x.amt), fmtMoney(x.n * x.amt)]; }); f.tabs.forEach(function(t){ (t.items || []).forEach(function(i){ rows.push([i.name, String(i.qty), fmtMoney(i.unitPrice), fmtMoney(i.qty * i.unitPrice)]); }); });
  rows.push([tr('Total'), '', '', fmtMoney(f.total)]); lgPayLines(b, f).forEach(function(x){ rows.push([x[0], '', '', x[1]]); });
  var hold = lgIsHold(b), notes = [tr('Meals') + ': ' + lgMealName(b.meals) + '.  ' + tr('Check in') + ' ' + tr('from') + ' ' + c.inTime + ', ' + tr('Check out') + ' ' + tr('before') + ' ' + c.outTime + '.']; if(lgLive(b) && f.due > 0.004 && c.bank) notes.push(tr('Bank details') + ': ' + c.bank.replace(/\n/g, ', ') + '. ' + tr('Reference') + ': ' + lgRef(b)); if(c.terms) notes.push(c.terms); notes.push(tr('This is not a tax invoice. The tax invoice or receipt is given when the stay is charged.'));
  return [out ? 'Statement of stay' : hold ? 'Quote and room hold' : 'Booking confirmation', lgStatusName(b), [['Guest', b.guestName], ['Booking number', lgRef(b)], ['Check in', b.checkIn], ['Check out', b.checkOut], ['Guests', lgPaxText(b)]], notes, [{ label:'Description', width:92, wrap:true }, { label:'Number', width:22, align:'right' }, { label:'Price', width:34, align:'right' }, { label:'Amount', width:34, align:'right' }], rows, [f.lines.length + vSum(f.tabs, function(t){ return (t.items || []).length; }), rows.length - 1], (out ? 'stay-' : 'booking-') + lgRef(b)];
}
/* sent by email with the PDF attached. The guest's address comes from the booking, else from the guest's own card */
function lgStaySend(b, set){
  var a = lgStayPdf(b, set), me = senderIdentity(), c = vClientsList().find(function(x){ return x.id === b.customerId; }) || {}, t = tr(a[0]), file = a[7] + '.pdf';
  return openSendSheet({
    title:tr('Send by email'), summaryHtml:esc(t + ' ' + lgRef(b)) + ' · ' + esc(b.guestName), subject:t + ' ' + lgRef(b) + ', ' + me.name, emailOnly:true,
    defaultRecipient:'manual', manualName:b.guestName, manualEmail:b.email || c.email || '', manualPhone:b.phone || c.phone || '', allowSuppliers:false,
    emailBody:function(name, hasPdf){ var l = senderContactLine(); return lgMessage(b, set) + '\n\n' + (hasPdf ? tr('All the details are in the attached PDF.') + '\n\n' : '') + (l ? tr('Questions? Contact us on') + ' ' + l + '.\n\n' : '') + tr('Kind regards,') + '\n' + me.name; },
    shortText:function(){ return lgMessage(b, set); },
    buildFile:async function(){ if(!(await ensureJsPDF())) return null; return new File([lgPdfDoc.apply(null, a).output('blob')], file, { type:'application/pdf' }); },
    audit:{ action:'other', entityType:'booking', entityId:b.id, label:a[0] + ' ' + lgRef(b), reference:lgRef(b) }
  });
}
function openStayDocs(b, one){
  b = lgBk(b.id) || b; var all = lgDocRooms(b), set = one === true ? [b] : one === false ? all : lgSetAuto(b), out = b.status === 'out', ov = openSheet(rsHead(lgLive(b) ? 'Confirmation or bill' : 'Bill') + (all.length > 1 ? '<label class="pf-tg" style="margin-bottom:10px;"><input type="checkbox" id="sdAll"' + (set.length > 1 ? ' checked' : '') + '><span><b>' + tr('All rooms of this group') + ' (' + all.length + ')</b></span></label>' : '') + '<div class="banner" style="display:block;white-space:pre-wrap;">' + esc(lgMessage(b, set)) + '</div>' + (lgCfg().bank || out ? '' : rsNote('Add your bank details and booking terms under Rates and lodge settings, so guests see how to pay.')) + rsBar((b.phone ? rsBtn('sdWa', 'Send on WhatsApp', 'btn-primary') : '') + rsBtn('sdMail', 'Send by email', 'btn-primary') + rsBtn('sdCopy', 'Copy the message') + rsBtn('sdPdf', 'Save as PDF') + rsBtn('sdBack', 'Back')));
  rsOn(ov, 'sdBack', rsGo(function(){ openStayView(b); })); rsOn(ov, 'sdCopy', function(){ copyText(lgMessage(b, set), tr('Copied')); }); rsOn(ov, 'sdWa', function(){ var l = vWaLink(b.phone, lgMessage(b, set)); if(l) window.open(l, '_blank', 'noopener'); });
  rsOn(ov, 'sdMail', function(){ lgStaySend(b, set); }); rsOn(ov, 'sdPdf', function(){ lgPdf.apply(null, lgStayPdf(b, set)); });
  var al = ov.querySelector('#sdAll'); if(al) al.addEventListener('change', function(){ var o = !al.checked; closeModal(); setTimeout(function(){ openStayDocs(b, o); }, 60); });
}

/* ---- the guest book ---- */
function openGuestsSheet(q){
  q = typeof q === 'string' ? q : ''; var map = {};
  vList('hosBookings').filter(function(b){ return b.status !== 'cancelled'; }).forEach(function(b){ var k = b.customerId || String(b.guestName).toLowerCase(), m = map[k] || (map[k] = { id:b.customerId, name:b.guestName, phone:b.phone, n:0, last:'', nights:0, spent:0, b:b }); m.n++; m.nights += vNights(b.checkIn, b.checkOut); m.spent += b.status === 'out' ? Number(b.paidTotal) || 0 : 0; if(b.checkIn > m.last){ m.last = b.checkIn; m.b = b; m.phone = b.phone || m.phone; } });
  var list = Object.keys(map).map(function(k){ return map[k]; }).filter(function(g){ return !q || (g.name + ' ' + (g.phone || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0; }).sort(function(a, b){ return String(b.last).localeCompare(String(a.last)); });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Guests') + '</h2></div><div class="field"><input id="gsQ" type="search" value="' + esc(q) + '" placeholder="' + esc(tr('Search name or phone')) + '" aria-label="' + esc(tr('Search name or phone')) + '"></div>' + (list.length ? '<div class="rowlist">' + list.slice(0, 100).map(function(g){ return '<button class="row" type="button" data-gs="' + g.b.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(g.name) + (g.n > 1 ? ' · ' + tr('came back') : '') + '</div><div class="sub">' + esc(g.phone || tr('No phone')) + ' · ' + tr('last stay') + ' ' + esc(vDayLabel(g.last)) + '</div></div><div class="trail">' + g.n + ' ' + tr(g.n === 1 ? 'stay' : 'stays') + '<div class="sub">' + nightsTxt(g.nights) + (isManagerOrOwner() && g.spent ? '<br>' + fmtMoney(g.spent) : '') + '</div></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr(q ? 'No guest matches that' : 'Guests appear here after their first booking.') + '</div></div>') + '<div class="actions"><button class="btn btn-ghost btn-block" id="gsClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#gsClose').addEventListener('click', closeModal); ov.querySelector('#gsQ').addEventListener('change', function(){ openGuestsSheet(this.value.trim()); }); ov.querySelectorAll('[data-gs]').forEach(function(x){ x.addEventListener('click', function(){ var b = lgBk(x.getAttribute('data-gs')); closeModal(); openGuestView(b); }); });
}
function openGuestView(b){
  var c = lgCust(b), nm = String(b.guestName || '').toLowerCase(), st = vList('hosBookings').filter(function(x){ return x.customerId ? x.customerId === c.id : String(x.guestName || '').toLowerCase() === nm; }).sort(function(a, d){ return String(d.checkIn).localeCompare(String(a.checkIn)); }), info = [['Phone or WhatsApp', c.phone || b.phone], ['Email', c.email || b.email], ['Nationality', c.nationality], ['Food needs and allergies', c.diet], ['What to remember for next time', c.guestNote]].filter(function(x){ return x[1]; });
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(c.name) + '</h2></div>' + (info.length ? '<div class="rowlist">' + info.map(function(x){ return rsRow(tr(x[0]), x[1]); }).join('') + '</div>' : '') + '<div class="section-title">' + tr('Stays') + '</div><div class="rowlist">' + st.map(lgBkRow).join('') + '</div>' + rsBar(rsBtn('gvNew', 'Book again', 'btn-primary') + rsBtn('gvEdit', 'Guest details') + rsBtn('gvBack', 'Back')));
  rsOn(ov, 'gvBack', rsGo(openGuestsSheet)); rsOn(ov, 'gvEdit', rsGo(function(){ openGuestCard(b); })); rsOn(ov, 'gvNew', rsGo(function(){ openStayForm(null, { guestName:c.name, phone:c.phone || b.phone, email:c.email || b.email, diet:c.diet || '', roomId:b.roomId, adults:b.adults, children:b.children }); }));
  ov.querySelectorAll('[data-st]').forEach(function(x){ x.addEventListener('click', function(){ var o = lgBk(x.getAttribute('data-st')); closeModal(); if(o) openStayView(o); }); });
}

/* ---- the day sheet: one page for reception, the kitchen, housekeeping and the guides ---- */
function lgDay(d){
  var all = vList('hosBookings').filter(function(b){ return b.status !== 'cancelled'; }), slept = all.filter(function(b){ return b.checkIn < d && b.checkOut >= d && (b.status === 'in' || b.status === 'reserved' || (b.status === 'out' && b.checkOut >= d)); }), night = all.filter(function(b){ return b.checkIn <= d && b.checkOut > d && b.status !== 'out'; }), P = function(l){ return vSum(l, lgPax); }, m = function(l, k){ return P(l.filter(function(b){ return k.indexOf(b.meals || '') >= 0; })); };
  return { d:d, arrive:all.filter(function(b){ return b.checkIn === d && (b.status === 'reserved' || b.status === 'in'); }), leave:all.filter(function(b){ return b.checkOut === d && lgLive(b); }), night:night, pax:P(night), breakfast:m(slept, ['bb', 'dbb', 'fb']), lunch:m(night, ['fb']), dinner:m(night, ['dbb', 'fb']), diet:night.concat(slept).filter(function(b, i, a){ return b.diet && a.indexOf(b) === i; }), acts:vList('hosActivities').filter(function(a){ return a.date === d && a.status !== 'cancelled'; }).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); }), broken:vRooms().filter(function(r){ return r.status === 'maintenance'; }) };
}
function openDaySheet(d){
  d = typeof d === 'string' && d ? d : todayKey(); var x = lgDay(d), sec = function(t, l, f){ return '<div class="section-title">' + tr(t) + ' (' + l.length + ')</div>' + (l.length ? '<div class="rowlist">' + l.map(f).join('') + '</div>' : '<div class="sub" style="margin:0 2px 8px;">' + tr('None') + '</div>'); }, bk = function(b){ return '<button class="row" type="button" data-st="' + b.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(b.roomName) + ', ' + esc(b.guestName) + '</div><div class="sub">' + lgPaxText(b) + ' · ' + lgMealName(b.meals) + (b.eta && b.checkIn === d ? ' · ' + tr('arrives at') + ' ' + esc(b.eta) : '') + '</div></div><div class="trail"><span class="rolebadge">' + lgStatusName(b) + '</span></div></button>'; };
  var ov = openSheet(rsHead('Day sheet') + vField('Date', '<input id="dsD" type="date" value="' + d + '">') + '<div class="stats">' + vStat('Guests tonight', x.pax) + vStat('Breakfasts', x.breakfast) + vStat('Lunches', x.lunch) + vStat('Dinners', x.dinner) + '</div>' +
    sec('Food needs and allergies', x.diet, function(b){ return rsRow(b.roomName + ', ' + b.guestName, b.diet); }) + sec('Arriving', x.arrive, bk) + sec('Leaving', x.leave, bk) + sec('Activities', x.acts, function(a){ return rsRow((a.time || '') + ' ' + lgActName(a), a.guestName + ', ' + a.people + ' ' + tr('people') + (a.guide ? ', ' + a.guide : '')); }) + sec('Staying tonight', x.night, bk) + (x.broken.length ? sec('Out of order', x.broken, function(r){ return rsRow(r.name, tr(r.type || '')); }) : '') + rsBar(rsBtn('dsPdf', 'Print or save', 'btn-primary') + rsBtn('dsCopy', 'Copy for WhatsApp') + rsBtn('dsClose', 'Close')));
  ov.querySelector('#dsD').addEventListener('change', function(){ if(this.value) openDaySheet(this.value); }); rsOn(ov, 'dsClose', closeModal);
  ov.querySelectorAll('[data-st]').forEach(function(e){ e.addEventListener('click', function(){ if(!vJobMay('v-bookings')) return; var o = lgBk(e.getAttribute('data-st')); closeModal(); if(o) openStayView(o); }); });
  var rows = []; [['Arriving', x.arrive], ['Leaving', x.leave], ['Staying tonight', x.night]].forEach(function(s){ s[1].forEach(function(b){ rows.push([tr(s[0]), b.roomName, b.guestName, lgPaxText(b), lgMealName(b.meals), b.diet || '']); }); }); x.acts.forEach(function(a){ rows.push([tr('Activity'), a.time || '', a.guestName, a.people + ' ' + tr('people'), lgActName(a), a.guide || '']); });
  rsOn(ov, 'dsPdf', function(){ lgPdf('Day sheet', vDayLabel(d), [['Date', d], ['Guests tonight', String(x.pax)], ['Breakfasts', String(x.breakfast)], ['Lunches', String(x.lunch)], ['Dinners', String(x.dinner)]], [], [{ label:'What', width:26, wrap:true }, { label:'Room or time', width:28, wrap:true }, { label:'Guest', width:36, wrap:true }, { label:'Guests', width:26, wrap:true }, { label:'Meals or activity', width:32, wrap:true }, { label:'Food needs or guide', width:34, wrap:true }], rows, [], 'day-sheet-' + d); });
  rsOn(ov, 'dsCopy', function(){ copyText(vShop() + ', ' + vDayLabel(d) + '\n' + tr('Guests tonight') + ': ' + x.pax + '\n' + tr('Breakfasts') + ': ' + x.breakfast + ', ' + tr('Lunches') + ': ' + x.lunch + ', ' + tr('Dinners') + ': ' + x.dinner + '\n\n' + rows.map(function(r){ return r.filter(Boolean).join(', '); }).join('\n'), tr('Copied')); });
}

/* ---- housekeeping ---- */
/* a room that needs cleaning while nobody was booked in it is written in the Activity log: a guest may have stayed without a booking */
function lgRoomNote(id, status){
  var r = vList('hosRooms').find(function(x){ return x.id === id; }); if(!r || status !== 'dirty' || r.status === 'dirty' || r.status === 'maintenance') return;
  var t = todayKey(), y = vAddDays(t, -1); if(vList('hosBookings').some(function(b){ return b.roomId === id && (b.status === 'in' || (b.status === 'out' && (b.checkOut >= y || (b.checkedOutAt && todayKey(new Date(b.checkedOutAt)) >= y)))); })) return;
  logAudit('other', 'room', id, r.name + ' marked for cleaning, but nobody was booked in it', null, { roomEmpty:1 });
}
function openHouseSheet(){
  var t = todayKey(), inn = vList('hosBookings').filter(function(b){ return b.status === 'in'; }), arr = vList('hosBookings').filter(function(b){ return b.status === 'reserved' && b.checkIn === t; }), staff = vStaffNames();
  var rooms = vRooms().map(function(r){ var s = inn.find(function(b){ return b.roomId === r.id; }), a = arr.find(function(b){ return b.roomId === r.id; }), dirty = r.status === 'dirty', serve = s && s.checkOut > t && s.checkIn < t && r.servedOn !== t; return { r:r, s:s, a:a, serve:serve, rank:r.status === 'maintenance' ? 6 : dirty && a ? 0 : dirty ? 1 : s && s.checkOut <= t ? 2 : serve ? 3 : r.status === 'clean' || !r.status ? 4 : 5 }; }).sort(function(x, y){ return x.rank - y.rank || String(x.r.name).localeCompare(String(y.r.name), undefined, { numeric:true }); });
  var n = function(f){ return rooms.filter(f).length; };
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Room cleaning') + '</h2></div>' + (rooms.length ? '<div class="stats">' + vStat('To clean', n(function(x){ return x.r.status === 'dirty'; })) + vStat('Daily service', n(function(x){ return x.serve; })) + vStat('Clean', n(function(x){ return !x.r.status || x.r.status === 'clean'; })) + vStat('Inspected', n(function(x){ return x.r.status === 'inspected'; })) + '</div><div class="rowlist">' + rooms.map(function(x){ var r = x.r, why = x.rank === 0 ? tr('Clean this first, a guest arrives today') : x.s ? (x.s.checkOut <= t ? tr('Guest leaves today') : tr('Guest is staying')) : x.a ? tr('A guest arrives today') : tr('Empty');
      return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub"' + (x.rank === 0 ? ' style="color:#F2C25A;"' : '') + '>' + why + '</div></div><div class="trail"><span class="rolebadge">' + tr(VH_STATUS[r.status || 'clean']) + '</span></div></div><div class="actions" style="margin:8px 0 0;flex-wrap:wrap;"><select data-hk="' + r.id + '" aria-label="' + esc(tr('Room status')) + '" style="flex:1 1 40%;min-width:0;padding:8px 8px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:inherit;font-size:13px;">' + vOpts(Object.keys(VH_STATUS).map(function(k){ return [k, tr(VH_STATUS[k])]; }), r.status || 'clean') + '</select><select data-hw="' + r.id + '" aria-label="' + esc(tr('Who cleans it')) + '" style="flex:1 1 40%;min-width:0;padding:8px 8px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:inherit;font-size:13px;">' + vOpts(staff, r.cleaner || '', 'Nobody chosen') + '</select>' + (x.serve ? '<button class="btn btn-ghost" type="button" data-hs="' + r.id + '" style="padding:6px 10px;">' + tr('Service done') + '</button>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Rooms appear here once reception adds them.') + '</div></div>') + '<div class="actions"><button class="btn btn-ghost btn-block" id="hkClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#hkClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-hk]').forEach(function(s){ s.addEventListener('change', function(){
    if(s.value === 'inspected' && isRestricted()){ var r = vRooms().find(function(x){ return x.id === s.getAttribute('data-hk'); }); s.value = r.status || 'clean'; toast(tr('A manager marks a room as inspected.')); return; }
    lgRoomNote(s.getAttribute('data-hk'), s.value);
    vPatch('hosRooms', s.getAttribute('data-hk'), { status:s.value, statusAt:new Date().toISOString(), statusBy:State.session ? State.session.name : '' }); syncNowSafe(); toast(tr('Room updated')); openHouseSheet(); }); });
  ov.querySelectorAll('[data-hw]').forEach(function(s){ s.addEventListener('change', function(){ vPatch('hosRooms', s.getAttribute('data-hw'), { cleaner:s.value }); syncNowSafe(); toast(tr('Saved')); }); });
  ov.querySelectorAll('[data-hs]').forEach(function(s){ s.addEventListener('click', function(){ vPatch('hosRooms', s.getAttribute('data-hs'), { servedOn:todayKey() }); syncNowSafe(); openHouseSheet(); }); });
}

/* ---- activities: the lodge's own list, seats, guides, and the room bill ---- */
function lgActs(){ var a = lgCfg().acts; return a.length ? a : [{ id:'drive', name:'Game drive', price:0, seats:0 }]; }
function lgActName(a){ return a.actName || tr(VH_ACTS[a.kind] || a.kind || 'Activity'); }
function lgSeatsUsed(id, d, time, except){ return vSum(vList('hosActivities').filter(function(a){ return a.id !== except && a.kind === id && a.date === d && (a.time || '') === (time || '') && a.status !== 'cancelled'; }), function(a){ return a.people; }); }
function openActivitiesSheet(){
  var today = todayKey(), list = vList('hosActivities').filter(function(a){ return a.status === 'booked' && !(a.bookingId && a.date < today); }).sort(function(a, b){ return String(a.date + a.time).localeCompare(String(b.date + b.time)); });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Activities') + '</h2></div>' + (list.length ? '<div class="rowlist">' + list.map(function(a){ return '<button class="row" type="button" data-ac="' + a.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(lgActName(a)) + ', ' + esc(a.guestName) + '</div><div class="sub">' + esc(vDayLabel(a.date)) + ' ' + esc(a.time || '') + ', ' + a.people + ' ' + tr('people') + (a.guide ? ', ' + esc(a.guide) : '') + (a.bookingId ? ', ' + tr('on the room bill') : a.date < today ? ', ' + tr('not charged yet') : '') + '</div></div><div class="trail num"><b>' + fmtMoney(a.people * a.price) + '</b></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No activities booked') + '</div></div>') + '<div class="actions"><button class="btn btn-primary" id="acNew" type="button">' + tr('Book an activity') + '</button>' + (isManagerOrOwner() ? '<button class="btn btn-ghost" id="acList" type="button">' + tr('Your activities and prices') + '</button>' : '') + '<button class="btn btn-ghost" id="acClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#acClose').addEventListener('click', closeModal); ov.querySelector('#acNew').addEventListener('click', function(){ closeModal(); openActivityForm(); }); var al = ov.querySelector('#acList'); if(al) al.addEventListener('click', function(){ closeModal(); openLodgeSettings(); });
  ov.querySelectorAll('[data-ac]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openActivityView(vList('hosActivities').find(function(a){ return a.id === b.getAttribute('data-ac'); })); }); });
}
function openActivityForm(bk){
  var acts = lgActs(), stays = vList('hosBookings').filter(lgLive).sort(function(a, b){ return String(a.roomName).localeCompare(String(b.roomName)); }), t = todayKey(); bk = bk && bk.id ? bk : null;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Book an activity') + '</h2></div>' + vField('Activity', '<select id="afKind">' + vOpts(acts.map(function(k){ return [k.id, k.name]; }), acts[0].id) + '</select>') + (stays.length ? vField('Put it on a room bill', '<select id="afRoom">' + vOpts(stays.map(function(b){ return [b.id, b.roomName + ', ' + b.guestName]; }), bk ? bk.id : '', 'No, charge it on its own') + '</select>') : '') + vField('Guest name', '<input id="afGuest" value="' + esc(bk ? bk.guestName : '') + '">') + '<div class="field-row">' + vField('Date', '<input id="afDate" type="date" value="' + (bk && bk.checkIn > t ? bk.checkIn : t) + '">') + vField('Time', '<input id="afTime" type="time">') + '</div><div class="field-row">' + vField('People', '<input id="afPeople" type="number" inputmode="numeric" min="1" value="' + (bk ? lgPax(bk) : 2) + '">') + vField('Price per person (N$)', '<input id="afPrice" type="number" inputmode="decimal" step="0.01" value="' + (acts[0].price || '') + '">') + '</div>' + vField('Guide or driver', '<input id="afGuide" list="afGl" maxlength="60"><datalist id="afGl">' + vStaffNames().map(function(x){ return '<option value="' + esc(x[0]) + '">'; }).join('') + '</datalist>') + '<div id="afSeats" class="sub"></div><div id="afErr"></div><div class="actions"><button class="btn btn-primary" id="afSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="afBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  var $ = function(i){ return ov.querySelector('#' + i); }, act = function(){ return acts.find(function(k){ return k.id === $('afKind').value; }); };
  function seats(){ var a = act(), l = a.seats ? a.seats - lgSeatsUsed(a.id, $('afDate').value, $('afTime').value) : null; $('afSeats').textContent = l == null ? '' : Math.max(0, l) + ' ' + tr('seats left at that time'); return l; }
  $('afKind').addEventListener('change', function(){ $('afPrice').value = act().price || ''; seats(); }); ['afDate', 'afTime'].forEach(function(i){ $(i).addEventListener('change', seats); }); if($('afRoom')) $('afRoom').addEventListener('change', function(){ var b = lgBk(this.value); if(b){ $('afGuest').value = b.guestName; $('afPeople').value = lgPax(b); } }); seats();
  $('afBack').addEventListener('click', function(){ closeModal(); if(bk) openStayView(bk); else openActivitiesSheet(); });
  $('afSave').addEventListener('click', function(){
    var g = $('afGuest').value.trim(), d = $('afDate').value, n = parseInt($('afPeople').value, 10), p = parseFloat($('afPrice').value), a = act(), l = seats(), room = $('afRoom') && $('afRoom').value ? lgBk($('afRoom').value) : null, bad = function(m){ $('afErr').innerHTML = '<div class="banner">' + esc(tr(m)) + '</div>'; };
    if(!g || !d || !(n > 0) || !isFinite(p) || p < 0) return bad('Enter the guest, date, number of people and price.'); if(l != null && n > l) return bad('There are not enough seats at that time.'); if(!uiOnce('actsave', 900)) return;
    var id = uid('ac'), doc = { kind:a.id, actName:a.name, guestName:g, date:d, time:$('afTime').value, people:n, price:mRound2(p), guide:$('afGuide').value.trim(), status:'booked', createdAt:new Date().toISOString() };
    if(room){ doc.bookingId = room.id; doc.tabId = lgPostTab(room, a.name + ', ' + vDayLabel(d), [{ productId:'activity:' + a.id, name:a.name, unitPrice:doc.price, cost:0, qty:n }]); }
    vSave('hosActivities', id, doc); logAudit('create', 'activity', id, a.name + ' for ' + g + ', ' + n + ' x ' + fmtMoney(p)); syncNowSafe(); closeModal(); if(bk) openStayView(lgBk(bk.id)); else openActivitiesSheet();
  });
}
function openActivityView(a){
  var on = a.bookingId && lgBk(a.bookingId), ov = openSheet('<div class="sheet-head"><h2>' + esc(lgActName(a)) + '</h2></div><div class="banner" style="display:block;">' + esc(a.guestName) + ', ' + esc(vDayLabel(a.date)) + ' ' + esc(a.time || '') + ', ' + a.people + ' x ' + fmtMoney(a.price) + ' = ' + fmtMoney(a.people * a.price) + (a.guide ? '<br>' + esc(a.guide) : '') + (on ? '<br>' + tr('On the room bill of') + ' ' + esc(on.roomName) : '') + '</div><div class="actions" style="flex-wrap:wrap;">' + (on ? '' : '<button class="btn btn-primary" id="avCharge" type="button">' + tr('Charge') + '</button>') + '<button class="btn btn-danger" id="avCancel" type="button">' + tr('Cancel this booking') + '</button><button class="btn btn-ghost" id="avBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  ov.querySelector('#avBack').addEventListener('click', function(){ closeModal(); openActivitiesSheet(); });
  ov.querySelector('#avCancel').addEventListener('click', function(){ var tb = a.tabId && vList('hosTabs').find(function(x){ return x.id === a.tabId; }); if(tb && tb.status === 'closed'){ toast(tr('This was already charged. Refund it from the receipt.')); return; } if(tb) vPatch('hosTabs', a.tabId, { status:'cancelled' }); vPatch('hosActivities', a.id, { status:'cancelled' }); logAudit('update', 'activity', a.id, 'Cancelled activity for ' + a.guestName); syncNowSafe(); closeModal(); openActivitiesSheet(); });
  var ch = ov.querySelector('#avCharge'); if(ch) ch.addEventListener('click', function(){ if(!vCartIsFree()) return; vCartAdd({ productId:'activity:' + a.kind, name:lgActName(a) + ', ' + a.guestName, unitPrice:a.price, qty:a.people, activityId:a.id }); vOpenCharge(); });
}

/* ---- rates and lodge settings ---- */
function openLodgeSettings(){
  if(!isManagerOrOwner()){ toast(tr('That page is for owners and managers.')); return; } var c = lgCfg(), sign = function(n){ n = lgNum(n); return (n > 0 ? '+' : '') + n + '%'; };
  var list = function(items, k, f){ return items.length ? '<div class="rowlist">' + items.map(function(x){ var p = f(x); return '<button class="row" type="button" data-' + k + '="' + x.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(p[0]) + '</div><div class="sub">' + esc(p[1]) + '</div></div><div class="trail num">' + esc(p[2]) + '</div></button>'; }).join('') + '</div>' : ''; };
  var ov = openSheet(rsHead('Rates and lodge settings') + '<div class="section-title">' + tr('Seasons') + '</div>' + rsNote('A season changes every room price between two dates, for example 20 percent more in July.') + list(c.seasons, 'ls', function(s){ return [s.name, s.from + ' ' + tr('to') + ' ' + s.to, sign(s.pct)]; }) + rsBar(rsBtn('lsNew', 'Add a season')) + '<div class="section-title">' + tr('Special rates') + '</div>' + rsNote('For example Namibian residents at 80 percent of the price, a tour operator rate, or dinner, bed and breakfast with an amount added for each person.') + list(c.plans, 'lp', function(p){ return [p.name, lgMealName(p.meals), (p.pct == null ? 100 : p.pct) + '%' + (lgNum(p.add) ? ' + ' + fmtMoney(p.add) : '')]; }) + rsBar(rsBtn('lpNew', 'Add a special rate')) +
    '<div class="section-title">' + tr('Your activities and prices') + '</div>' + list(c.acts, 'la', function(a){ return [a.name, a.seats ? a.seats + ' ' + tr('seats each time') : tr('No limit on seats'), fmtMoney(a.price)]; }) + rsBar(rsBtn('laNew', 'Add an activity')) + '<div class="section-title">' + tr('For every booking') + '</div><div class="field-row">' + vField('Children pay (percent of an adult)', '<input id="lgCh" type="number" inputmode="decimal" min="0" max="100" value="' + c.childPct + '">') + vField('One person alone pays extra (percent)', '<input id="lgSi" type="number" inputmode="decimal" min="0" value="' + c.singlePct + '">') + '</div>' + rsNote('These two are used for rooms priced per person. The part children pay is also used for the amount per person of a special rate.') + '<div class="field-row">' + vField('Check in from', '<input id="lgIn" type="time" value="' + esc(c.inTime) + '">') + vField('Check out before', '<input id="lgOut" type="time" value="' + esc(c.outTime) + '">') + '</div>' + vField('Bank details for guests', '<textarea id="lgBank" rows="3" maxlength="400">' + esc(c.bank) + '</textarea>') + vField('Booking and cancellation terms', '<textarea id="lgTerms" rows="3" maxlength="600">' + esc(c.terms) + '</textarea>') + vField('Tourism levy (percent of room fees)', '<input id="lgLevy" type="number" inputmode="decimal" step="0.01" min="0" value="' + c.levyPct + '">') + rsBar(rsBtn('lgSave', 'Save', 'btn-primary') + rsBtn('lgClose', 'Close')));
  var item = function(kind, title, fields, x){   // one small form for a season, a rate or an activity
    closeModal(); var o = openSheet(rsHead(title) + fields.map(function(f){ return vField(f[1], f[2] === 'meals' ? '<select id="li_' + f[0] + '">' + vOpts(LG_MEALS.map(function(m){ return [m[0], tr(m[1])]; }), x ? x[f[0]] || '' : '') + '</select>' : '<input id="li_' + f[0] + '" type="' + f[2] + '"' + (f[2] === 'number' ? ' inputmode="decimal" step="any"' : '') + ' value="' + esc(x && x[f[0]] != null ? x[f[0]] : f[3] == null ? '' : f[3]) + '">'); }).join('') + '<div id="liErr"></div>' + rsBar(rsBtn('liSave', 'Save', 'btn-primary') + (x ? rsBtn('liDel', 'Remove', 'btn-danger') : '') + rsBtn('liBack', 'Back')), { center:true });
    rsOn(o, 'liBack', rsGo(openLodgeSettings)); rsOn(o, 'liDel', function(){ var p = {}; p[kind] = lgCfg()[kind].filter(function(y){ return y.id !== x.id; }); lgSet(p); logAudit('delete', 'lodge', x.id, 'Removed ' + x.name); closeModal(); setTimeout(openLodgeSettings, 60); });
    rsOn(o, 'liSave', function(){
      var n = { id:x ? x.id : uid('lg') }; fields.forEach(function(f){ var v = o.querySelector('#li_' + f[0]).value; n[f[0]] = f[2] === 'number' ? lgNum(v) : String(v).trim(); }); if(!n.name) return rsErr(o, 'liErr', 'Enter a name.');
      if(kind === 'seasons'){ if(!n.from || !n.to || n.to < n.from) return rsErr(o, 'liErr', 'The last day must be on or after the first day.'); if(n.pct < -90) return rsErr(o, 'liErr', 'Check the percent.'); if(lgCfg().seasons.some(function(y){ return y.id !== n.id && y.from <= n.to && y.to >= n.from; })) return rsErr(o, 'liErr', 'These dates overlap another season.'); }
      if((n.price != null && n.price < 0) || (kind === 'plans' && (n.pct < 0 || n.add < 0)) || (n.seats != null && n.seats < 0)) return rsErr(o, 'liErr', 'Amounts cannot be less than zero.');
      var p = {}; p[kind] = lgCfg()[kind].filter(function(y){ return y.id !== n.id; }).concat([n]); if(kind === 'seasons') p.seasons.sort(function(a, b){ return a.from.localeCompare(b.from); }); lgSet(p); logAudit('update', 'lodge', n.id, 'Saved ' + n.name); toast(tr('Saved')); closeModal(); setTimeout(openLodgeSettings, 60);
    });
  };
  var FS = [['name', 'Name', 'text'], ['from', 'First day', 'date'], ['to', 'Last day', 'date'], ['pct', 'Change in percent (use a minus for less)', 'number', 0]], FP = [['name', 'Name', 'text'], ['pct', 'Percent of the normal room price', 'number', 100], ['add', 'Amount added per person per night (N$)', 'number', 0], ['meals', 'Meals', 'meals']], FA = [['name', 'Name', 'text'], ['price', 'Price per person (N$)', 'number', 0], ['seats', 'Seats each time (0 is no limit)', 'number', 0]];
  rsOn(ov, 'lsNew', function(){ item('seasons', 'Season', FS); }); rsOn(ov, 'lpNew', function(){ item('plans', 'Special rate', FP); }); rsOn(ov, 'laNew', function(){ item('acts', 'Activity', FA); });
  [['ls', 'seasons', 'Season', FS], ['lp', 'plans', 'Special rate', FP], ['la', 'acts', 'Activity', FA]].forEach(function(k){ ov.querySelectorAll('[data-' + k[0] + ']').forEach(function(e){ e.addEventListener('click', function(){ item(k[1], k[2], k[3], lgCfg()[k[1]].find(function(y){ return y.id === e.getAttribute('data-' + k[0]); })); }); }); });
  rsOn(ov, 'lgClose', closeModal); rsOn(ov, 'lgSave', function(){ var g = function(i){ return ov.querySelector('#' + i).value; }; lgSet({ childPct:Math.min(100, Math.max(0, lgNum(g('lgCh')))), singlePct:Math.max(0, lgNum(g('lgSi'))), inTime:g('lgIn') || '14:00', outTime:g('lgOut') || '10:00', bank:g('lgBank').trim(), terms:g('lgTerms').trim(), levyPct:Math.max(0, lgNum(g('lgLevy'))) }); logAudit('update', 'lodge', null, 'Saved the lodge settings'); toast(tr('Saved')); });
}

/* ---- lodge figures: occupancy, average rate, sources, countries and the levy ---- */
function lgFigures(from, to){   // both days included
  var rooms = vRooms().length, days = Math.round((new Date(to + 'T12:00:00') - new Date(from + 'T12:00:00')) / 86400000) + 1, o = { rooms:rooms, days:days, avail:rooms * days, sold:0, rev:0, bednights:0, arrivals:0, guests:0, src:{}, nat:{}, cancelled:0, noshow:0, stay:0, lead:0 }, end = vAddDays(to, 1);
  vList('hosBookings').forEach(function(b){
    if(b.status === 'cancelled'){ if(b.checkIn >= from && b.checkIn <= to){ if(b.noShow) o.noshow++; else o.cancelled++; } return; } if(lgIsHold(b) || b.checkIn >= end || b.checkOut <= from) return;
    var n = 0, r = 0; lgNightly(b).forEach(function(a, i){ var d = vAddDays(b.checkIn, i); if(d >= from && d <= to){ n++; r += a; } }); o.sold += n; o.rev += r; o.bednights += n * lgPax(b);
    var s = b.source || 'Other', k = b.nationality || (vClientsList().find(function(c){ return c.id === b.customerId; }) || {}).nationality || 'Not recorded'; s = o.src[s] || (o.src[s] = { n:0, r:0 }); s.n += n; s.r += r; k = o.nat[k] || (o.nat[k] = { g:0, n:0 }); k.n += n * lgPax(b);
    if(b.checkIn >= from && b.checkIn <= to){ o.arrivals++; o.guests += lgPax(b); k.g += lgPax(b); o.stay += vNights(b.checkIn, b.checkOut); }
  });
  o.rev = mRound2(o.rev); o.occ = o.avail ? o.sold / o.avail : 0; o.adr = o.sold ? mRound2(o.rev / o.sold) : 0; o.revpar = o.avail ? mRound2(o.rev / o.avail) : 0; o.stay = o.arrivals ? o.stay / o.arrivals : 0;
  o.fees = 0; (State.sales || []).forEach(function(s){ var d = todayKey(new Date(s.createdAt)); if(d >= from && d <= to) (s.items || []).forEach(function(i){ if(String(i.productId).indexOf('room:') === 0) o.fees += Number(i.lineTotal) || 0; }); }); o.fees = mRound2(o.fees); o.levy = mRound2(o.fees * lgNum(lgCfg().levyPct) / 100); return o;
}
function openLodgeReport(m){
  if(!isManagerOrOwner()){ toast(tr('That page is for owners and managers.')); return; } m = typeof m === 'string' && /^\d{4}-\d{2}$/.test(m) ? m : todayKey().slice(0, 7); var from = m + '-01', y = Number(m.slice(0, 4)), mo = Number(m.slice(5)), to = m + '-' + String(new Date(y, mo, 0).getDate()).padStart(2, '0'), f = lgFigures(from, to), t = todayKey(), nx = lgFigures(t, vAddDays(t, 29)), pct = function(x){ return Math.round(x * 1000) / 10 + '%'; }, py = lgFigures((y - 1) + m.slice(4) + '-01', (y - 1) + '-' + m.slice(5) + '-' + String(new Date(y - 1, mo, 0).getDate()).padStart(2, '0'));
  var src = Object.keys(f.src).sort(function(a, b){ return f.src[b].r - f.src[a].r; }), nat = Object.keys(f.nat).sort(function(a, b){ return f.nat[b].n - f.nat[a].n; });
  var ov = openSheet(rsHead('Occupancy and levy') + vField('Month', '<input id="lrM" type="month" value="' + m + '">') + '<div class="stats">' + vStat('Occupancy', pct(f.occ)) + vStat('Average rate per night', fmtMoney(f.adr)) + vStat('Earned per available room', fmtMoney(f.revpar)) + vStat('Room nights sold', f.sold + ' ' + tr('of') + ' ' + f.avail) + vStat('Room income on the books', fmtMoney(f.rev)) + vStat('Average stay', Math.round(f.stay * 10) / 10 + ' ' + tr('nights')) + vStat('Cancelled', f.cancelled) + vStat('Did not arrive', f.noshow) + '</div>' + (py.sold ? '<div class="sub">' + tr('Same month last year') + ': ' + pct(py.occ) + ', ' + fmtMoney(py.rev) + '</div>' : '') +
    '<div class="section-title">' + tr('Next 30 days') + '</div>' + '<div class="banner" style="display:block;">' + pct(nx.occ) + ' ' + tr('booked') + ', ' + nx.sold + ' ' + tr('room nights') + ', ' + fmtMoney(nx.rev) + '</div>' + '<div class="section-title">' + tr('Where bookings came from') + '</div>' + (src.length ? '<div class="rowlist">' + src.map(function(k){ return rsRow(tr(k), nightsTxt(f.src[k].n), fmtMoney(f.src[k].r)); }).join('') + '</div>' : rsNote('Nothing in this month.')) + '<div class="section-title">' + tr('Guests by country') + '</div>' + (nat.length ? '<div class="rowlist">' + nat.map(function(k){ return rsRow(tr(k), f.nat[k].g + ' ' + tr('guests arrived'), f.nat[k].n + ' ' + tr('bed nights')); }).join('') + '</div>' : rsNote('Nothing in this month.')) +
    '<div class="section-title">' + tr('Tourism levy') + '</div><div class="rowlist">' + rsRow(tr('Room fees charged this month'), tr('From your receipts, less refunds'), fmtMoney(f.fees)) + rsRow(tr('Estimated levy') + ' (' + lgCfg().levyPct + '%)', '', fmtMoney(f.levy)) + '</div>' + rsNote('This is an estimate to help you fill in the return. Confirm the rate, what counts as room fees and the dates with the Namibia Tourism Board.') + rsBar(rsBtn('lrPdf', 'Print or save', 'btn-primary') + rsBtn('lrClose', 'Close')));
  ov.querySelector('#lrM').addEventListener('change', function(){ if(this.value) openLodgeReport(this.value); }); rsOn(ov, 'lrClose', closeModal);
  rsOn(ov, 'lrPdf', function(){
    var rows = [['Occupancy', pct(f.occ)], ['Average rate per night', fmtMoney(f.adr)], ['Earned per available room', fmtMoney(f.revpar)], ['Room nights sold', f.sold + ' / ' + f.avail], ['Bed nights', String(f.bednights)], ['Guests arrived', String(f.guests)], ['Room income on the books', fmtMoney(f.rev)], ['Cancelled', String(f.cancelled)], ['Did not arrive', String(f.noshow)]].map(function(r){ return [tr(r[0]), r[1]]; }); src.forEach(function(k){ rows.push([tr('Source') + ': ' + tr(k), f.src[k].n + ' ' + tr('nights') + ', ' + fmtMoney(f.src[k].r)]); }); nat.forEach(function(k){ rows.push([tr('Country') + ': ' + tr(k), f.nat[k].g + ' ' + tr('guests') + ', ' + f.nat[k].n + ' ' + tr('bed nights')]); }); rows.push([tr('Room fees charged this month'), fmtMoney(f.fees)], [tr('Estimated levy') + ' (' + lgCfg().levyPct + '%)', fmtMoney(f.levy)]);
    lgPdf('Occupancy and levy report', m, [['Period', from + ' ' + tr('to') + ' ' + to], ['Rooms', String(f.rooms)], ['NTB number', State.settings.ntbNumber || '']], [tr('The levy is an estimate. Confirm it with the Namibia Tourism Board.')], [{ label:'Figure', width:110, wrap:true }, { label:'Value', width:72, align:'right' }], rows, [rows.length - 1], 'lodge-report-' + m, [['Figure', 'Value']].concat(rows).map(function(r){ return r.map(function(c){ return '"' + String(csvGuard(c)).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'));
  });
}
/* what reception must see on the dashboard */
function lgAlerts(){
  var t = todayKey(), all = vList('hosBookings'), a = [], add = function(l, txt){ if(l.length) a.push('<button class="row" type="button" data-vq="stay" data-id="' + l[0].id + '" style="width:100%;text-align:left;border-color:#F2C25A;"><div class="main"><div class="title">' + l.length + ' ' + tr(txt) + '</div><div class="sub">' + esc(l.slice(0, 3).map(function(b){ return b.guestName; }).join(', ')) + '</div></div><div class="trail">' + tr('Open') + '</div></button>'); };
  // two devices without internet can each give away the same room: say so where everyone looks first
  var live = all.filter(function(b){ return lgLive(b) && b.checkOut > t; }); add(live.filter(function(b){ return live.some(function(x){ return x !== b && x.roomId === b.roomId && x.checkIn < b.checkOut && x.checkOut > b.checkIn; }); }), 'bookings share a room on the same night. Move one of them');
  add(all.filter(function(b){ return lgIsHold(b) && b.holdUntil && b.holdUntil <= t; }), 'room holds end today or have ended'); add(all.filter(function(b){ return b.status === 'reserved' && !b.hold && b.checkIn < t; }), 'guests did not arrive on their day'); add(all.filter(function(b){ return b.status === 'in' && b.checkOut < t; }), 'guests should have left already');
  add(all.filter(function(b){ return b.status === 'cancelled' && lgHeld(b) > 0.004; }), 'cancelled bookings still have money to settle');
  var sp = vList('appointments').filter(function(x){ return (x.status === 'cancelled' || x.status === 'noshow') && lgHeld(lgSpa(x)) > 0.004; });
  if(sp.length) a.push('<button class="row" type="button" data-vq="appt" data-id="' + sp[0].id + '" style="width:100%;text-align:left;border-color:#F2C25A;"><div class="main"><div class="title">' + sp.length + ' ' + tr('spa bookings still have money to settle') + '</div><div class="sub">' + esc(sp.slice(0, 3).map(function(x){ return x.clientName; }).join(', ')) + '</div></div><div class="trail">' + tr('Open') + '</div></button>');
  var ca = calAlerts(); if(ca) a.unshift(ca);
  return a.length ? '<div class="section-title">' + tr('Needs your attention') + '</div><div class="rowlist">' + a.join('') + '</div>' : '';
}
(function(){ try{
  var dept = function(n){ return VH_DEPTS.find(function(x){ return x[0] === n; })[1]; };
  dept('Reception').unshift(['v-day', 'Day sheet', 'clipboard']); dept('Reception').push(['v-rates', 'Rates and lodge settings', 'invoice', 1]); dept('Management').push(['v-lrep', 'Occupancy and levy', 'chartbar', 1]);
  dept('Activities')[0][1] = 'Activities';
  VERT_MGR['v-rates'] = 1; VERT_MGR['v-lrep'] = 1; Object.assign(RS_NAV_PIC_ALIAS, { 'v-day':'v-tasks', 'v-find':'v-bookings', 'v-rates':'v-menu', 'v-lrep':'tab-reports' });
  var pages = { 'v-day':openDaySheet, 'v-find':openFindRoom, 'v-rates':openLodgeSettings, 'v-lrep':openLodgeReport }, base = vertDrawerAction;
  vertDrawerAction = function(key){ if(!pages[key]) return base(key); if(VERT_MGR[key] && !isManagerOrOwner()){ toast(tr('That page is for owners and managers.')); return true; } pages[key](); return true; };
  document.addEventListener('click', function(e){ var el = e.target && e.target.closest ? e.target.closest('[data-lgo]') : null; if(el){ e.preventDefault(); vertDrawerAction(el.getAttribute('data-lgo')); } });
}catch(e){ console.error(e); } })();

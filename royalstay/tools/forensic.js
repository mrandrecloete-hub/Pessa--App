/* ============================== FORENSICS AGENT ==============================
 * Asked by the owner on 2026-12-28: an agent on the risk management page with digital forensics skills that looks for theft, money
 * fraud, embezzlement and money laundering. It reads only the shop's own records on this device, needs no internet and no model, and
 * changes nothing. Only the owner sees it, because a manager can be the one a sign is about. Every finding shows its evidence, an
 * innocent explanation and the next step: a sign is never proof. */
var FRN = { days:90, group:'', last:null, sig:null }, FRN_CASH = 99999.99;      // the FIC cash threshold (Circular 3 of 2015: cash above N$99,999.99)
var FRN_GROUPS = [['theft', 'Theft', '#FF2D6F'], ['fraud', 'Fraud', '#FFC93C'], ['embez', 'Embezzlement', '#D94DFF'], ['laundry', 'Money laundering', '#00D4FF'], ['records', 'Changed records', '#14F0A6']];
/* id: [group, title, what was seen, innocent explanation, next step] */
var FRN_T = {
  less:['theft', 'Guest checked out for less than the bill', 'The bill of the stay was higher than what was charged. A night, a meal or a bar bill was taken off before the guest paid.', 'The guest did not use something, or a manager agreed to a lower amount.', 'Compare the receipt with the booking, and ask why the lines were taken off.'],
  room:['theft', 'Room had to be cleaned but nobody was booked', 'A room was marked for cleaning while no guest was booked in it. A guest may have paid cash without a booking.', 'The room was used by staff, shown to a visitor or cleaned after repairs.', 'Ask who used the room, and compare the linen and the gate book with the bookings.'],
  stay:['theft', 'Guest should have left but was not charged', 'The check out day has passed and the stay is still open, so no receipt was made.', 'The guest stayed longer, or reception forgot to check out.', 'Look at the room, then charge the stay or change the dates.'],
  nosh:['theft', 'Many bookings cancelled on or after the arrival day', 'The same person cancelled several bookings, or marked them as not arrived, on or after the day the guest was expected. The guest may have come and paid cash.', 'Plans of guests change, and some do not arrive.', 'Phone one or two of these guests and thank them for their stay.'],
  rate:['fraud', 'Room prices lowered by hand', 'The same person saved several bookings at least 15% below the normal price.', 'You agreed to a lower price, for example for a long stay.', 'Agree on special rates and set them under Rates and lodge settings, so nobody types a price.'],
  gave:['embez', 'Money given back on bookings again and again', 'The same person gave money back to several guests.', 'Guests cancelled, or paid too much.', 'Phone one or two of these guests and ask if they received the money.'],
  fast:['theft', 'Cash sales refunded within minutes', 'The same person sold for cash and refunded it within 10 minutes. This is how cash is taken after a customer has left.', 'A customer changed their mind, or the wrong item was scanned.', 'Compare the times with your camera, and check that the goods are back on the shelf.'],
  people:['theft', 'More than usual for one person', '', 'This person may simply serve the most customers.', 'Compare with the other staff and ask for the reasons.'],
  short:['theft', 'Till short again and again', 'The till of the same person was short on several closings.', 'Wrong change, or a float that was counted wrong.', 'Count the till together at the start and at the end of the next shifts.'],
  night:['theft', 'Records made when the lodge is normally quiet', 'Refunds, expenses or payments were saved between 22:00 and 05:00, when you hardly sell.', 'Someone did the paperwork late.', 'Ask who was on duty, and check the device and the login that was used.'],
  bill2:['fraud', 'Same supplier bill entered twice', 'Two bills from one supplier have the same number, or the same amount within 7 days.', 'A monthly bill with a fixed amount, or two equal deliveries.', 'Put both papers next to each other. Pay only one if they are the same.'],
  pay2:['fraud', 'Same supplier payment made twice', 'The same amount was paid to one supplier twice within 3 days.', 'Two real bills with the same amount.', 'Check your bank statement and ask the supplier for a statement.'],
  exp2:['fraud', 'Same expense entered twice', 'The same amount and category was saved twice within 3 days, or one slip number was used twice.', 'Two real costs that were equal, such as two taxi trips.', 'Ask for both slips.'],
  twin:['fraud', 'Suppliers that share details', 'Two suppliers, or a supplier and a staff member, share a phone number, bank details or VAT number. This is a sign of a supplier that does not exist.', 'One business with two names, or a supplier who also works for you.', 'Check the supplier with BIPA or visit them before you pay again.'],
  bank:['fraud', 'Paid soon after bank details changed', 'The bank details of a supplier were changed and money was paid within 14 days. Fraudsters send false letters with new bank details.', 'The supplier really changed banks.', 'Phone the supplier on the number you had before the change and confirm the account.'],
  digits:['fraud', 'Amounts do not look natural', 'The first digits of your expenses and supplier payments do not follow the usual pattern (Benford). Made up amounts often look like this.', 'Many fixed prices or equal monthly amounts give the same picture.', 'Look through the biggest expenses and ask for the slips. This is a weak sign on its own.'],
  over:['embez', 'Paid more than was billed', 'More was paid to this supplier than all its bills together, or it was paid without any bill.', 'The bills were not entered in RoyalStay, or a deposit was paid.', 'Ask the supplier for a statement and enter the missing bills.'],
  self:['embez', 'Refunds approved by the same person', 'This person made the refund and also approved it, so nobody else looked at it.', 'A manager was alone on duty.', 'Look at the receipts and phone one or two of the customers.'],
  ghost:['embez', 'Pay for someone who left no trace', 'Wages were worked out for a person who is not on the staff list, or who did not sign in, clock in or sell anything in that month.', 'Some staff, such as cleaners, never use RoyalStay.', 'Check that this person really works for you, and whose bank account is paid.'],
  jump:['embez', 'Pay jumped from one month to the next', 'The net pay of this person rose by more than 40% against the month before.', 'Overtime, a bonus, or the first full month.', 'Compare with the hours worked and the contract.'],
  slip:['embez', 'Round expenses with no slip', 'Several expenses of N$500 or more are round amounts with no slip number and no note.', 'The slip number was just not typed in.', 'Ask for the slips. Agree that no slip means no expense.'],
  late:['embez', 'Old dates typed in later', 'Supplier bills or payments were saved more than 30 days after the date written on them.', 'A pile of papers was entered late.', 'Compare them with the bank statement of that month.'],
  big:['laundry', 'Cash above the reporting limit', 'Cash above N$99,999.99 was received or paid in one go. Some businesses must report this to the Financial Intelligence Centre (FIC).', 'A normal large sale, for example a vehicle or building material.', 'Keep a copy of the ID and proof of where the money comes from. Ask your accountant or the FIC if you must report it.'],
  split:['laundry', 'Cash split into smaller amounts', 'Cash from one customer within 7 days adds up to more than N$99,999.99, while every payment was below it. This is called structuring.', 'A regular customer who buys a lot.', 'Ask what the money is for and where it comes from, and write down the answer.'],
  near:['laundry', 'Several cash amounts just below the limit', 'Several cash amounts between N$80,000 and N$99,999.99 came in within 7 days.', 'Stays or groups that cost about this much.', 'Look at who paid and at the stay or goods they paid for.'],
  noitem:['laundry', 'Cash sales without a product', 'A large part of your cash sales has no product from your stock. Dirty money is often mixed in as sales that never happened.', 'You sell services, or type prices in by hand.', 'Compare the cash banked with the goods and the work that was really delivered.'],
  spike:['laundry', 'Days with far more cash than normal', 'On these days the cash was more than 5 times a normal day.', 'Month end, a promotion or one big order.', 'Check the receipts of that day and the stock that went out.'],
  both:['laundry', 'Same person is customer and supplier', 'Money goes to and comes from the same person or business. Money that goes around in a circle can hide where it comes from.', 'Businesses often buy from each other.', 'Check that real goods moved both ways.'],
  gift:['laundry', 'Large vouchers bought with cash', 'Vouchers worth N$5,000 or more were bought with cash. Vouchers can move money without a name.', 'A company buying gifts for its staff.', 'Write down who bought them and ask for an ID.'],
  chain:['records', 'Activity log was changed', 'The Activity log is sealed entry by entry. Entries are missing or were changed.', 'A backup was restored, or a device was reset while offline.', 'Keep this device as it is. Make a backup and an evidence report before anything else is done.'],
  clock:['records', 'Clock of a device was turned back', 'A later entry carries an earlier time. Turning the clock back can hide when something was done.', 'The battery was flat, or the time was corrected.', 'Turn on automatic date and time on every device.'],
  gone:['records', 'Many money records deleted', 'One person deleted several money records.', 'Mistakes were being corrected.', 'Open the Activity log and read the reasons.'],
  edits:['records', 'Many expenses changed afterwards', 'One person changed several expenses after they were saved.', 'Categories or notes were corrected.', 'Compare the amounts with the slips.'],
  locks:['records', 'Many wrong passwords', 'Signing in was locked several times after wrong passwords or PINs. Someone may be guessing.', 'A person forgot the PIN.', 'Give that person a new PIN and ask what happened.']
};
function frnT(d){ var t = d ? new Date(d).getTime() : NaN; return isFinite(t) ? t : 0; }
function frnKey(v){ return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function frnPhone(v){ var d = String(v || '').replace(/\D/g, '').replace(/^264/, '').replace(/^0/, ''); return d.length >= 7 ? d : ''; }
function frnSum(l){ return l.reduce(function(a, e){ return a + Math.round((Number(e.amt) || 0) * 100); }, 0) / 100; }
function frnBy(list, key){ var m = {}; list.forEach(function(x){ var k = key(x); if(k) (m[k] = m[k] || []).push(x); }); return m; }
function frnEv(at, text, amt, sale){ return { at:at || '', text:String(text || ''), amt:amt == null ? null : mRound2(Number(amt) || 0), sale:sale || '' }; }

function frnRate(b){ return mRound2((b.nightly || []).reduce(function(a, v){ return a + (Number(v) || 0); }, 0)); }
function frnScan(days){
  if(!isOwner()) return { list:[], n:0, at:Date.now(), days:days };
  days = days || FRN.days;
  var src = [State.sales, State.expenses, State.supplierInvoices, State.supplierPayments, State.suppliers, State.payRuns, State.tillSessions, State.auditLog, State.customers, State.users, State.giftCards, State.clockLogs, State.depositLog, State.hosBookings];
  if(FRN.last && FRN.last.days === days && FRN.sig && src.every(function(x, i){ return FRN.sig[i] === x; }) && Date.now() - FRN.last.at < 600000) return FRN.last;
  var since = Date.now() - days * 86400000, out = [], D = 86400000;
  var inR = function(d){ return frnT(d) >= since; }, L = function(k){ return Array.isArray(State[k]) ? State[k] : []; };
  var owner = {}; L('users').forEach(function(u){ if(u.role === 'owner') owner[u.name] = 1; });
  var sup = {}; L('suppliers').forEach(function(s){ sup[s.id] = s; }); var sN = function(id){ return (sup[id] && sup[id].name) || tr('Supplier'); };
  function add(id, who, level, ev, sub){
    if(!ev.length) return; ev.sort(function(a, b){ return frnT(b.at) - frnT(a.at); });
    out.push({ id:id, key:id + '|' + (sub || frnKey(who) || 'shop'), group:FRN_T[id][0], who:who || '', level:level, ev:ev, amt:frnSum(ev) });
  }
  var all = L('sales'), byId = {}, sales = [], refs2 = [];
  all.forEach(function(s){ byId[s.id] = s; if(!inR(s.createdAt)) return; if(s.refundOf) refs2.push(s); else sales.push(s); });
  var cashOf = function(s){ return salePayParts(s).reduce(function(a, p){ return p.method === 'cash' ? a + (Number(p.amount) || 0) : a; }, 0); };
  var rn = function(s){ return s.bk ? tr('Booking') + ' ' + s.bk : tr('Receipt') + ' ' + (s.receiptNo || String(s.id).slice(-6)); };

  /* ---- the lodge ---- */
  var bk = L('hosBookings'), today = todayKey(), g;
  var bn = function(b){ return b.guestName + ', ' + b.roomName + ', ' + b.checkIn + ' ' + tr('to') + ' ' + b.checkOut; };
  g = frnBy(bk.filter(function(b){ return b.status === 'out' && inR(b.checkedOutAt) && Number(b.billShort) >= 1 && !owner[b.checkedOutBy]; }), function(b){ return b.checkedOutBy || tr('No name saved'); });
  Object.keys(g).forEach(function(n){ var l = g[n].map(function(b){ return frnEv(b.checkedOutAt, bn(b), b.billShort); }); add('less', n, l.length >= 3 || frnSum(l) >= 2000 ? 'high' : 'med', l); });
  add('room', '', 'high', L('auditLog').filter(function(a){ return a.roomEmpty && inR(a.createdAt); }).map(function(a){ return frnEv(a.createdAt, a.summary + ', ' + a.userName); }));
  add('stay', '', 'med', bk.filter(function(b){ return b.status === 'in' && b.checkOut < today && inR(b.checkOut); }).map(function(b){ return frnEv(b.checkOut, bn(b), stayFolio(b).due); }));
  g = frnBy(L('auditLog').filter(function(a){ if(a.entityType !== 'booking' || !inR(a.createdAt) || owner[a.userName] || !/^(Guest did not arrive: |Cancelled booking for )/.test(a.summary || '')) return false; var b = bk.find(function(x){ return x.id === a.entityId; }); return b && b.status === 'cancelled' && todayKey(new Date(a.createdAt)) >= b.checkIn; }), function(a){ return a.userName; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('nosh', n, g[n].length >= 6 ? 'high' : 'med', g[n].map(function(a){ return frnEv(a.createdAt, a.summary + ', ' + bk.find(function(x){ return x.id === a.entityId; }).roomName); })); });
  g = frnBy(bk.filter(function(b){ return b.rateManual && Number(b.normalTotal) > 0 && b.status !== 'cancelled' && inR(b.rateAt || b.createdAt) && !owner[b.rateBy] && frnRate(b) <= b.normalTotal * 0.85; }), function(b){ return b.rateBy; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('rate', n, g[n].length >= 8 ? 'high' : 'med', g[n].map(function(b){ return frnEv(b.rateAt || b.createdAt, bn(b) + ', ' + tr('normal price') + ' ' + fmtMoney(b.normalTotal) + ', ' + tr('saved at') + ' ' + fmtMoney(frnRate(b)), b.normalTotal - frnRate(b)); })); });
  var bp = []; bk.concat(L('appointments').map(function(a){ return Object.assign(lgSpa(a), { roomName:tr('Spa'), checkIn:a.date, checkOut:a.date }); })).forEach(function(b){ lgPays(b).forEach(function(p){ if(p.method !== 'moved' && inR(p.at)) bp.push({ b:b, p:p }); }); });
  g = frnBy(bp.filter(function(x){ return x.p.amount < 0 && !owner[x.p.by]; }), function(x){ return x.p.by; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('gave', n, g[n].length >= 6 ? 'high' : 'med', g[n].map(function(x){ return frnEv(x.p.at, bn(x.b) + (x.p.approvedBy ? ', ' + tr('approved by') + ' ' + x.p.approvedBy : ''), -x.p.amount); })); });

  /* ---- theft ---- */
  g = frnBy(refs2.filter(function(r){ var o = byId[r.refundOf]; return o && o.cashierName && o.cashierName === r.cashierName && !owner[r.cashierName] && cashOf(o) > 0 && frnT(r.createdAt) - frnT(o.createdAt) >= 0 && frnT(r.createdAt) - frnT(o.createdAt) <= 600000; }), function(r){ return r.cashierName; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('fast', n, g[n].length >= 6 ? 'high' : 'med', g[n].map(function(r){ return frnEv(r.createdAt, rn(byId[r.refundOf]) + (r.reason ? ', ' + r.reason : ''), Math.abs(r.total), r.refundOf); })); });
  tillPeopleFlags(Math.min(30, days)).forEach(function(f){ var p = f.key.split('|'); out.push({ id:'people', key:'people|' + p[0] + frnKey(p[1]), group:'theft', who:p[1], level:f.level, ev:[frnEv('', f.title.slice(p[1].length + 2) + '. ' + f.body)], amt:0, n:Number(p[2]) || 1 }); });
  g = frnBy(L('tillSessions').filter(function(t){ return t.status === 'closed' && inR(t.closedAt) && Number(t.variance) <= -5 && !owner[t.cashierName]; }), function(t){ return t.cashierName; });
  Object.keys(g).forEach(function(n){ var tot = -frnSum(g[n].map(function(t){ return { amt:t.variance }; })); if(g[n].length >= 3) add('short', n, g[n].length >= 6 || tot >= 500 ? 'high' : 'med', g[n].map(function(t){ return frnEv(t.closedAt, tr('Till closed short') + (t.varianceNote ? ', ' + t.varianceNote : ''), Math.abs(t.variance)); })); });
  var hrs = new Array(24).fill(0); sales.forEach(function(s){ hrs[new Date(s.createdAt).getHours()]++; });
  var quiet = function(d){ var h = new Date(d).getHours(); return (h >= 22 || h < 5) && sales.length >= 100 && hrs[h] / sales.length < 0.01; };
  var nt = refs2.filter(function(r){ return quiet(r.createdAt); }).map(function(r){ return frnEv(r.createdAt, tr('Refund') + ', ' + (r.cashierName || ''), Math.abs(r.total), r.refundOf); })
    .concat(L('auditLog').filter(function(a){ return inR(a.createdAt) && quiet(a.createdAt) && !owner[a.userName] && a.userName !== 'System' && /^(expense|supplierPayment|supplierInvoice|removal)$/.test(a.entityType); }).map(function(a){ return frnEv(a.createdAt, a.summary + ', ' + a.userName); }));
  if(nt.length >= 3) add('night', '', 'med', nt);

  /* ---- fraud ---- */
  var bills = L('supplierInvoices'), pays = L('supplierPayments'), pairs = function(list, date, within, same){      // every record that has a twin
    var hit = {}; list.forEach(function(a, i){ for(var j = i + 1; j < list.length; j++) if(same(a, list[j]) && Math.abs(frnT(date(a)) - frnT(date(list[j]))) <= within * D) hit[i] = hit[j] = 1; }); return Object.keys(hit).map(function(i){ return list[i]; });
  };
  var dt = function(x){ return x.date || x.createdAt; };
  g = frnBy(bills.filter(function(b){ return inR(dt(b)) || inR(b.createdAt); }), function(b){ return b.supplierId; });
  Object.keys(g).forEach(function(k){
    var num = pairs(g[k], dt, 400, function(a, b){ return frnKey(a.number) && frnKey(a.number) === frnKey(b.number); }), am = pairs(g[k], dt, 7, function(a, b){ return Number(a.amount) === Number(b.amount) && !(frnKey(a.number) && frnKey(b.number)) && !(a.repeat === 'monthly' || b.repeat === 'monthly'); });
    var l = num.concat(am.filter(function(x){ return num.indexOf(x) < 0; }));
    add('bill2', sN(k), num.length ? 'high' : 'med', l.map(function(b){ return frnEv(dt(b), tr('Bill') + ' ' + (b.number || tr('without a number')), b.amount); }), k);
  });
  g = frnBy(pays.filter(function(p){ return inR(dt(p)); }), function(p){ return p.supplierId; });
  Object.keys(g).forEach(function(k){ var l = pairs(g[k], dt, 3, function(a, b){ return Number(a.amount) === Number(b.amount) && !(frnKey(a.ref) && frnKey(b.ref) && frnKey(a.ref) !== frnKey(b.ref)); }); add('pay2', sN(k), 'high', l.map(function(p){ return frnEv(dt(p), tr(p.method || 'Payment') + (p.ref ? ' ' + p.ref : ''), p.amount); }), k); });
  var ex = L('expenses').filter(function(e){ return inR(e.createdAt); });
  g = frnBy(ex, function(e){ return Number(e.amount) + '|' + (e.category || ''); }); var twinE = [];
  Object.keys(g).forEach(function(k){ if(g[k].length > 1) twinE = twinE.concat(pairs(g[k], function(e){ return e.createdAt; }, 3, function(a, b){ return !(frnKey(a.ref) && frnKey(b.ref) && frnKey(a.ref) !== frnKey(b.ref)) && !(frnKey(a.note) && frnKey(b.note) && frnKey(a.note) !== frnKey(b.note)); })); });
  g = frnBy(ex.filter(function(e){ return frnKey(e.ref).length >= 3; }), function(e){ return frnKey(e.ref); });
  Object.keys(g).forEach(function(k){ if(g[k].length > 1) g[k].forEach(function(e){ if(twinE.indexOf(e) < 0) twinE.push(e); }); });
  add('exp2', '', twinE.length >= 6 ? 'high' : 'med', twinE.map(function(e){ return frnEv(e.createdAt, tr(e.category || 'Other') + (e.note ? ', ' + e.note : '') + (e.ref ? ', ' + e.ref : ''), e.amount); }));
  var who = [];
  L('suppliers').forEach(function(s){ [['p', frnPhone(s.phone), 'phone'], ['b', frnKey(s.bank).length >= 6 ? frnKey(s.bank) : '', 'bank details'], ['v', frnKey(s.vatNo).length >= 5 ? frnKey(s.vatNo) : '', 'VAT number']].forEach(function(x){ if(x[1]) who.push({ k:x[0] + x[1], w:x[2], n:s.name, sup:1, id:s.id }); }); });
  L('users').forEach(function(u){ var p = frnPhone(u.phone || (u.hr && u.hr.phone)); if(p) who.push({ k:'p' + p, w:'phone', n:u.name, id:u.id }); });
  g = frnBy(who, function(x){ return x.k; });
  Object.keys(g).forEach(function(k){
    var l = g[k]; if(l.length < 2 || !l.some(function(x){ return x.sup; })) return; var names = l.map(function(x){ return x.n; }), ids = {}; l.forEach(function(x){ ids[x.id] = 1; });
    var paid = pays.filter(function(p){ return ids[p.supplierId] && inR(dt(p)); }).map(function(p){ return frnEv(dt(p), tr('Paid to') + ' ' + sN(p.supplierId), p.amount); });
    add('twin', names.join(' + '), l.some(function(x){ return !x.sup; }) || paid.length ? 'high' : 'med', [frnEv('', tr('Same') + ' ' + tr(l[0].w) + ': ' + names.join(', '))].concat(paid), k);
  });
  L('auditLog').forEach(function(a){
    if(!inR(a.createdAt) || a.entityType !== 'supplier' || !/^Bank details changed for /.test(a.summary || '')) return;
    var l = pays.filter(function(p){ var d = frnT(p.createdAt || p.date) - frnT(a.createdAt); return p.supplierId === a.entityId && d >= 0 && d <= 14 * D; });
    if(l.length) add('bank', sN(a.entityId), 'high', [frnEv(a.createdAt, tr('Bank details changed by') + ' ' + a.userName)].concat(l.map(function(p){ return frnEv(p.createdAt || p.date, tr('Paid to') + ' ' + sN(p.supplierId), p.amount); })), a.entityId);
  });
  var am2 = ex.filter(function(e){ return e.repeat !== 'monthly'; }).concat(pays.filter(function(p){ return inR(dt(p)); })).map(function(e){ return Number(e.amount) || 0; }).filter(function(v){ return v >= 10; });
  if(am2.length >= 300){
    var c = new Array(10).fill(0); am2.forEach(function(v){ c[Number(String(v)[0])]++; }); var chi = 0, top = [0, 0];
    for(var d1 = 1; d1 < 10; d1++){ var e1 = am2.length * Math.log(1 + 1 / d1) / Math.LN10; chi += Math.pow(c[d1] - e1, 2) / e1; if(c[d1] / e1 > top[1]) top = [d1, c[d1] / e1]; }
    if(chi > 26.12 && top[1] > 1.4) add('digits', '', 'med', [frnEv('', am2.length + ' ' + tr('amounts checked. Too many start with') + ' ' + top[0] + ': ' + c[top[0]] + ', ' + tr('expected about') + ' ' + Math.round(c[top[0]] / top[1]))]);      // chi square, 8 degrees of freedom, 0.1%
  }

  /* ---- embezzlement ---- */
  var paidAll = frnBy(pays, function(p){ return p.supplierId; }), billAll = frnBy(bills, function(b){ return b.supplierId; });
  Object.keys(paidAll).forEach(function(k){
    var l = paidAll[k]; if(!l.some(function(p){ return inR(dt(p)); })) return;
    var a = frnSum(l.map(function(p){ return { amt:p.amount }; })), b = frnSum((billAll[k] || []).map(function(x){ return { amt:x.amount }; })), gap = mRound2(a - b);
    if(gap < 100 || gap < a * 0.05) return;
    var lone = !billAll[k] && !(sup[k] && (sup[k].phone || sup[k].vatNo));
    add('over', sN(k), lone || gap >= 10000 ? 'high' : 'med', l.map(function(p){ return frnEv(dt(p), tr('Paid to') + ' ' + sN(k) + (p.ref ? ' ' + p.ref : ''), p.amount); }).concat([frnEv('', tr('Billed in total') + ': ' + fmtMoney(b) + ', ' + tr('paid in total') + ': ' + fmtMoney(a))]), k);
    out[out.length - 1].amt = gap;
  });
  g = frnBy(refs2.filter(function(r){ return r.approvedBy && r.approvedBy === r.cashierName && !owner[r.cashierName]; }), function(r){ return r.cashierName; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('self', n, g[n].length >= 8 ? 'high' : 'med', g[n].map(function(r){ return frnEv(r.createdAt, tr('Refund') + (r.reason ? ', ' + r.reason : ''), Math.abs(r.total), r.refundOf); })); });
  var runs = L('payRuns').slice().sort(function(a, b){ return String(a.month).localeCompare(String(b.month)); }), usr = {}; L('users').forEach(function(u){ usr[u.id] = u; });
  var gh = {}, jp = {};
  runs.forEach(function(r, i){
    var m0 = new Date(r.month + '-01T00:00:00').getTime(), m1 = new Date(new Date(m0).getFullYear(), new Date(m0).getMonth() + 1, 1).getTime(); if(!(m1 >= since)) return;
    (r.lines || []).forEach(function(l){
      if(!(l.net > 0)) return; var u = usr[l.userId], at = r.paidAt || r.updatedAt || r.createdAt, inM = function(d){ var t = frnT(d); return t >= m0 && t < m1; };
      if(!(u && u.role === 'owner')){
        var seen = u && (frnT(u.lastActiveAt) >= m0 || L('clockLogs').some(function(c){ return c.userId === l.userId && inM(c.inAt); }) || all.some(function(s){ return s.cashierId === l.userId && inM(s.createdAt); }) || L('auditLog').some(function(a){ return a.userId === l.userId && inM(a.createdAt); }));
        if(!seen) (gh[l.userId] = gh[l.userId] || { n:l.name, gone:!u || u.active === false, ev:[] }).ev.push(frnEv(at, payMonthLabel(r.month), l.net));
      }
      var p = i && (runs[i - 1].lines || []).find(function(x){ return x.userId === l.userId; });
      if(p && p.net > 0 && l.net > p.net * 1.4 && l.net - p.net >= 500) (jp[l.userId] = jp[l.userId] || { n:l.name, ev:[] }).ev.push(frnEv(at, payMonthLabel(r.month) + ': ' + fmtMoney(p.net) + ' → ' + fmtMoney(l.net), l.net - p.net));
    });
  });
  Object.keys(gh).forEach(function(k){ add('ghost', gh[k].n, gh[k].gone ? 'high' : 'med', gh[k].ev, k); });
  Object.keys(jp).forEach(function(k){ add('jump', jp[k].n, 'med', jp[k].ev, k); });
  var rs = ex.filter(function(e){ return Number(e.amount) >= 500 && Number(e.amount) % 100 === 0 && !frnKey(e.ref) && !frnKey(e.note) && e.repeat !== 'monthly'; });
  if(rs.length >= 5) add('slip', '', 'med', rs.map(function(e){ return frnEv(e.createdAt, tr(e.category || 'Other') + ', ' + tr(e.paidFrom || ''), e.amount); }));
  var lt = bills.map(function(b){ return [b, 'Bill']; }).concat(pays.map(function(p){ return [p, 'Payment']; })).filter(function(x){ return inR(x[0].createdAt) && x[0].date && frnT(x[0].createdAt) - frnT(x[0].date) > 31 * D; });
  if(lt.length >= 3) add('late', '', 'med', lt.map(function(x){ return frnEv(x[0].createdAt, tr(x[1]) + ', ' + sN(x[0].supplierId) + ', ' + tr('dated') + ' ' + x[0].date, x[0].amount); }));

  /* ---- money laundering ---- */
  var cash = sales.map(function(s){ return { s:s, t:frnT(s.createdAt), c:mRound2(cashOf(s)), who:s.customerId || frnKey(s.customerName || s.payerName) }; })
    .concat(bp.filter(function(x){ return x.p.method === 'cash' && x.p.amount > 0; }).map(function(x){ return { s:{ id:'', bk:lgRef(x.b), createdAt:x.p.at, customerId:x.b.customerId, customerName:x.b.guestName, items:[{ productId:'stay' }] }, t:frnT(x.p.at), c:mRound2(x.p.amount), who:x.b.customerId || frnKey(x.b.guestName) }; }))      // money for a stay that was paid in cash before check out
    .filter(function(x){ return x.c > 0; }).sort(function(a, b){ return a.t - b.t; });
  var cust = {}; L('customers').forEach(function(c){ cust[c.id] = c; });
  var cN = function(s){ return s.customerName || s.payerName || (cust[s.customerId] && cust[s.customerId].name) || tr('No name saved'); };
  var idNote = function(s){ return cust[s.customerId] && cust[s.customerId].idNumber ? '' : ', ' + tr('no ID on file'); };
  add('big', '', 'high', cash.filter(function(x){ return x.c > FRN_CASH; }).map(function(x){ return frnEv(x.s.createdAt, tr('Received') + ', ' + rn(x.s) + ', ' + cN(x.s) + idNote(x.s), x.c, x.s.id); })
    .concat(pays.filter(function(p){ return p.method === 'Cash' && inR(dt(p)) && Number(p.amount) > FRN_CASH; }).map(function(p){ return frnEv(dt(p), tr('Paid to') + ' ' + sN(p.supplierId), p.amount); }))
    .concat(ex.filter(function(e){ return /cash/i.test(e.paidFrom || '') && Number(e.amount) > FRN_CASH; }).map(function(e){ return frnEv(e.createdAt, tr('Paid') + ', ' + tr(e.category || 'Other'), e.amount); })));
  function windowMax(l, days2){ var best = [], i = 0, sum = 0; l.forEach(function(x, j){ sum += x.c; while(x.t - l[i].t > days2 * D) sum -= l[i++].c; if(sum > (best.sum || 0)){ best = l.slice(i, j + 1); best.sum = sum; } }); return best; }
  g = frnBy(cash.filter(function(x){ return x.c <= FRN_CASH; }), function(x){ return x.who; });
  Object.keys(g).forEach(function(k){ var w = windowMax(g[k], 7); if(w.length >= 2 && w.sum > FRN_CASH) add('split', cN(w[0].s), 'high', w.map(function(x){ return frnEv(x.s.createdAt, rn(x.s) + idNote(x.s), x.c, x.s.id); }), k); });
  var nr = cash.filter(function(x){ return x.c >= 80000 && x.c <= FRN_CASH && !out.some(function(o){ return o.id === 'split' && o.key === 'split|' + x.who; }); }), w7 = []; nr.forEach(function(x, i){ var l = nr.filter(function(y){ return y.t >= x.t && y.t - x.t <= 7 * D; }); if(l.length > w7.length) w7 = l; });
  if(w7.length >= 3) add('near', '', 'high', w7.map(function(x){ return frnEv(x.s.createdAt, rn(x.s) + ', ' + cN(x.s), x.c, x.s.id); }));
  var totC = cash.reduce(function(a, x){ return a + x.c; }, 0), ni = cash.filter(function(x){ return (x.s.items || []).length && x.s.items.every(function(i){ return !i.productId && !i.discount && !i.promo; }); }), nC = ni.reduce(function(a, x){ return a + x.c; }, 0);
  if(ni.length >= 5 && nC >= 5000 && nC / totC >= 0.25) add('noitem', '', nC / totC >= 0.6 ? 'high' : 'med', ni.map(function(x){ return frnEv(x.s.createdAt, rn(x.s) + ', ' + (x.s.items[0].name || ''), x.c, x.s.id); }));
  var day = {}; cash.forEach(function(x){ var k = new Date(x.t); k = k.getFullYear() + '-' + ('0' + (k.getMonth() + 1)).slice(-2) + '-' + ('0' + k.getDate()).slice(-2); (day[k] = day[k] || { c:0, n:0 }); day[k].c += x.c; day[k].n++; });
  var dk = Object.keys(day), srt = dk.map(function(k){ return day[k].c; }).sort(function(a, b){ return a - b; }), med = srt[Math.floor(srt.length / 2)] || 0;
  if(dk.length >= 14) add('spike', '', 'med', dk.filter(function(k){ return day[k].c > med * 5 && day[k].c >= 5000; }).map(function(k){ return frnEv(k, day[k].n + ' ' + tr('cash sales') + ', ' + tr('a normal day is about') + ' ' + fmtMoney(med), day[k].c); }));
  L('suppliers').forEach(function(s){
    var c = L('customers').find(function(x){ return (frnPhone(x.phone) && frnPhone(x.phone) === frnPhone(s.phone)) || (frnKey(s.name).length > 4 && frnKey(x.name) === frnKey(s.name)); }); if(!c) return;
    var inn = sales.filter(function(x){ return x.customerId === c.id; }).map(function(x){ return frnEv(x.createdAt, tr('Received') + ', ' + rn(x), x.total, x.id); }), ou = pays.filter(function(p){ return p.supplierId === s.id && inR(dt(p)); }).map(function(p){ return frnEv(dt(p), tr('Paid to') + ' ' + s.name, p.amount); });
    if(frnSum(inn) >= 1000 && frnSum(ou) >= 1000) add('both', s.name, 'med', inn.concat(ou), s.id);
  });
  add('gift', '', 'med', L('depositLog').filter(function(d){ return d.kind === 'gift' && d.type === 'sell' && d.method === 'cash' && inR(d.createdAt) && Number(d.amount) >= 5000; }).map(function(d){ return frnEv(d.createdAt, (d.no || '') + ', ' + (d.name || tr('No name saved')), d.amount); }));

  /* ---- the records themselves ---- */
  var au = L('auditLog'), v = null; try{ v = auditVerify(); }catch(e){}
  if(v && v.problems.length) add('chain', '', 'high', v.problems.slice(0, 50).map(function(p){ return frnEv('', p); }));
  g = frnBy(au.filter(function(a){ return a.seq && a.dev; }), function(a){ return a.dev; }); var ck = [];
  Object.keys(g).forEach(function(k){ var l = g[k].sort(function(a, b){ return a.seq - b.seq; }); for(var i = 1; i < l.length; i++) if(l[i].seq === l[i - 1].seq + 1 && frnT(l[i - 1].createdAt) - frnT(l[i].createdAt) > 3600000 && inR(l[i].createdAt)) ck.push(frnEv(l[i].createdAt, l[i].summary + ' (' + l[i].userName + '), ' + tr('saved after') + ' ' + frnDate(l[i - 1].createdAt))); });
  add('clock', '', 'med', ck);
  g = frnBy(au.filter(function(a){ return a.action === 'delete' && a.entityType === 'removal' && inR(a.createdAt) && /expense|payment|invoice|sale|till|pay run|voucher|deposit/i.test(a.summary || ''); }), function(a){ return a.userName; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 3) add('gone', n, g[n].length >= 8 ? 'high' : 'med', g[n].map(function(a){ return frnEv(a.createdAt, a.summary); })); });
  g = frnBy(au.filter(function(a){ return a.action === 'update' && a.entityType === 'expense' && inR(a.createdAt) && !owner[a.userName]; }), function(a){ return a.userName; });
  Object.keys(g).forEach(function(n){ if(g[n].length >= 5) add('edits', n, 'med', g[n].map(function(a){ return frnEv(a.createdAt, a.summary); })); });
  var lk = au.filter(function(a){ return inR(a.createdAt) && /^Sign in locked for /.test(a.summary || ''); }); if(lk.length >= 3) add('locks', '', lk.length >= 8 ? 'high' : 'med', lk.map(function(a){ return frnEv(a.createdAt, a.summary); }));

  var cs = (State.settings || {}).frnCases || {};
  out.forEach(function(f){ f.n = f.n || f.ev.length; var c2 = cs[f.key]; f.review = c2 || null; f.st = !c2 ? 'new' : c2.st === 'case' ? 'case' : f.n > c2.n ? 'new' : 'ok'; });
  var ord = { high:0, med:1 }; out.sort(function(a, b){ return ord[a.level] - ord[b.level] || b.amt - a.amt; });
  FRN.sig = src; FRN.last = { list:out, days:days, at:Date.now(), n:sales.length + refs2.length + ex.length + bills.length + pays.length + runs.length + au.length };
  return FRN.last;
}
function frnOpen(days){ return frnScan(days).list.filter(function(f){ return f.st !== 'ok'; }); }
function frnTitle(f){ return tr(FRN_T[f.id][1]) + (f.who ? ': ' + f.who : ''); }
/* what the agent says to the assistant */
var FRN_WORDS = [['theft', /\b(theft|thie(?:f|ves)|steal(?:s|ing)?|stole|stolen|diefstal|steel|gesteel|diebstahl|stiehlt|gestohlen)\b/i], ['fraud', /\b(fraud\w*|scam\w*|fake (?:bills?|invoices?|suppliers?)|ghost suppliers?|bedrog|betrug)\b/i], ['embez', /\b(embezzl\w*|ghost (?:workers?|employees?|staff)|verduistering|unterschlag\w*|veruntreu\w*)\b/i], ['laundry', /(\blaund(?:er\w*|ry)\b.*\bmoney\b|\bmoney\b.*\blaund\w*|\blaundering\b|\bdirty money\b|geldwassery|geldw\u00e4sche)/i]];
function frnAnswer(text){
  var q = String(text || '').trim(), hit = FRN_WORDS.filter(function(w){ return w[1].test(q); }), whole = /\bforensi\w*/i.test(q);
  if(!hit.length && !whole) return null;
  if(!whole && !/\?\s*$/.test(q) && !/^(?:(?:hey|hi|assistant|royalstay|please|ok)[\s,]+)*(?:is|are|was|were|has|have|did|do|does|any|anyone|anybody|someone|somebody|who|check|scan|find|look|search|show|detect|see|investigate|tell|kyk|soek|wie|iemand|steel|gibt|hat|stiehlt|jemand|pr\u00fcfe?|suche?|zeige?)\b/i.test(q)) return null;      // "3 milk were stolen" is a write off, not a question
  if(/\b(?:some(?:one|body)|they|he|she|iemand|jemand)\b.{0,20}\b(?:stole|steel|gesteel|gestohlen)\b.*\d/i.test(q)) return null;
  if(/^(?:what (?:is|are|does)|how (?:do|can|to|should)|why|explain|teach|wat is|was ist)\b/i.test(q) || /\b(record|write off|wastage|add|sell|email|message|remind)\b/i.test(q)) return null;      // a question about the word, or another job
  if(!isOwner()) return { text:tr('Only the owner can see this.') };
  if(whole && /\b(open|show|go to|take me|maak|\u00f6ffne)\b/i.test(q)) return { text:tr('Opening') + ' ' + tr('Forensics') + '.', go:'forensic', open:true };
  var u = agentFindUser(q), gs = hit.map(function(h){ return h[0]; }), l = frnOpen().filter(function(f){ return u ? frnKey(f.who).indexOf(frnKey(u.name)) > -1 : (!gs.length || gs.indexOf(f.group) > -1 || (f.group === 'records' && gs.indexOf('fraud') > -1)); });
  if(!l.length) return { text:(u ? u.name + ': ' : '') + tr('No sign of this in your records of the last') + ' ' + FRN.days + ' ' + tr('days') + '.', lines:[tr('RoyalStay sees only what was recorded. A sale that was never rung up leaves no trace, so count stock and check the rooms often.')] };
  return { text:tr('Worth checking. These are signs, not proof') + ':', lines:l.slice(0, 6).map(function(f){ return frnTitle(f) + (f.amt ? ', ' + fmtMoney(f.amt) : '') + '.'; }), label:'Show me the evidence', go:'forensic' };
}

/* ---- what the agent makes of it: which sign first, who is in more than one, what is new ---- */
function frnNames(f){ return f.who ? f.who.split(' + ') : []; }
function frnThink(R){
  var open = R.list.filter(function(f){ return f.st !== 'ok'; }), link = {}, seen = frnSeen();
  open.forEach(function(f){ frnNames(f).forEach(function(n){ var k = frnKey(n); (link[k] = link[k] || { n:n, l:[] }).l.push(f); }); });
  open.forEach(function(f){
    var last = f.ev.reduce(function(a, e){ return Math.max(a, frnT(e.at)); }, 0), more = frnNames(f).reduce(function(a, n){ return Math.max(a, link[frnKey(n)].l.length); }, 0);
    f.fresh = !!seen && !(seen[f.key] >= f.n);      // on the first visit nothing is called new f.links = more;
    f.score = (f.level === 'high' ? 50 : 20) + Math.min(25, Math.log(1 + (f.amt || 0)) / Math.LN10 * 5) + Math.min(20, Math.max(0, more - 1) * 7) + (last && Date.now() - last < 14 * 86400000 ? 8 : 0) + (f.st === 'case' ? 5 : 0);
  });
  open.sort(function(a, b){ return b.score - a.score; });
  var who = Object.keys(link).map(function(k){ return link[k]; }).filter(function(x){ return x.l.length > 1; }).sort(function(a, b){ return b.l.length - a.l.length; }).slice(0, 6);
  return { open:open, who:who, first:open.filter(function(f){ return f.level === 'high'; }).length, fresh:open.filter(function(f){ return f.fresh; }).length };
}
function frnSeenKey(){ return 'pesa_frn_seen_' + WS.id + '_' + (State.session ? State.session.userId : ''); }
function frnSeen(){ try{ return JSON.parse(localStorage.getItem(frnSeenKey()) || 'null'); }catch(e){ return null; } }
function frnMarkSeen(list){ var m = {}; list.forEach(function(f){ m[f.key] = f.n; }); try{ localStorage.setItem(frnSeenKey(), JSON.stringify(m)); }catch(e){} }
/* the page where the owner can check each sign */
var FRN_GO = { less:'v-bookings', room:'v-house', stay:'v-bookings', nosh:'v-bookings', rate:'v-bookings', gave:'v-bookings', bill2:'suppliers', pay2:'suppliers', twin:'suppliers', bank:'suppliers', over:'suppliers', late:'suppliers', both:'suppliers', exp2:'tab-expenses', slip:'tab-expenses', edits:'tab-expenses', digits:'tab-expenses', short:'tab-till', people:'audit', night:'audit', chain:'audit', clock:'audit', gone:'audit', locks:'security', ghost:'tab-team', jump:'tab-team', noitem:'stocktake', spike:'tab-reports', gift:'vouchers' };

/* ---- the page ---- */
var FRN_CSS = '.frn-hero{position:relative;overflow:hidden;display:flex;gap:14px;align-items:center;border-radius:22px;padding:16px;margin:4px 0 12px;color:#F3F6FF;background:radial-gradient(120% 140% at 0% 0%,#1E3FA0 0%,#10246A 46%,#071033 100%);border:1px solid rgba(255,214,102,.45);box-shadow:0 14px 34px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.14);}' +
  '.frn-radar{flex:0 0 132px;width:132px;height:132px;}.frn-radar .sw{transform-origin:60px 60px;}.frn-radar .bl{transform-box:fill-box;transform-origin:center;}.frn-ht{min-width:0;flex:1;}.frn-big{font-size:40px;line-height:1;font-weight:800;color:#FFE08A;}.frn-hl{font-size:15px;font-weight:700;margin-top:2px;}.frn-hs{font-size:12px;opacity:.9;margin-top:6px;}.frn-live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#14F0A6;margin-right:6px;}' +
  '.frn-card{border:1px solid var(--border);border-radius:18px;padding:12px 14px;margin:0 0 12px;background:rgba(255,255,255,.05);}.frn-card h3{margin:0 0 6px;font-size:14px;font-weight:800;}.frn-card ul{margin:0;padding:0;list-style:none;}.frn-card li{padding:5px 0 5px 20px;position:relative;font-size:14px;line-height:1.4;}.frn-card li:before{content:"";position:absolute;left:3px;top:12px;width:8px;height:8px;border-radius:50%;background:var(--c,#FFD666);}' +
  '.frn-g{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:0 0 12px;}.frn-g button{grid-column:span 2;border:1px solid var(--border);border-top:3px solid var(--c);border-radius:14px;background:rgba(255,255,255,.06);color:inherit;padding:9px 6px;font:inherit;font-size:12px;min-height:64px;cursor:pointer;}.frn-g button:nth-child(n+4){grid-column:span 3;}.frn-g button b{display:block;font-size:22px;}.frn-g button[aria-pressed=true]{background:rgba(255,214,102,.2);border-color:#FFD666;}' +
  '.frn-bars{display:flex;align-items:flex-end;gap:2px;height:72px;border-bottom:1px solid var(--border);}.frn-bars button{flex:1;height:100%;min-width:0;padding:0;border:0;background:none;display:flex;align-items:flex-end;cursor:pointer;}.frn-bars i{display:block;width:100%;max-width:24px;margin:0 auto;border-radius:4px 4px 0 0;background:#5B84F5;}.frn-bars button[aria-pressed=true] i{background:#FFD666;}.frn-ax{display:flex;justify-content:space-between;font-size:11px;opacity:.85;margin-top:4px;}.frn-say{font-size:13px;margin-top:6px;min-height:18px;}' +
  '.frn-chips{display:flex;flex-wrap:wrap;gap:8px;}.frn-chips button{border:1px solid var(--border);border-radius:99px;background:rgba(255,255,255,.07);color:inherit;font:inherit;font-size:13px;padding:9px 13px;min-height:40px;cursor:pointer;}.frn-chips button[aria-pressed=true]{border-color:#FFD666;background:rgba(255,214,102,.2);}.frn-askr{display:flex;gap:8px;margin-top:8px;}.frn-askr input{flex:1;min-width:0;padding:0 14px!important;}' +
  '.frn-f{width:100%;text-align:left;border-left:4px solid var(--c)!important;}.frn-t{display:inline-block;border-radius:99px;padding:2px 8px;font-size:11px;font-weight:700;border:1px solid currentColor;white-space:nowrap;}.frn-new{background:#FFD666;color:#1b1400;border-color:#FFD666;margin-left:6px;}.frn-sec{margin:12px 0 4px;font-weight:700;font-size:13px;}.frn-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;}.frn-acts .wide{grid-column:1/-1;}' +
  '@media (prefers-reduced-motion:no-preference){.frn-radar .sw{animation:frnsw 4.5s linear infinite;}.frn-radar .bl{animation:frnbl 2.2s ease-in-out infinite;}.frn-live{animation:frnbl 1.8s ease-in-out infinite;}.frn-in{animation:frnin .45s ease both;}.frn-bars i{animation:frnup .6s ease both;transform-origin:bottom;}}@keyframes frnsw{to{transform:rotate(360deg);}}@keyframes frnbl{50%{opacity:.35;}}@keyframes frnin{from{opacity:0;transform:translateY(10px);}}@keyframes frnup{from{transform:scaleY(0);}}';
function frnCss(){ if(!document.getElementById('frnCss')){ var s = document.createElement('style'); s.id = 'frnCss'; s.textContent = FRN_CSS; document.head.appendChild(s); } }
function frnCol(f){ return FRN_GROUPS.find(function(g){ return g[0] === f.group; })[2]; }
function frnLevel(f){ return f.st === 'ok' ? tr('Checked, fine') : f.st === 'case' ? tr('Investigating') : tr(f.level === 'high' ? 'Check first' : 'Worth checking'); }
/* every dot is a real sign: its colour is its group, and the nearer to the middle the sooner it should be checked */
function frnRadar(open){
  var dots = open.slice(0, 24).map(function(f, i){ var a = (i * 137.5) * Math.PI / 180, r = f.level === 'high' ? 14 + (i % 3) * 7 : 36 + (i % 3) * 6; return '<circle class="bl" style="animation-delay:' + (i % 7) * 0.3 + 's" cx="' + (60 + r * Math.cos(a)).toFixed(1) + '" cy="' + (60 + r * Math.sin(a)).toFixed(1) + '" r="4" fill="' + frnCol(f) + '" stroke="#071033" stroke-width="1.4"/>'; }).join('');
  return '<svg class="frn-radar" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="frnRg"><stop offset="0" stop-color="#2A50C4"/><stop offset="1" stop-color="#071033"/></radialGradient><linearGradient id="frnSg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14F0A6" stop-opacity="0"/><stop offset="1" stop-color="#14F0A6" stop-opacity=".65"/></linearGradient></defs>' +
    '<circle cx="60" cy="60" r="57" fill="url(#frnRg)" stroke="#FFD666" stroke-width="2"/>' + [19, 38].map(function(r){ return '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#A9BEFF" stroke-opacity=".3"/>'; }).join('') + '<path d="M60 4V116M4 60H116" stroke="#A9BEFF" stroke-opacity=".2"/><path class="sw" d="M60 60L60 4A56 56 0 0 1 108.5 32Z" fill="url(#frnSg)"/>' +
    (open.length ? dots : '<path d="M42 61l13 13 25-28" fill="none" stroke="#14F0A6" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>') + '</svg>';
}
function frnBuckets(open, days){
  var mon = days > 90, n = mon ? 12 : Math.ceil(days / 7), out = [], now = new Date();
  for(var i = n - 1; i >= 0; i--){ var a = mon ? new Date(now.getFullYear(), now.getMonth() - i, 1).getTime() : now.getTime() - (i + 1) * 7 * 86400000, b = mon ? new Date(now.getFullYear(), now.getMonth() - i + 1, 1).getTime() : now.getTime() - i * 7 * 86400000 + (i ? 0 : 60000); out.push({ a:a, b:b, n:0 }); }
  open.forEach(function(f){ f.ev.forEach(function(e){ var t = frnT(e.at), x = t && out.find(function(o){ return t >= o.a && t < o.b; }); if(x) x.n++; }); });
  return out;
}
function frnThoughts(T, R){
  var l = [], f = T.open[0]; if(!f) return [[tr('I looked through all your records of this period and found nothing that stands out.'), '#14F0A6'], [tr('RoyalStay sees only what was recorded. A sale that was never rung up leaves no trace, so count stock and check the rooms often.'), '#FFD666']];
  l.push([tr('Start with') + ': ' + frnTitle(f) + (f.amt ? ' (' + fmtMoney(f.amt) + ')' : '') + '. ' + tr(FRN_T[f.id][4]), frnCol(f)]);
  if(T.who.length) l.push([T.who[0].n + ' ' + tr('is in') + ' ' + T.who[0].l.length + ' ' + tr('signs at once. Look at them together, because several weak signs can be one story.'), '#FFD666']);
  var h = R.days / 2 * 86400000, a = 0, b = 0; T.open.forEach(function(x){ x.ev.forEach(function(e){ var t = frnT(e.at); if(t) (Date.now() - t < h ? a++ : b++); }); });
  var whole = (State.sales || []).some(function(x){ return frnT(x.createdAt) && frnT(x.createdAt) < Date.now() - R.days * 0.95 * 86400000; });      // a shop that is younger than the period has no first half to compare with
  if(a + b >= 8 && whole) l.push([tr(a > b * 1.5 ? 'Most of it happened in the second half of this period, so it is getting more.' : b > a * 1.5 ? 'Most of it happened in the first half of this period, so it is getting less.' : 'It is spread evenly over this period.'), '#00D4FF']);
  if(T.fresh) l.push([T.fresh + ' ' + tr(T.fresh === 1 ? 'sign is new since you last looked.' : 'signs are new since you last looked.'), '#14F0A6']);
  return l;
}
function frnPaint(ov, still){
  var top = ov.querySelector('#frnTop'), low = ov.querySelector('#frnLow'); if(!top || !low) return;
  var R = frnScan(), T = frnThink(R), hit = function(f){ return (!FRN.group || f.group === FRN.group) && (!FRN.who || frnNames(f).some(function(n){ return frnKey(n) === FRN.who; })); };
  if(FRN.fresh) T.open.forEach(function(f){ if(FRN.fresh[f.key]) f.fresh = true; }); else FRN.fresh = {}; T.open.forEach(function(f){ if(f.fresh) FRN.fresh[f.key] = 1; }); T.fresh = T.open.filter(function(f){ return f.fresh; }).length;
  var show = T.open.filter(hit), done = R.list.filter(function(f){ return f.st === 'ok' && hit(f); }), inn = still ? '' : ' frn-in', B = frnBuckets(T.open, R.days), mx = B.reduce(function(a, x){ return Math.max(a, x.n); }, 0), day = function(t){ return new Date(t).toLocaleDateString(undefined, { day:'numeric', month:'short' }); };
  FRN.b = B; FRN.shown = R;
  top.innerHTML = '<div class="frn-hero' + inn + '">' + frnRadar(T.open) + '<div class="frn-ht"><div class="frn-big">' + (T.open.length ? T.first || T.open.length : tr('All clear')) + '</div><div class="frn-hl">' + tr(!T.open.length ? 'Nothing stands out' : T.first ? 'to check first' : 'worth checking') + '</div><div class="frn-hs"><i class="frn-live"></i>' + tr('Forensics agent is watching') + '<br>' + R.n + ' ' + tr('records examined') + ', ' + T.open.length + ' ' + tr('to check') + '<br>' + tr('Checked at') + ' ' + new Date(R.at).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) + '</div></div></div>' +
    '<div class="frn-card' + inn + '" id="frnThink"><h3>' + tr('What I make of it') + '</h3><ul>' + frnThoughts(T, R).map(function(x){ return '<li style="--c:' + x[1] + '">' + esc(x[0]) + '</li>'; }).join('') + '</ul></div>';
  var row = function(f){ return '<button class="row frn-f" type="button" style="--c:' + frnCol(f) + '" data-frn="' + esc(f.key) + '"><div class="main"><div class="title" style="white-space:normal;">' + esc(frnTitle(f)) + (f.fresh ? '<span class="frn-t frn-new">' + tr('New') + '</span>' : '') + '</div><div class="sub">' + (f.amt ? fmtMoney(f.amt) + ' · ' : '') + f.ev.length + ' ' + tr(f.ev.length === 1 ? 'record' : 'records') + '</div></div><div class="trail"><span class="frn-t" style="color:' + (f.st === 'ok' ? 'var(--success)' : f.level === 'high' ? '#FF8FB0' : '#FFD873') + '">' + esc(frnLevel(f)) + '</span></div></button>'; };
  low.innerHTML = '<div class="field"><label>' + tr('Period') + '</label><select id="frnDays">' + [30, 90, 365].map(function(d){ return '<option value="' + d + '"' + (d === FRN.days ? ' selected' : '') + '>' + tr('Last') + ' ' + d + ' ' + tr('days') + '</option>'; }).join('') + '</select></div>' +
    '<div class="frn-g">' + FRN_GROUPS.map(function(g){ return '<button type="button" data-fxg="' + g[0] + '" aria-pressed="' + (FRN.group === g[0]) + '" style="--c:' + g[2] + '"><b>' + T.open.filter(function(f){ return f.group === g[0]; }).length + '</b>' + tr(g[1]) + '</button>'; }).join('') + '</div>' +
    (T.who.length ? '<div class="frn-card"><h3>' + tr('In more than one sign') + '</h3><div class="frn-chips">' + T.who.map(function(x){ var k = frnKey(x.n); return '<button type="button" data-frnw="' + esc(k) + '" aria-pressed="' + (FRN.who === k) + '">' + esc(x.n) + ' · <b>' + x.l.length + '</b></button>'; }).join('') + '</div></div>' : '') +
    (mx ? '<div class="frn-card"><h3>' + tr('When it happened') + '</h3><div class="frn-bars">' + B.map(function(x, i){ return '<button type="button" data-frnb="' + i + '" aria-pressed="false" aria-label="' + esc(day(x.a) + ': ' + x.n + ' ' + tr('records')) + '"><i style="height:' + (x.n ? Math.max(5, x.n / mx * 100) : 0).toFixed(1) + '%"></i></button>'; }).join('') + '</div><div class="frn-ax"><span>' + day(B[0].a) + '</span><span>' + tr('Today') + '</span></div><div class="frn-say" id="frnSay">' + tr('Tap a bar to see its records.') + '</div></div>' : '') +
    (show.length ? '<div class="frn-sec">' + tr('In the order I would check them') + '</div><div class="rowlist">' + show.map(row).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Nothing to check here') + '</div><div class="s">' + tr('RoyalStay sees only what was recorded. A sale that was never rung up leaves no trace, so count stock and check the rooms often.') + '</div></div>') +
    (done.length ? '<div class="frn-sec">' + tr('Already checked') + '</div><div class="rowlist">' + done.map(row).join('') + '</div>' : '') +
    '<div class="frn-acts"><button class="btn btn-primary wide" type="button" id="frnPdf">' + tr('Evidence report (PDF)') + '</button></div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin-top:10px;">' + tr('These are signs worth checking, not proof that anyone did anything wrong. There is often a simple reason.') + ' ' + tr('Only you, the owner, can see this page. It works from your own records on this device. For a police case or a report to the FIC, speak to a lawyer or a forensic accountant.') + '</div>';
  low.querySelector('#frnDays').addEventListener('change', function(){ FRN.days = Number(this.value); frnPaint(ov, true); });
  low.querySelectorAll('[data-fxg]').forEach(function(b){ b.addEventListener('click', function(){ var g = b.getAttribute('data-fxg'); FRN.group = FRN.group === g ? '' : g; frnPaint(ov, true); }); });
  low.querySelectorAll('[data-frnw]').forEach(function(b){ b.addEventListener('click', function(){ var g = b.getAttribute('data-frnw'); FRN.who = FRN.who === g ? '' : g; frnPaint(ov, true); }); });
  low.querySelectorAll('[data-frn]').forEach(function(b){ b.addEventListener('click', function(){ frnDetail(b.getAttribute('data-frn')); }); });
  low.querySelectorAll('[data-frnb]').forEach(function(b){ var say = function(){ var x = FRN.b[Number(b.getAttribute('data-frnb'))], amt = [], m = {}; T.open.forEach(function(f){ f.ev.forEach(function(e){ var t = frnT(e.at); if(t && t >= x.a && t < x.b){ m[tr(FRN_T[f.id][1])] = 1; amt.push(e); } }); });
      low.querySelectorAll('[data-frnb]').forEach(function(o){ o.setAttribute('aria-pressed', String(o === b)); }); low.querySelector('#frnSay').textContent = day(x.a) + ' ' + tr('to') + ' ' + day(x.b - 60001) + ': ' + x.n + ' ' + tr(x.n === 1 ? 'record' : 'records') + (x.n ? '. ' + Object.keys(m).slice(0, 3).join(', ') : ''); };
    b.addEventListener('click', say); b.addEventListener('mouseenter', say); });
  low.querySelector('#frnPdf').addEventListener('click', function(){ if(uiOnce('frnPdf', 3000)) frnReport(); });
  frnMarkSeen(R.list);
}
function openForensicSheet(group, keep){
  if(!isOwner()){ toast(tr('Only the owner can see this.')); return; }
  frnCss(); if(typeof group === 'string'){ FRN.group = group; FRN.who = ''; } if(!keep) FRN.fresh = null;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Forensics') + '</h2></div><div id="frnTop"></div>' +
    '<div class="frn-card" id="frnAsk"><h3>' + tr('Ask the agent') + '</h3><div class="frn-chips">' + ['Is anyone stealing?', 'Any fake suppliers?', 'Any money laundering?'].map(function(q){ return '<button type="button" data-frnq="' + esc(q) + '">' + tr(q) + '</button>'; }).join('') + '</div><div class="frn-askr"><input id="frnQ" maxlength="200" aria-label="' + esc(tr('Ask the agent')) + '" placeholder="' + esc(tr('Type a name or a question')) + '"><button class="btn btn-primary" type="button" id="frnGo">' + tr('Ask') + '</button></div><div class="frn-say" id="frnA" aria-live="polite"></div></div><div id="frnLow"></div>');
  frnPaint(ov);
  function ask(q){
    q = String(q || '').trim(); if(!q) return; var a = ov.querySelector('#frnA'), u = agentFindUser(q), k = frnKey(q), open = frnThink(frnScan()).open, l = null;
    var named = open.filter(function(f){ return frnNames(f).some(function(n){ var y = frnKey(n); return y.length > 2 && (k.indexOf(y) > -1 || (k.length > 2 && y.indexOf(k) > -1)); }) || (u && frnNames(f).some(function(n){ return frnKey(n) === frnKey(u.name); })); });
    if(named.length) l = named; else { var r = frnAnswer(/\?\s*$/.test(q) ? q : q + '?'); if(r){ a.innerHTML = '<b>' + esc(r.text) + '</b>' + ((r.lines || []).length ? '<ul>' + r.lines.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''); return; } }
    if(l) a.innerHTML = '<b>' + tr('Worth checking. These are signs, not proof') + ':</b><ul>' + l.slice(0, 8).map(function(f){ return '<li style="--c:' + frnCol(f) + '">' + esc(frnTitle(f) + (f.amt ? ', ' + fmtMoney(f.amt) : '')) + '</li>'; }).join('') + '</ul>';
    else a.textContent = u ? u.name + ': ' + tr('No sign of this in your records of the last') + ' ' + FRN.days + ' ' + tr('days') + '.' : tr('I can answer about theft, fraud, embezzlement, money laundering, or a person or supplier by name.');
  }
  ov.querySelectorAll('[data-frnq]').forEach(function(b){ b.addEventListener('click', function(){ ask(b.getAttribute('data-frnq')); }); });
  ov.querySelector('#frnGo').addEventListener('click', function(){ ask(ov.querySelector('#frnQ').value); }); ov.querySelector('#frnQ').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); ask(this.value); } });
}
/* it works by itself: the open page follows every new record, and a new sign to check first is told once, to the owner only */
function frnWatch(){
  try{
    if(!State.session || !isOwner() || document.hidden) return;
    var top = document.getElementById('frnTop');
    if(top){ var s = FRN.shown, sc = frnScan(); if(s !== sc && s) frnPaint(top.closest('.overlay'), true); return; }
    if(FRN.told && Date.now() - FRN.told < 60000) return; if(!FRN.told){ FRN.told = Date.now(); return; } FRN.told = Date.now();
    var mr = document.getElementById('modalRoot'); if((mr && mr.querySelector('.overlay')) || (typeof POS !== 'undefined' && POS.open)) return;
    var T = frnThink(frnScan()), seen = frnSeen() || {}, l = T.open.filter(function(f){ return f.level === 'high' && !(seen[f.key] >= f.n); }); if(!l.length) return;
    T.open.forEach(function(f){ if(f.level === 'high') seen[f.key] = f.n; }); FRN.fresh = null; try{ localStorage.setItem(frnSeenKey(), JSON.stringify(seen)); }catch(e){}
    FRN.alert = l.length; toast(tr('Forensics agent') + ': ' + (l.length === 1 ? frnTitle(l[0]) : l.length + ' ' + tr('new signs to check first')));
    var b = document.getElementById('dgForensic'); if(b) b.textContent = tr('Forensics agent') + ': ' + T.open.length + ' ' + tr('to check') + ' →';
  }catch(e){}
}
setInterval(frnWatch, 5000);
function frnDetail(key){
  if(!isOwner()) return; var f = frnScan().list.find(function(x){ return x.key === key; }); if(!f){ openForensicSheet(undefined, true); return; } var t = FRN_T[f.id];
  var T = frnThink(frnScan()), rel = T.open.filter(function(x){ return x.key !== f.key && frnNames(x).some(function(n){ return frnNames(f).some(function(m){ return frnKey(m) === frnKey(n); }); }); });
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(frnTitle(f)) + '</h2></div><div><span class="frn-t" style="color:' + frnCol(f) + '">' + tr(FRN_GROUPS.find(function(g){ return g[0] === f.group; })[1]) + '</span> <span class="frn-t">' + esc(frnLevel(f)) + '</span></div>' +
    (t[2] ? '<div class="frn-sec">' + tr('What was seen') + '</div><div>' + tr(t[2]) + '</div>' : '') + '<div class="frn-sec">' + tr('It can be innocent') + '</div><div>' + tr(t[3]) + '</div><div class="frn-sec">' + tr('What to do now') + '</div><div>' + tr(t[4]) + '</div>' + (FRN_GO[f.id] ? '<button class="btn btn-ghost btn-block" type="button" id="frnGoP" style="margin-top:8px;">' + tr('Open the page to check it') + ' →</button>' : '') +
    (rel.length ? '<div class="frn-sec">' + tr('Also seen with the same name') + '</div><div class="rowlist">' + rel.slice(0, 5).map(function(x){ return '<button class="row frn-f" type="button" style="--c:' + frnCol(x) + '" data-frn="' + esc(x.key) + '"><div class="main"><div class="title" style="white-space:normal;">' + esc(frnTitle(x)) + '</div></div></button>'; }).join('') + '</div>' : '') +
    '<div class="frn-sec">' + tr('Evidence') + ' (' + f.ev.length + ')' + (f.amt ? ', ' + fmtMoney(f.amt) : '') + '</div><div class="rowlist">' + f.ev.slice(0, 60).map(function(e){ var o = e.sale && State.sales.some(function(s){ return s.id === e.sale; }); return '<' + (o ? 'button type="button" data-fxs="' + esc(e.sale) + '"' : 'div') + ' class="row" style="width:100%;text-align:left;"><div class="main"><div class="title" style="white-space:normal;font-size:13px;">' + esc(e.text) + '</div>' + (e.at ? '<div class="sub">' + esc(frnDate(e.at)) + '</div>' : '') + '</div>' + (e.amt != null ? '<div class="trail"><div class="amt num">' + fmtMoney(e.amt) + '</div></div>' : '') + '</' + (o ? 'button' : 'div') + '>'; }).join('') + '</div>' +
    '<div class="field" style="margin-top:12px;"><label>' + tr('What did you find? (your note)') + '</label><input id="frnNote" maxlength="300" value="' + esc(f.review ? f.review.note || '' : '') + '"></div>' +
    '<div class="frn-acts"><button class="btn btn-primary" type="button" id="frnOk">' + tr('Checked, it is fine') + '</button><button class="btn btn-ghost" type="button" id="frnCase">' + tr('Keep investigating') + '</button><button class="btn btn-ghost wide" type="button" id="frnBack">' + tr('Back') + '</button></div>');
  ov.querySelectorAll('[data-fxs]').forEach(function(b){ b.addEventListener('click', function(){ openSaleDetailSheet(b.getAttribute('data-fxs')); }); });
  function mark(st){
    var note = ov.querySelector('#frnNote').value.trim(); if(st === 'ok' && !note){ toast(tr('Write what you found first')); ov.querySelector('#frnNote').focus(); return; }
    var m = Object.assign({}, (State.settings || {}).frnCases || {}); m[f.key] = { st:st, note:note, n:f.n, at:new Date().toISOString() };
    var ks = Object.keys(m); if(ks.length > 200) ks.sort(function(a, b){ return frnT(m[a].at) - frnT(m[b].at); }).slice(0, ks.length - 200).forEach(function(k){ delete m[k]; });
    State.settings = Object.assign({}, State.settings, { frnCases:m }); refs.settings.set(State.settings); FRN.last = null;
    logAudit('other', 'forensics', null, 'Forensics: the owner reviewed a finding');      // no name here, because managers can read the Activity log
    toast(tr('Saved')); openForensicSheet(undefined, true);
  }
  ov.querySelector('#frnOk').addEventListener('click', function(){ mark('ok'); }); ov.querySelector('#frnCase').addEventListener('click', function(){ mark('case'); }); ov.querySelector('#frnBack').addEventListener('click', function(){ openForensicSheet(undefined, true); });
  var gb = ov.querySelector('#frnGoP'); if(gb) gb.addEventListener('click', function(){ closeModal(); handleDrawerAction(FRN_GO[f.id]); });
  ov.querySelectorAll('[data-frn]').forEach(function(b){ b.addEventListener('click', function(){ frnDetail(b.getAttribute('data-frn')); }); });
}
/* the report carries a SHA-256 fingerprint of its findings, which also goes into the sealed Activity log: a changed copy no longer matches */
function frnDate(d){ if(!d) return ''; if(/^\d{4}-\d\d-\d\d$/.test(d)) return d; var x = new Date(d), z = function(n){ return ('0' + n).slice(-2); }; return isNaN(x) ? '' : x.getFullYear() + '-' + z(x.getMonth() + 1) + '-' + z(x.getDate()) + ' ' + z(x.getHours()) + ':' + z(x.getMinutes()); }      // evidence always shows the year
function frnPrint(R){ return sha256Pure(JSON.stringify(R.list.map(function(f){ return [f.key, f.level, f.st, f.review ? f.review.note : '', f.ev.map(function(e){ return [e.at, e.text, e.amt]; })]; }))); }
async function frnReport(){
  if(!isOwner()) return false;
  var ok = await ensureJsPDF(), C = ok && getJsPDF(); if(!C){ toast(tr('Couldn\u2019t load the PDF engine, check your connection and try again')); return false; }
  var R = frnScan(), fp = frnPrint(R), doc = newPdfDoc(C, { unit:'mm', format:'a4' }), head = drawDocHeader(doc), pal = head.pal, m = head.margin, w = head.contentW, y = head.y;
  y = pdTitle(doc, pal, m, y, tr('Forensic evidence report'));
  y += pdStrip(doc, pal, m, y, w, tr('Summary'), [[tr('Period'), tr('Last') + ' ' + R.days + ' ' + tr('days')], [tr('Made on'), frnDate(new Date().toISOString())], [tr('Records examined'), String(R.n)], [tr('Findings'), String(R.list.length)]]) + 6;
  var put = function(txt, size, bold){ doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(35, 45, 42); doc.splitTextToSize(String(txt), w).forEach(function(l){ if(y > 268){ doc.addPage(); y = 20; } doc.text(l, m, y); y += size * 0.48; }); y += 1.4; };
  put(tr('These are signs worth checking, not proof that anyone did anything wrong. There is often a simple reason.'), 9);
  R.list.forEach(function(f, i){
    var t = FRN_T[f.id]; if(y > 235){ doc.addPage(); y = 20; } y += 3;
    put((i + 1) + '. ' + frnTitle(f) + (f.amt ? ', ' + fmtMoney(f.amt) : ''), 11, true);
    put(tr(FRN_GROUPS.find(function(g){ return g[0] === f.group; })[1]) + ' · ' + frnLevel(f), 8.5); if(t[2]) put(tr(t[2]), 9); put(tr('It can be innocent') + ': ' + tr(t[3]), 9);
    if(f.review && f.review.note) put(tr('Owner\u2019s note') + ': ' + f.review.note, 9, true);
    var ev = f.ev.slice(0, 60);
    y = pdfTable(doc, { x:m, y:y, width:w, columns:[{ label:tr('Date'), width:36 }, { label:tr('Evidence'), width:w - 70, wrap:true }, { label:tr('Amount'), width:34, align:'right' }], rows:ev.map(function(e){ return [frnDate(e.at), e.text, e.amt == null ? '' : fmtMoney(e.amt)]; }), boldRows:[] }) + 5;
    if(f.ev.length > 60) put((f.ev.length - 60) + ' ' + tr('more records are in RoyalStay'), 8.5);
  });
  if(!R.list.length) put(tr('Nothing to check here'), 11, true);
  y += 4; put(tr('Fingerprint of this report (SHA-256). It is also saved in the sealed Activity log, so a changed copy can be recognised.'), 8.5); put(fp, 8, true);
  logAudit('other', 'forensics', null, 'Forensic evidence report made. Fingerprint ' + fp);      // before it is saved or emailed, so every copy that leaves RoyalStay can be recognised
  var saved = await saveGeneratedPdf(doc, 'forensic-report-' + todayKey() + '.pdf');
  if(saved) toast(tr('The evidence report is ready.'));
  return !!saved;
}
/* the button on the risk management card of the owner's dashboard */
function frnCardHtml(){
  if(!isOwner()) return ''; var l = FRN.last ? FRN.last.list.filter(function(f){ return f.st !== 'ok'; }) : null;
  return '<div style="padding:4px 14px 10px;"><button class="btn btn-ghost btn-block" type="button" data-riskgo="forensic" id="dgForensic">' + tr('Forensics agent') + (l ? ': ' + l.length + ' ' + tr('to check') : '') + ' →</button></div>';
}

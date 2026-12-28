/* Pesa Power (owner, 2026-12-23: "yes do it all of it"): specials and combos, wholesale prices, sell by weight, serial numbers and
   warranty, lay by, gift vouchers and store credit, bank matching and phone alerts. See docs/POWER.md.
   Money rules: a lay by deposit and a sold gift voucher are money held for the customer (accounts 2200 and 2210), not sales. The sale is
   made when the goods are handed over or the voucher is used. Every movement is one line in depositLog, which can only be added to. */
var PWR = { whole:false, wholeBy:'', pend:null, refCredit:false, refCode:'', serialSkip:false, bankText:'' };
var PWR_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function pwrProd(id){ return (State.products || []).find(function(x){ return x.id === id; }) || null; }
function pwrPut(coll, id, doc){
  var r = id ? refs[coll].doc(id) : refs[coll].doc(); r.set(doc);
  if(!(State[coll] || []).some(function(x){ return x.id === r.id; })) State[coll] = (State[coll] || []).concat([Object.assign({ id:r.id }, doc)]);
  return r.id;
}
function pwrPatch(coll, id, patch){ refs[coll].doc(id).update(patch); var d = (State[coll] || []).find(function(x){ return x.id === id; }); if(d) Object.assign(d, patch); }
function pwrCode(n){ var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint8Array(n), o = ''; crypto.getRandomValues(b); for(var i = 0; i < n; i++) o += a.charAt(b[i] % 32); return o; }
function pwrNum(v){ var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function pwrMe(){ return State.session ? State.session.name : ''; }
function pwrLog(what, id, text){ try{ logAudit('other', what, id || null, text); }catch(e){} }
function pwrActions(list){ return '<div class="actions" style="display:grid;gap:8px;margin-top:12px;">' + list.map(function(b){ return '<button class="btn ' + (b[2] || 'btn-ghost') + ' btn-block" type="button" id="' + b[0] + '">' + tr(b[1]) + '</button>'; }).join('') + '</div>'; }
function pwrOn(ov, id, fn){ var e = ov.querySelector('#' + id); if(e) e.addEventListener('click', fn); }
function pwrRow(title, sub, right, attr){ return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="row" style="width:100%;text-align:left;' + (attr ? '' : 'cursor:default;') + '"><div class="main"><div class="title">' + title + '</div><div class="sub">' + sub + '</div></div><div class="trail"><div class="amt num">' + right + '</div></div></' + (attr ? 'button' : 'div') + '>'; }
var PWR_METHODS = [['cash', 'Cash'], ['card', 'Card'], ['wallet', 'Mobile wallet'], ['bank', 'Bank transfer or EFT']];
function pwrMethodHtml(id, label){ return '<div class="field"><label>' + tr(label || 'How was it paid?') + '</label><select id="' + id + '">' + PWR_METHODS.map(function(m){ return '<option value="' + m[0] + '">' + tr(m[1]) + '</option>'; }).join('') + '</select></div>'; }
function pwrMethodName(m){ var x = PWR_METHODS.find(function(y){ return y[0] === m; }); return x ? tr(x[1]) : ''; }
/* cash for a deposit or a voucher is in the drawer, so the open till has to expect it */
function pwrTill(amt){ var c = State.till && State.till.current; if(!c || !amt) return; var v = mRound2((Number(c.customerCashIn) || 0) + amt); refs.tills.doc(c.id).update({ customerCashIn:v }); c.customerCashIn = v; }

/* ================= prices at the till: specials, combos, wholesale ================= */
function pwrSpecials(){ var l = State.settings && State.settings.specials; return Array.isArray(l) ? l : []; }
function pwrSpecialOn(s, now){
  now = now || new Date(); var k = todayKey(now), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  if(!s || s.on === false || (s.from && k < s.from) || (s.to && k > s.to)) return false;
  if(s.days && s.days.length && s.days.indexOf(now.getDay()) < 0) return false;
  if(s.t1 && hm < s.t1) return false;
  if(s.t2 && hm >= s.t2) return false;
  return true;
}
function pwrSpecialPrice(pid, base){
  var best = base;
  pwrSpecials().forEach(function(s){
    if(s.type !== 'price' || !pwrSpecialOn(s) || !(s.items || []).some(function(x){ return x.i === pid; })) return;
    var v = s.pct > 0 ? mRound2(base * (100 - Math.min(100, s.pct)) / 100) : Number(s.price) || 0;
    if(v > 0 && v < best) best = v;
  });
  return best;
}
/** The price one costs today, for the order page and the price list */
function pwrShelfPrice(p){ return pwrSpecialPrice(p.id, Number(p.sellPrice) || 0); }
function pwrUnitPrice(p, base, qty){
  var v = pwrSpecialPrice(p.id, base), w = Number(p.wholesalePrice) || 0, min = Number(p.wholesaleMin) || 0;
  if(w > 0 && w < v && (PWR.whole || (min > 0 && qty >= min))) v = w;
  return v;
}
/* units: [{ i:product id, c:price in cents, t:tax category }]. Returns the groups this special can make from the units not used yet. */
function pwrGroups(s, units, used){
  var out = [], ids = {}; (s.items || []).forEach(function(x){ ids[x.i] = Number(x.q) || 1; });
  if(s.type === 'combo'){
    var P = mC(s.price); if(!(s.items || []).length || !(P > 0)) return out;
    var taken = {};
    for(;;){
      var g = [], ok = Object.keys(ids).every(function(id){
        var need = ids[id]; for(var n = 0; n < units.length && need > 0; n++) if(!used[n] && !taken[n] && units[n].i === id){ g.push(n); taken[n] = 1; need--; }
        return need <= 0;
      });
      if(!ok || !g.length) break;
      var sum = g.reduce(function(a, n){ return a + units[n].c; }, 0); if(sum <= P) break;
      out.push({ idx:g, save:sum - P, on:g });
    }
    return out;
  }
  var N = s.type === 'multi' ? Math.floor(s.qty) : Math.floor(s.buy) + Math.floor(s.get); if(!(N > 1)) return out;
  var el = []; units.forEach(function(u, n){ if(!used[n] && ids[u.i]) el.push(n); });
  el.sort(function(a, b){ return units[b].c - units[a].c || a - b; });
  for(var k = 0; k + N <= el.length; k += N){
    var grp = el.slice(k, k + N), t = grp.reduce(function(a, n){ return a + units[n].c; }, 0);
    if(s.type === 'multi'){ var sv = t - mC(s.price); if(mC(s.price) > 0 && sv > 0) out.push({ idx:grp, save:sv, on:grp }); }
    else { var fr = grp.slice(-Math.floor(s.get)), f = fr.reduce(function(a, n){ return a + units[n].c; }, 0); if(f > 0) out.push({ idx:grp, save:f, on:fr }); }
  }
  return out;
}
/** Puts today's prices on the cart. Safe to run any number of times. A price somebody else set (online channel, lay by, a scale label) is left alone. */
function pwrPrice(){
  var cart = State.cart || [];
  if(!cart.length){ PWR.whole = false; PWR.wholeBy = ''; return; }
  var L = cart.filter(function(i){ return !i.promo; }), units = [];
  if(!L.some(function(i){ return pwrProd(i.productId); })){ if(L.length !== cart.length && !L.some(function(i){ return i.fixed; })) State.cart = L; return; }
  if(L.some(function(i){ return i.fixed && !i.scale; })) return;
  L.forEach(function(i){
    var p = pwrProd(i.productId); if(!p || i.channelLogId || i.scale) return;
    if(i.pwBase == null){ if(Math.abs(Number(i.unitPrice) - Number(p.sellPrice)) > 0.004) return; i.pwBase = Number(i.unitPrice) || 0; }
    else if(i.pwSet != null && i.unitPrice !== i.pwSet) return;
    i.unitPrice = i.pwSet = pwrUnitPrice(p, i.pwBase, Number(i.qty) || 0);
    if(i.byWeight || i.qty % 1 || i.qty > 2000) return;
    for(var n = 0; n < i.qty; n++) units.push({ i:p.id, c:mC(i.unitPrice), t:p.taxCategory || 'STANDARD' });
  });
  var used = {}, left = pwrSpecials().filter(function(s){ return s.type !== 'price' && pwrSpecialOn(s); }), extra = [];
  while(left.length && units.length){
    var best = null;
    left.forEach(function(s){ var g = pwrGroups(s, units, used), v = g.reduce(function(a, x){ return a + x.save; }, 0); if(v > 0 && (!best || v > best.v)) best = { s:s, g:g, v:v }; });
    if(!best) break;
    var by = {};
    best.g.forEach(function(x){
      x.idx.forEach(function(n){ used[n] = 1; });
      acctAllocate(x.save, x.on.map(function(n){ return units[n].c; })).forEach(function(c, k){ var t = units[x.on[k]].t; by[t] = (by[t] || 0) + c; });
    });
    Object.keys(by).forEach(function(t){ if(by[t] > 0) extra.push({ productId:'promo-' + best.s.id + '-' + t, name:best.s.name, unitPrice:-by[t] / 100, cost:0, qty:1, unit:'', maxQty:1, promo:best.s.id, taxCategory:t }); });
    left = left.filter(function(s){ return s !== best.s; });
  }
  State.cart = L.concat(extra);
}
/* what a sold line keeps besides its price */
function pwrItemExtra(i, p){
  var o = {};
  if(i.promo) o.promo = i.promo;
  if(i.byWeight) o.byWeight = true;
  if(i.serials && i.serials.length){ o.serials = i.serials.slice(); var m = Number(i.warrantyMonths != null ? i.warrantyMonths : p && p.warrantyMonths) || 0; if(m > 0){ var d = new Date(); d.setMonth(d.getMonth() + m); o.warrantyUntil = todayKey(d); } }
  return o;
}
function pwrItemDesc(it){ return it.name + (it.serials && it.serials.length ? ' (' + tr('Serial') + ' ' + it.serials.join(', ') + (it.warrantyUntil ? ', ' + tr('warranty until') + ' ' + it.warrantyUntil : '') + ')' : ''); }

var pwrRCB = renderCartBar; renderCartBar = function(){ try{ pwrPrice(); }catch(e){ console.warn(e); } return pwrRCB.apply(this, arguments); };

function pwrShelfFree(p){ return p.stockQty == null ? Infinity : Math.max(0, Math.round((Number(p.stockQty) - pwrLaybyHeld(p.id)) * 1000) / 1000); }
var pwrATC = addToCart;
addToCart = function(id){
  var p = pwrProd(id); if(!p) return pwrATC.apply(this, arguments);
  var line = State.cart.find(function(i){ return i.productId === id; }), pend = PWR.pend; PWR.pend = null;
  if(p.stockQty != null && pwrLaybyHeld(id) > 0 && (line ? line.qty : 0) + 1 > pwrShelfFree(p) && !p.byWeight){ toast(tr('The rest of') + ' ' + p.name + ' ' + tr('is held for lay by customers')); return; }
  if(!p.byWeight) return pwrATC.apply(this, arguments);
  if(pend && pend.id === id && Date.now() - pend.at < 5000){ pwrWeighAdd(p, pend.qty, pend.cents); return; }
  var ev = window.event, hand = ev && ev.type === 'click' && ev.target && ev.target.closest && !ev.target.closest('#modalRoot, #bzDock, .ag, .ag-panel, .tickbar');
  if(hand){ pwrWeighSheet(p, 0); return; }
  pwrWeighAdd(p, 1);
};
var pwrSCQ = setCartQty;
setCartQty = function(id, qty){
  var p = pwrProd(id), i = State.cart.find(function(x){ return x.productId === id; });
  if(p && i && qty > i.qty && pwrLaybyHeld(id) > 0 && qty > pwrShelfFree(p)){ toast(tr('The rest of') + ' ' + p.name + ' ' + tr('is held for lay by customers')); qty = Math.max(i.qty, pwrShelfFree(p)); }
  if(i && i.serials && qty < i.serials.length) i.serials = i.serials.slice(0, Math.floor(qty));
  if(i && i.byWeight) qty = Math.round(qty * 1000000) / 1000000;
  if(i && i.scale && qty !== i.qty){ delete i.scale; delete i.fixed; }
  return pwrSCQ.call(this, id, qty);
};
/* the plus and minus on a weighed line open the weight box; a special line has nothing to change */
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest && e.target.closest('[data-pinc],[data-pdec],[data-qty-inc],[data-qty-dec]'); if(!b) return;
  var id = b.getAttribute('data-pinc') || b.getAttribute('data-pdec') || b.getAttribute('data-qty-inc') || b.getAttribute('data-qty-dec'), i = State.cart.find(function(x){ return x.productId === id; });
  if(i && i.promo){ e.stopPropagation(); e.preventDefault(); toast(tr('This special follows the items in the cart')); return; }
  if(i && i.byWeight && pwrProd(id)){ e.stopPropagation(); e.preventDefault(); pwrWeighSheet(pwrProd(id), i.qty, !!document.getElementById('cartSheetBody')); }
}, true);

/* ---- the charge screen: wholesale prices, lay by, serial numbers first ---- */
var pwrOCS = openChargeSheet;
openChargeSheet = function(){
  try{ pwrPrice(); }catch(e){}
  if(pwrNeedSerials().length && !PWR.serialSkip){ pwrSerialSheet(function(){ PWR.serialSkip = true; try{ openChargeSheet(); } finally { PWR.serialSkip = false; } }); return; }
  var r = pwrOCS.apply(this, arguments), go = document.getElementById('confirmChargeBtn'); if(!go) return r;
  var box = document.createElement('div'); box.id = 'pwrCharge';
  var canW = State.cart.some(function(i){ var p = pwrProd(i.productId); return p && Number(p.wholesalePrice) > 0; });
  box.innerHTML = (canW ? '<div class="field"><button class="btn btn-ghost btn-block" type="button" id="pwrWhole">' + tr(PWR.whole ? 'Wholesale prices are on. Go back to normal prices' : 'Use wholesale prices for this customer') + '</button></div>' : '') +
    (cartTotal() > 0 ? '<div class="field"><button class="btn btn-ghost btn-block" type="button" id="pwrLay">' + tr('Put this on lay by') + '</button></div>' : '');
  var act = go.closest('.actions'); act.parentNode.insertBefore(box, act);
  var w = box.querySelector('#pwrWhole'), l = box.querySelector('#pwrLay');
  if(w) w.addEventListener('click', function(){
    var set = function(ap){ PWR.whole = !PWR.whole; PWR.wholeBy = ap ? ap.name : pwrMe(); pwrLog('sale', null, 'Wholesale prices ' + (PWR.whole ? 'on' : 'off') + ' for a sale' + (ap ? ' (approved by ' + ap.name + ')' : '')); closeModal(); renderCartBar(); try{ if(POS.open) posRender(); }catch(e){} openChargeSheet(); };
    if(PWR.whole || isManagerOrOwner()) set(null); else askApprovalSheet(tr('Approve wholesale prices'), set);
  });
  if(l) l.addEventListener('click', function(){ pwrNewLayby(); });
  return r;
};

/* ---- specials page ---- */
var PWR_TYPES = { price:'Special price', multi:'So many for one price', bxgy:'Buy some, get some free', combo:'Combo' };
function pwrSpecialText(s){
  var n = (s.items || []).length, what = n === 1 ? ((pwrProd(s.items[0].i) || {}).name || tr('1 product')) : n + ' ' + tr('products');
  var t = s.type === 'price' ? (s.pct > 0 ? s.pct + '% ' + tr('off') : fmtMoney(s.price) + ' ' + tr('each')) : s.type === 'multi' ? s.qty + ' ' + tr('for') + ' ' + fmtMoney(s.price) : s.type === 'bxgy' ? tr('Buy') + ' ' + s.buy + ', ' + tr('get') + ' ' + s.get + ' ' + tr('free') : tr('Together for') + ' ' + fmtMoney(s.price);
  var w = []; if(s.from || s.to) w.push((s.from ? tr('from') + ' ' + fmtDateNice(s.from) : '') + (s.to ? ' ' + tr('until') + ' ' + fmtDateNice(s.to) : '')); if(s.days && s.days.length && s.days.length < 7) w.push(s.days.map(function(d){ return tr(PWR_DAYS[d]); }).join(', ')); if(s.t1 || s.t2) w.push((s.t1 || '00:00') + ' ' + tr('to') + ' ' + (s.t2 || '24:00'));
  return what + ' · ' + t + (w.length ? ' · ' + w.join(' · ') : '');
}
function pwrSpecialUse(id, days){ var from = Date.now() - days * 86400000, c = 0, n = 0; (State.sales || []).forEach(function(s){ if(s.type === 'refund' || s.type === 'void' || new Date(s.createdAt).getTime() < from) return; var h = false; (s.items || []).forEach(function(i){ if(i.promo === id){ c += Math.abs(mC(i.lineTotal)); h = true; } }); if(h) n++; }); return { n:n, off:c / 100 }; }
function pwrOpenSpecials(){
  if(!isManagerOrOwner()){ toast(tr('Only the owner or a manager can change specials')); return; }
  var l = pwrSpecials(), html = '<div class="sheet-head"><h2>' + tr('Specials and combos') + '</h2></div><div class="banner" style="display:block;">' + tr('Specials go on the sale by themselves at the till, start and stop on their dates, and show on the receipt. When two specials fit the same item, the customer gets the one that saves more.') + '</div>' +
    (l.length ? '<div class="rowlist">' + l.map(function(s){ var u = s.type === 'price' ? null : pwrSpecialUse(s.id, 30); return pwrRow(esc(s.name), esc(pwrSpecialText(s)) + (u && u.n ? '<br>' + tr('Last 30 days') + ': ' + u.n + ' ' + tr('sales') + ', ' + fmtMoney(u.off) + ' ' + tr('taken off') : ''), tr(pwrSpecialOn(s) ? 'On now' : s.on === false ? 'Off' : 'Not now'), 'data-sp="' + esc(s.id) + '"'); }).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('No specials yet.') + '</div>') +
    pwrActions([['spNew', 'New special', 'btn-primary']]) + btBack();
  var ov = openSheet(html); btWireBack(ov);
  pwrOn(ov, 'spNew', function(){ pwrEditSpecial(null); });
  ov.querySelectorAll('[data-sp]').forEach(function(b){ b.addEventListener('click', function(){ pwrEditSpecial(pwrSpecials().find(function(s){ return s.id === b.getAttribute('data-sp'); })); }); });
}
function pwrEditSpecial(s0){
  var s = s0 ? JSON.parse(JSON.stringify(s0)) : { id:pwrCode(8).toLowerCase(), type:'multi', name:'', items:[], qty:2, buy:2, get:1, days:[], on:true };
  var v = function(x){ return x == null ? '' : esc(String(x)); };
  var ov = openSheet('<div class="sheet-head"><h2>' + tr(s0 ? 'Change special' : 'New special') + '</h2></div>' +
    '<div class="field"><label>' + tr('Kind of special') + '</label><select id="spType">' + Object.keys(PWR_TYPES).map(function(k){ return '<option value="' + k + '"' + (s.type === k ? ' selected' : '') + '>' + tr(PWR_TYPES[k]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label>' + tr('Name on the receipt') + '</label><input id="spName" maxlength="60" value="' + v(s.name) + '" placeholder="' + tr('For example: Weekend bread special') + '"></div>' +
    '<div id="spNums"></div><div class="field"><label>' + tr('Products') + '</label><div id="spItems"></div><button class="btn btn-ghost btn-block" type="button" id="spPick">' + tr('Choose products') + '</button><div id="spPicker"></div></div>' +
    '<div class="field-row"><div class="field"><label>' + tr('Starts (optional)') + '</label><input id="spFrom" type="date" value="' + v(s.from) + '"></div><div class="field"><label>' + tr('Ends (optional)') + '</label><input id="spTo" type="date" value="' + v(s.to) + '"></div></div>' +
    '<div class="field-row"><div class="field"><label>' + tr('From time (optional)') + '</label><input id="spT1" type="time" value="' + v(s.t1) + '"></div><div class="field"><label>' + tr('To time (optional)') + '</label><input id="spT2" type="time" value="' + v(s.t2) + '"></div></div>' +
    '<div class="field"><label>' + tr('Days (none chosen means every day)') + '</label><div class="segbtns" style="flex-wrap:wrap;">' + PWR_DAYS.map(function(d, i){ return '<button type="button" class="segbtn' + ((s.days || []).indexOf(i) > -1 ? ' active' : '') + '" data-day="' + i + '">' + tr(d) + '</button>'; }).join('') + '</div></div>' +
    '<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="spOn" style="width:auto;"' + (s.on === false ? '' : ' checked') + '>' + tr('This special is on') + '</label>' +
    pwrActions([['spSave', 'Save special', 'btn-primary']].concat(s0 ? [['spDel', 'Delete special', 'btn-danger']] : []).concat([['spBack', 'Back']])));
  function nums(){
    var t = s.type, f = function(id, lb, val, step){ return '<div class="field"><label>' + tr(lb) + '</label><input id="' + id + '" type="number" inputmode="decimal" min="0" step="' + (step || '0.01') + '" value="' + v(val) + '"></div>'; };
    ov.querySelector('#spNums').innerHTML = t === 'price' ? '<div class="field-row">' + f('spPct', 'Percent off', s.pct) + f('spPrice', 'or new price each', s.price) + '</div>' : t === 'multi' ? '<div class="field-row">' + f('spQty', 'How many', s.qty, 1) + f('spPrice', 'Price for all of them', s.price) + '</div>' : t === 'bxgy' ? '<div class="field-row">' + f('spBuy', 'Buy', s.buy, 1) + f('spGet', 'Get free (the cheapest)', s.get, 1) + '</div>' : f('spPrice', 'Price for the whole combo', s.price);
  }
  function items(){ ov.querySelector('#spItems').innerHTML = s.items.map(function(x, n){ var p = pwrProd(x.i); return '<div class="row" style="cursor:default;"><div class="main"><div class="title">' + (s.type === 'combo' ? x.q + ' x ' : '') + esc(p ? p.name : tr('Removed product')) + '</div><div class="sub">' + (p ? fmtMoney(p.sellPrice) : '') + '</div></div><button type="button" class="btn btn-ghost" data-rm="' + n + '" style="padding:4px 10px;">' + tr('Remove') + '</button></div>'; }).join('');
    ov.querySelectorAll('[data-rm]').forEach(function(b){ b.addEventListener('click', function(){ s.items.splice(+b.getAttribute('data-rm'), 1); items(); }); }); }
  function read(){ var g = function(id){ var e = ov.querySelector('#' + id); return e ? pwrNum(e.value) : null; };
    if(g('spPct') != null) s.pct = g('spPct'); if(g('spPrice') != null) s.price = g('spPrice'); if(g('spQty') != null) s.qty = g('spQty'); if(g('spBuy') != null) s.buy = g('spBuy'); if(g('spGet') != null) s.get = g('spGet'); }
  nums(); items();
  ov.querySelector('#spType').addEventListener('change', function(e){ read(); s.type = e.target.value; nums(); items(); });
  ov.querySelectorAll('[data-day]').forEach(function(b){ b.addEventListener('click', function(){ var d = +b.getAttribute('data-day'), k = (s.days = s.days || []).indexOf(d); if(k > -1) s.days.splice(k, 1); else s.days.push(d); b.classList.toggle('active', k < 0); }); });
  pwrOn(ov, 'spPick', function(){ mountStockPicker(ov.querySelector('#spPicker'), { onAdd:function(out){ out.forEach(function(o){ var ex = s.items.find(function(x){ return x.i === o.p.id; }); if(ex) ex.q = o.qty; else s.items.push({ i:o.p.id, q:o.qty }); }); items(); } }); });
  pwrOn(ov, 'spBack', function(){ closeModal(); pwrOpenSpecials(); });
  pwrOn(ov, 'spDel', function(){ confirmSheet(tr('Delete this special?'), tr('Sales already made keep it.'), tr('Delete'), function(){ btSave({ specials:pwrSpecials().filter(function(x){ return x.id !== s.id; }) }); pwrLog('special', s.id, 'Deleted special ' + s.name); closeModal(); pwrOpenSpecials(); }, true); });
  pwrOn(ov, 'spSave', function(){
    read(); s.name = ov.querySelector('#spName').value.trim(); s.from = ov.querySelector('#spFrom').value; s.to = ov.querySelector('#spTo').value; s.t1 = ov.querySelector('#spT1').value; s.t2 = ov.querySelector('#spT2').value; s.on = ov.querySelector('#spOn').checked;
    var bad = !s.name ? 'Give the special a name' : !s.items.length ? 'Choose the products' : s.type === 'price' && !(s.pct > 0 && s.pct < 100) && !(s.price > 0) ? 'Enter the percent off or the new price' : s.type === 'multi' && (!(s.qty >= 2) || s.qty % 1 || !(s.price > 0)) ? 'Enter how many (2 or more) and the price for all of them' : s.type === 'bxgy' && (!(s.buy >= 1) || !(s.get >= 1) || s.buy % 1 || s.get % 1) ? 'Enter whole numbers for buy and get' : s.type === 'combo' && (!(s.price > 0) || s.items.reduce(function(a, x){ return a + x.q; }, 0) < 2) ? 'A combo needs a price and at least 2 items' : s.from && s.to && s.to < s.from ? 'The end date is before the start date' : s.t1 && s.t2 && s.t2 <= s.t1 ? 'The end time must be after the start time' : '';
    if(bad){ toast(tr(bad)); return; }
    btSave({ specials:pwrSpecials().filter(function(x){ return x.id !== s.id; }).concat([s]) }); pwrLog('special', s.id, 'Saved special ' + s.name); toast(tr('Special saved')); renderCartBar(); closeModal(); pwrOpenSpecials();
  });
}

/* ================= product form: wholesale, weight, serial numbers ================= */
function pwrProductHtml(p){
  p = p || {}; var ck = function(id, on, t){ return '<label style="display:flex;gap:8px;align-items:center;margin:0 0 8px;"><input type="checkbox" id="' + id + '" style="width:auto;"' + (on ? ' checked' : '') + '>' + tr(t) + '</label>'; };
  return '<details class="field" id="pfPower"' + (p.wholesalePrice || p.byWeight || p.serialTrack ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700;margin-bottom:8px;">' + tr('Wholesale, weight and serial numbers') + '</summary>' +
    '<div class="field-row"><div class="field"><label>' + tr('Wholesale price') + '</label><input id="pfWhole" type="number" inputmode="decimal" step="0.01" min="0" value="' + (p.wholesalePrice || '') + '"></div><div class="field"><label>' + tr('From how many') + '</label><input id="pfWholeMin" type="number" inputmode="numeric" step="1" min="0" value="' + (p.wholesaleMin || '') + '"></div></div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin:-4px 0 10px;">' + tr('From that many the lower price goes on by itself. Leave it empty to use the wholesale price only when you switch it on for a customer.') + '</div>' +
    ck('pfWeigh', p.byWeight, 'Sold by weight (the sell price is for 1 kg)') + '<div class="field"><label>' + tr('Scale item number (optional)') + '</label><input id="pfPlu" inputmode="numeric" maxlength="5" value="' + esc(p.plu || '') + '"></div>' +
    ck('pfSerial', p.serialTrack, 'Ask for the serial or IMEI number when it is sold') + '<div class="field"><label>' + tr('Warranty in months (optional)') + '</label><input id="pfWarr" type="number" inputmode="numeric" min="0" max="120" step="1" value="' + (p.warrantyMonths || '') + '"></div></details>';
}
function pwrProductRead(ov, d){
  if(!ov.querySelector('#pfPower')) return;
  d.wholesalePrice = Math.max(0, pwrNum(ov.querySelector('#pfWhole').value)); d.wholesaleMin = Math.max(0, Math.floor(pwrNum(ov.querySelector('#pfWholeMin').value)));
  d.byWeight = ov.querySelector('#pfWeigh').checked; d.plu = ov.querySelector('#pfPlu').value.replace(/\D/g, '');
  d.serialTrack = ov.querySelector('#pfSerial').checked && !d.byWeight; d.warrantyMonths = Math.max(0, Math.floor(pwrNum(ov.querySelector('#pfWarr').value)));
}

/* ================= sell by weight ================= */
/* A label with a price on it must charge exactly that price, so the weight is worked out with as many decimals as that needs. */
function pwrQtyFor(cents, price){ var q = cents / 100 / price; for(var d = 3; d <= 6; d++){ var f = Math.pow(10, d), r = Math.round(q * f) / f; if(mMul(price, r) === cents) return r; } return Math.round(q * 1e6) / 1e6; }
function pwrWeighAdd(p, qty, cents, set){
  var i = State.cart.find(function(x){ return x.productId === p.id; }), tot = (i && !set ? i.qty : 0) + qty, free = pwrShelfFree(p);
  if(!(qty > 0)) return false;
  if(tot > free + 0.0005){ toast(tr('Only') + ' ' + free + ' ' + (p.unit || 'kg') + ' ' + tr('in stock')); return false; }
  if(!i){ i = { productId:p.id, name:p.name, unitPrice:p.sellPrice, cost:p.costPrice || 0, qty:0, unit:p.unit || 'kg', maxQty:p.stockQty == null ? Infinity : Number(p.stockQty), byWeight:true }; State.cart.push(i); }
  if(cents && (!i.qty || i.scale)){ i.scale = (i.scale || 0) + cents; i.unitPrice = i.pwBase != null ? i.pwBase : i.unitPrice; i.qty = pwrQtyFor(i.scale, i.unitPrice); }
  else { delete i.scale; i.qty = Math.round(tot * 1000) / 1000; }
  renderCartBar(); return true;
}
function pwrWeighSheet(p, now, fromCart){
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(p.name) + '</h2></div><div class="banner" style="display:block;">' + fmtMoney(pwrShelfPrice(p)) + ' ' + tr('for 1') + ' ' + esc(p.unit || 'kg') + '</div>' +
    '<div class="field"><label>' + tr('Weight in') + ' ' + esc(p.unit || 'kg') + '</label><input id="wgQty" type="number" inputmode="decimal" step="0.001" min="0" value="' + (now || '') + '" placeholder="0.500"></div><div id="wgSum" style="font-size:20px;font-weight:800;margin:4px 2px;"></div>' +
    pwrActions([['wgOk', now ? 'Change weight' : 'Add to sale', 'btn-primary']].concat(now ? [['wgRm', 'Remove from sale']] : []).concat([['wgNo', 'Cancel']])), { center:true });
  var q = ov.querySelector('#wgQty'), back = function(){ closeModal(); if(fromCart && State.cart.length) openCartSheet(); };
  function sum(){ var v = pwrNum(q.value); ov.querySelector('#wgSum').textContent = v > 0 ? fmtMoney(mMul(pwrUnitPrice(p, Number(p.sellPrice) || 0, v), v) / 100) : ''; }
  q.addEventListener('input', sum); sum(); q.focus(); try{ q.select(); }catch(e){}
  function ok(){ var v = Math.round(pwrNum(q.value) * 1000) / 1000; if(!(v > 0)){ toast(tr('Enter the weight')); return; } if(pwrWeighAdd(p, v, 0, !!now)) back(); }
  q.addEventListener('keydown', function(e){ if(e.key === 'Enter') ok(); });
  pwrOn(ov, 'wgOk', ok); pwrOn(ov, 'wgNo', back); pwrOn(ov, 'wgRm', function(){ State.cart = State.cart.filter(function(x){ return x.productId !== p.id; }); renderCartBar(); back(); });
}
function pwrScale(){ return Object.assign({ on:false, prefix:'2', kind:'price' }, (State.settings && State.settings.scaleCodes) || {}); }
/** A label from a price printing scale: 13 digits, 2 then one more digit, 5 for the item, 5 for the price in cents or the weight in grams, 1 check digit */
function pwrScaleRead(code){
  var c = pwrScale(); code = String(code || '').trim();
  if(!c.on || !/^2\d{12}$/.test(code) || code.indexOf(c.prefix) !== 0) return null;
  var s = 0; for(var i = 0; i < 12; i++) s += +code[i] * (i % 2 ? 3 : 1); if((10 - s % 10) % 10 !== +code[12]) return null;
  var plu = +code.slice(2, 7), v = +code.slice(7, 12), p = (State.products || []).find(function(x){ return x.byWeight && x.plu && +x.plu === plu; });
  if(!p || !(v > 0) || !(Number(p.sellPrice) > 0)) return null;
  return c.kind === 'weight' ? { p:p, qty:v / 1000 } : { p:p, qty:pwrQtyFor(v, Number(p.sellPrice)), cents:v };
}
var pwrFPB = findProductByBarcode;
findProductByBarcode = function(code){
  var p = pwrFPB.apply(this, arguments); if(p) return p;
  var r = pwrScaleRead(code); if(!r) return p;
  PWR.pend = { id:r.p.id, qty:r.qty, cents:r.cents, at:Date.now() }; return r.p;
};
function pwrOpenWeigh(){
  var c = pwrScale(), l = (State.products || []).filter(function(p){ return p.byWeight; });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Sell by weight') + '</h2></div><div class="banner" style="display:block;">' + tr('Open a product, tick Sold by weight and enter the price for 1 kg. At the till Pesa then asks for the weight. If your scale prints labels with a barcode, switch that on here and give each product its scale item number.') + '</div>' +
    '<label style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input type="checkbox" id="scOn" style="width:auto;"' + (c.on ? ' checked' : '') + '>' + tr('My scale prints barcode labels') + '</label>' +
    '<div class="field-row"><div class="field"><label>' + tr('The label holds') + '</label><select id="scKind"><option value="price"' + (c.kind === 'price' ? ' selected' : '') + '>' + tr('The price') + '</option><option value="weight"' + (c.kind === 'weight' ? ' selected' : '') + '>' + tr('The weight in grams') + '</option></select></div><div class="field"><label>' + tr('Labels start with') + '</label><input id="scPre" maxlength="2" inputmode="numeric" value="' + esc(c.prefix) + '"></div></div>' +
    '<div class="field"><label>' + tr('Try a label: scan or type its number') + '</label><input id="scTry" inputmode="numeric"></div><div id="scRes"></div>' + pwrActions([['scSave', 'Save', 'btn-primary']]) +
    '<div class="section-title">' + tr('Products sold by weight') + ' (' + l.length + ')</div><div class="rowlist">' + l.slice(0, 100).map(function(p){ return pwrRow(esc(p.name), (p.plu ? tr('Scale item') + ' ' + esc(p.plu) : tr('No scale item number')) + ' · ' + (p.stockQty || 0) + ' ' + esc(p.unit || 'kg'), fmtMoney(p.sellPrice), 'data-wp="' + esc(p.id) + '"'); }).join('') + '</div>' + btBack());
  btWireBack(ov);
  function get(){ var pre = ov.querySelector('#scPre').value.trim(); return { on:ov.querySelector('#scOn').checked, kind:ov.querySelector('#scKind').value, prefix:/^2\d?$/.test(pre) ? pre : '2' }; }
  ov.querySelector('#scTry').addEventListener('input', function(e){ var old = State.settings.scaleCodes; State.settings.scaleCodes = Object.assign(get(), { on:true }); var r = pwrScaleRead(e.target.value); State.settings.scaleCodes = old; ov.querySelector('#scRes').innerHTML = e.target.value.length < 13 ? '' : '<div class="banner" style="display:block;">' + (r ? esc(r.p.name) + ' · ' + (Math.round(r.qty * 1000) / 1000) + ' kg · ' + fmtMoney(mMul(r.p.sellPrice, r.qty) / 100) : tr('This label was not understood. Check the settings above and the scale item number on the product.')) + '</div>'; });
  pwrOn(ov, 'scSave', function(){ btSave({ scaleCodes:get() }); toast(tr('Saved')); });
  ov.querySelectorAll('[data-wp]').forEach(function(b){ b.addEventListener('click', function(){ var p = pwrProd(b.getAttribute('data-wp')); if(p){ closeModal(); openProductSheet(p); } }); });
}

/* ================= serial numbers and warranty ================= */
function pwrNeedSerials(){ return (State.cart || []).filter(function(i){ var p = pwrProd(i.productId); return p && p.serialTrack && !i.noSerial && (i.serials || []).length < i.qty; }); }
function pwrSerialNorm(s){ return String(s || '').trim().toUpperCase().replace(/\s+/g, ''); }
function pwrSerialFind(q){
  q = pwrSerialNorm(q); var out = []; if(q.length < 3) return out;
  (State.sales || []).forEach(function(s){ if(s.type === 'refund' || s.type === 'void') return; (s.items || []).forEach(function(it){ (it.serials || []).forEach(function(n){ if(n.indexOf(q) > -1){ var back = saleRefundedQty(s.id)[it.productId || it.name] || 0; out.push({ sale:s, item:it, serial:n, back:back >= it.qty }); } }); }); });
  return out.sort(function(a, b){ return String(b.sale.createdAt).localeCompare(String(a.sale.createdAt)); });
}
function pwrSerialSheet(done, cancel){
  var need = pwrNeedSerials(), boxes = []; need.forEach(function(i){ for(var n = 0; n < Math.min(i.qty, 50); n++) boxes.push({ i:i, n:n }); });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Serial or IMEI numbers') + '</h2></div>' + boxes.map(function(b, k){ return '<div class="field"><label>' + esc(b.i.name) + (b.i.qty > 1 ? ' ' + (b.n + 1) + ' ' + tr('of') + ' ' + b.i.qty : '') + '</label><input data-sn="' + k + '" autocomplete="off" maxlength="40" value="' + esc((b.i.serials || [])[b.n] || '') + '"></div>'; }).join('') +
    pwrActions([['snOk', 'Continue', 'btn-primary'], ['snSkip', 'Sell without a serial number'], ['snNo', 'Cancel']]), { center:true });
  var els = [].slice.call(ov.querySelectorAll('[data-sn]')); if(els[0]) els[0].focus();
  els.forEach(function(e, k){ e.addEventListener('keydown', function(ev){ if(ev.key === 'Enter'){ ev.preventDefault(); if(els[k + 1]) els[k + 1].focus(); else ok(); } }); });
  function ok(){
    var seen = {}, vals = els.map(function(e){ return pwrSerialNorm(e.value); });
    for(var k = 0; k < vals.length; k++){
      if(!vals[k]){ toast(tr('Enter every serial number, or choose Sell without a serial number')); els[k].focus(); return; }
      if(seen[vals[k]]){ toast(tr('The same serial number is entered twice')); els[k].focus(); return; } seen[vals[k]] = 1;
      var was = pwrSerialFind(vals[k]).find(function(x){ return x.serial === vals[k] && !x.back && x.item.productId === boxes[k].i.productId; });
      if(was){ toast(tr('This serial number was already sold on receipt') + ' ' + (was.sale.receiptNo || '')); els[k].focus(); return; }
    }
    need.forEach(function(i){ i.serials = []; }); boxes.forEach(function(b, k){ b.i.serials.push(vals[k]); }); closeModal(); done();
  }
  pwrOn(ov, 'snOk', ok); pwrOn(ov, 'snSkip', function(){ need.forEach(function(i){ i.noSerial = true; }); closeModal(); done(); }); pwrOn(ov, 'snNo', function(){ closeModal(); if(cancel) cancel(); });
}
function pwrOpenSerials(){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Serial numbers and warranty') + '</h2></div><div class="banner" style="display:block;">' + tr('Tick Ask for the serial or IMEI number on a product. Pesa then asks for it at the till, prints it on the receipt and keeps the warranty date here.') + '</div><div class="field"><label>' + tr('Serial or IMEI number') + '</label><input id="snQ" autocomplete="off" placeholder="' + tr('Type at least 3 characters') + '"></div><div id="snList"></div>' + btBack());
  btWireBack(ov);
  ov.querySelector('#snQ').addEventListener('input', function(e){
    var q = e.target.value, l = pwrSerialFind(q).slice(0, 40), t = todayKey();
    ov.querySelector('#snList').innerHTML = q.trim().length < 3 ? '' : l.length ? '<div class="rowlist">' + l.map(function(x){ return pwrRow(esc(x.serial) + ' · ' + esc(x.item.name), esc(x.sale.receiptNo || '') + ' · ' + esc(fmtDateTime(x.sale.createdAt)) + (x.sale.customerName ? ' · ' + esc(x.sale.customerName) : '') + '<br>' + (x.back ? tr('Refunded') : x.item.warrantyUntil ? (x.item.warrantyUntil >= t ? tr('Under warranty until') : tr('Warranty ended on')) + ' ' + esc(fmtDateNice(x.item.warrantyUntil)) : tr('No warranty recorded')), '', 'data-sns="' + esc(x.sale.id) + '"'); }).join('') + '</div>' : '<div class="empty" style="padding:12px 0;">' + tr('Not found on any sale') + '</div>';
    ov.querySelectorAll('[data-sns]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openSaleDetailSheet(b.getAttribute('data-sns')); }); });
  });
}

/* ================= money held for customers ================= */
function pwrDeposit(d){ return pwrPut('depositLog', null, Object.assign({ createdAt:new Date().toISOString(), by:pwrMe(), tillId:State.till && State.till.current ? State.till.current.id : null }, d)); }
/** Books: money in for a lay by or a voucher is owed to the customer until the goods are handed over. Use of it is booked by the sale itself. */
function pwrDepositJournal(d, ctx){
  var A = acctC(d.amount); if(!(A > 0)) return null;
  var src = { cash:'1000', card:'1030', wallet:'1010', bank:'1020' }[d.method] || '1040', L = null, own = d.kind === 'layby' ? '2200' : '2210';
  if(d.type === 'pay' || d.type === 'sell') L = [acctLine(src, A, 0), acctLine(own, 0, A)];
  else if(d.type === 'refund') L = [acctLine(own, A, 0), acctLine(src, 0, A)];
  else if(d.type === 'tocredit') L = [acctLine('2200', A, 0), acctLine('2210', 0, A)];
  if(!L) return null;   // use and back are booked by the sale or the refund
  return { id:'DEP-' + d.id, date:ctx.dateKey(d.createdAt), kind:'DEPOSIT', ref:d.no || d.id, memo:({ pay:'Lay by payment', sell:'Gift voucher sold', refund:'Money given back', tocredit:'Lay by moved to store credit' })[d.type] + ' ' + (d.no || '') + (d.name ? ' ' + d.name : ''), lines:L, flags:[] };
}
/* small slip for a lay by or a voucher, with the normal preview first */
async function pwrSlip(title, rows, foot){
  if(!(await ensureJsPDF())){ toast(tr('The PDF engine could not load, check your connection and try again')); return; }
  var lines = []; rows.forEach(function(r){ lines.push(r); });
  var lg = safeImg(State.settings.logoDataUrl), lm = State.settings.logoImgMeta || {}, lh = lg ? 14 : 0, lw = lg ? (lm.w && lm.h ? lh * lm.w / lm.h : 14) : 0; if(lw > 50){ lh = 50 * lh / lw; lw = 50; }
  var h = 46 + lines.length * 6 + 16 + (lg ? lh + 4 : 0), doc = new window.jspdf.jsPDF({ unit:'mm', format:[80, Math.max(90, h)] }), y = 10, W = 80;
  if(lg){ try{ doc.addImage(lg, logoImgType(lg), (W - lw) / 2, 5, lw, lh); y = 5 + lh + 7; }catch(e){} }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(String(btShop()).slice(0, 30), W / 2, y, { align:'center' }); y += 7;
  doc.setFontSize(11); doc.text(title, W / 2, y, { align:'center' }); y += 6; doc.setFontSize(9);
  lines.forEach(function(r){ doc.setFont('helvetica', r[2] ? 'bold' : 'normal'); var l = doc.splitTextToSize(String(r[0]), r[1] ? 46 : 70); doc.text(l[0], 5, y); if(r[1]) doc.text(String(r[1]), W - 5, y, { align:'right' }); y += 5.5; });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.splitTextToSize(foot || '', 70).forEach(function(l){ y += 3.5; doc.text(l, W / 2, y, { align:'center' }); });
  printPdfDoc(doc);
}
function pwrWa(phone, text){ var ph = phone ? normalizeNamPhone(phone) : ''; window.open('https://wa.me/' + (ph || '') + '?text=' + encodeURIComponent(text), '_blank'); }

/* ================= lay by ================= */
function pwrLaybyOpen(){ return (State.laybys || []).filter(function(l){ return l.status === 'open'; }); }
function pwrLaybyHeld(pid){ var t = 0; pwrLaybyOpen().forEach(function(l){ (l.items || []).forEach(function(i){ if(i.productId === pid) t += Number(i.qty) || 0; }); }); return t; }
if(typeof shopHeldQty === 'function'){ var pwrSHQ = shopHeldQty; shopHeldQty = function(pid){ return pwrSHQ.apply(this, arguments) + pwrLaybyHeld(pid); }; }
function pwrLaybyLog(id){ return (State.depositLog || []).filter(function(d){ return d.kind === 'layby' && d.refId === id; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); }); }
function pwrLaybyPaid(id){ var c = 0; pwrLaybyLog(id).forEach(function(d){ c += (d.type === 'pay' ? 1 : -1) * mC(d.amount); }); return c / 100; }
function pwrLaybyPay(l, amt, method){
  amt = mRound2(amt); var left = mRound2(l.total - pwrLaybyPaid(l.id)); if(!(amt > 0) || amt > left) return false;
  pwrDeposit({ kind:'layby', type:'pay', refId:l.id, no:l.no, name:l.name, amount:amt, method:method }); if(method === 'cash'){ pwrTill(amt); try{ openCashDrawer(false); }catch(e){} }
  pwrLog('layby', l.id, 'Payment of ' + fmtMoney(amt) + ' on ' + l.no); return true;
}
function pwrNewLayby(){
  if(!State.cart.length) return;
  if(State.cart.some(function(i){ return i.channelLogId || i.shopRef || i.loyaltyPts; })){ toast(tr('An online order or a sale with loyalty points cannot go on lay by')); return; }
  var total = cartTotal(), d = new Date(); d.setMonth(d.getMonth() + 3); var min = Number(State.settings.laybyMinPct); if(!isFinite(min)) min = 20;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('New lay by') + ' ' + fmtMoney(total) + '</h2></div><div class="banner" style="display:block;">' + tr('The goods are held for the customer and the prices stay as they are now. The sale is recorded when everything is paid and the goods are handed over.') + '</div>' +
    '<div class="field"><label>' + tr('Customer') + '</label><select id="lbCust"><option value="">' + tr('New customer') + '</option>' + State.customers.map(function(c){ return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
    '<div id="lbNew"><div class="field"><label>' + tr('Name') + '</label><input id="lbName" maxlength="80"></div><div class="field"><label>' + tr('Phone') + '</label><input id="lbPhone" type="tel" maxlength="20"></div></div>' +
    '<div class="field-row"><div class="field"><label>' + tr('Deposit now') + '</label><input id="lbDep" type="number" inputmode="decimal" step="0.01" min="0" value="' + mRound2(total * min / 100).toFixed(2) + '"></div><div class="field"><label>' + tr('Pay everything by') + '</label><input id="lbDue" type="date" min="' + todayKey() + '" value="' + todayKey(d) + '"></div></div>' + pwrMethodHtml('lbHow') +
    '<div style="font-size:12px;color:var(--text-muted);">' + tr('Write your own lay by terms down for customers. The rules that apply, and when VAT is due on deposits, are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.') + '</div>' + pwrActions([['lbOk', 'Start the lay by', 'btn-primary'], ['lbNo', 'Back to the sale']]));
  var c = ov.querySelector('#lbCust'); c.addEventListener('change', function(){ ov.querySelector('#lbNew').style.display = c.value ? 'none' : ''; });
  pwrOn(ov, 'lbNo', function(){ closeModal(); openChargeSheet(); });
  pwrOn(ov, 'lbOk', function(){
    var cu = State.customers.find(function(x){ return x.id === c.value; }), name = cu ? cu.name : ov.querySelector('#lbName').value.trim(), phone = cu ? cu.phone || '' : ov.querySelector('#lbPhone').value.trim(), dep = mRound2(pwrNum(ov.querySelector('#lbDep').value)), due = ov.querySelector('#lbDue').value;
    if(!name){ toast(tr('Enter the customer’s name')); return; } if(!(dep > 0)){ toast(tr('Enter the deposit')); return; } if(dep > total){ toast(tr('The deposit is more than the total')); return; } if(!due || due < todayKey()){ toast(tr('Choose a date from today on')); return; }
    if(!uiOnce('layby', 2000)) return;
    var how = ov.querySelector('#lbHow').value, doc = { no:'LB-' + pwrCode(5), customerId:cu ? cu.id : null, name:name, phone:phone, total:total, due:due, status:'open', createdAt:new Date().toISOString(), by:pwrMe(), branchId:(State.settings.currentBranchId && State.settings.currentBranchId !== 'all') ? State.settings.currentBranchId : null,
      items:State.cart.map(function(i){ var o = { productId:i.productId, name:i.name, qty:i.qty, unitPrice:i.unitPrice, cost:i.cost || 0, unit:i.unit || '', taxCategory:(pwrProd(i.productId) || i).taxCategory || 'STANDARD' }; ['promo', 'discount', 'discountBy', 'byWeight', 'serials', 'noSerial'].forEach(function(k){ if(i[k]) o[k] = i[k]; }); return o; }) };
    var id = pwrPut('laybys', null, doc), l = Object.assign({ id:id }, doc);
    pwrLaybyPay(l, dep, how); pwrLog('layby', id, 'Lay by ' + doc.no + ' for ' + name + ', ' + fmtMoney(total));
    cartWatchPaid();
    State.cart = []; closeModal(); renderCartBar(); toast(tr('Lay by started') + ' ' + doc.no); pwrLaybySheet(id);
  });
}
function pwrLaybyText(l){
  var paid = pwrLaybyPaid(l.id), left = mRound2(l.total - paid);
  return btShop() + '\n' + tr('Lay by') + ' ' + l.no + '\n' + l.name + '\n\n' + l.items.filter(function(i){ return i.unitPrice > 0; }).map(function(i){ return i.qty + ' x ' + i.name; }).join('\n') + '\n\n' + tr('Total') + ': ' + fmtMoney(l.total) + '\n' + tr('Paid so far') + ': ' + fmtMoney(paid) + '\n' + tr('Still to pay') + ': ' + fmtMoney(left) + '\n' + tr('Pay by') + ': ' + fmtDateNice(l.due);
}
function pwrOpenLaybys(){
  var l = pwrLaybyOpen().sort(function(a, b){ return String(a.due).localeCompare(String(b.due)); }), done = (State.laybys || []).filter(function(x){ return x.status !== 'open'; }).sort(function(a, b){ return String(b.closedAt).localeCompare(String(a.closedAt)); }).slice(0, 20), t = todayKey(), held = 0, owe = 0;
  l.forEach(function(x){ var p = pwrLaybyPaid(x.id); held = mRound2(held + p); owe = mRound2(owe + x.total - p); });
  var row = function(x){ var p = pwrLaybyPaid(x.id); return pwrRow(esc(x.name) + ' · ' + esc(x.no), x.status === 'open' ? fmtMoney(p) + ' ' + tr('paid of') + ' ' + fmtMoney(x.total) + '<br>' + (x.due < t ? '<b style="color:var(--danger);">' + tr('Overdue since') + '</b>' : tr('Pay by')) + ' ' + esc(fmtDateNice(x.due)) : tr(x.status === 'done' ? 'Handed over' : 'Cancelled') + (x.receiptNo ? ' · ' + esc(x.receiptNo) : ''), x.status === 'open' ? fmtMoney(x.total - p) : fmtMoney(x.total), 'data-lb="' + esc(x.id) + '"'); };
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Lay by') + '</h2></div><div class="tillcard"><div class="tillrow"><span class="l">' + tr('Deposits you hold') + '</span><span class="v num">' + fmtMoney(held) + '</span></div><div class="tillrow"><span class="l">' + tr('Still to be paid') + '</span><span class="v num">' + fmtMoney(owe) + '</span></div></div>' +
    (l.length ? '<div class="rowlist">' + l.map(row).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('No open lay bys. Put the goods in the cart, tap Charge, then Put this on lay by.') + '</div>') + (done.length ? '<div class="section-title">' + tr('Finished') + '</div><div class="rowlist">' + done.map(row).join('') + '</div>' : '') + btBack());
  btWireBack(ov); ov.querySelectorAll('[data-lb]').forEach(function(b){ b.addEventListener('click', function(){ pwrLaybySheet(b.getAttribute('data-lb')); }); });
}
function pwrLaybySheet(id){
  var l = (State.laybys || []).find(function(x){ return x.id === id; }); if(!l) return;
  var paid = pwrLaybyPaid(id), left = mRound2(l.total - paid), open = l.status === 'open';
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(l.name) + ' · ' + esc(l.no) + '</h2></div><div class="tillcard"><div class="tillrow"><span class="l">' + tr('Total') + '</span><span class="v num">' + fmtMoney(l.total) + '</span></div>' + (open ? '<div class="tillrow"><span class="l">' + tr('Paid so far') + '</span><span class="v num">' + fmtMoney(paid) + '</span></div><div class="tillrow grand"><span class="l">' + tr('Still to pay') + '</span><span class="v num">' + fmtMoney(left) + '</span></div><div class="tillrow"><span class="l">' + tr('Pay by') + '</span><span class="v">' + esc(fmtDateNice(l.due)) + '</span></div>' : '<div class="tillrow"><span class="l">' + tr(l.status === 'done' ? 'Handed over' : 'Cancelled') + '</span><span class="v">' + esc(l.receiptNo || '') + '</span></div>') + '</div>' +
    '<div class="rowlist">' + l.items.map(function(i){ return pwrRow(esc(i.name), i.qty + ' x ' + fmtMoney(i.unitPrice), fmtMoney(mMul(i.unitPrice, i.qty) / 100)); }).join('') + '</div><div class="section-title">' + tr('Payments') + '</div><div class="rowlist">' + pwrLaybyLog(id).filter(function(d){ return d.type !== 'use'; }).map(function(d){ return pwrRow(tr({ pay:'Payment', refund:'Money given back', tocredit:'Moved to store credit' }[d.type] || d.type), esc(fmtDateTime(d.createdAt)) + (d.method ? ' · ' + pwrMethodName(d.method) : '') + ' · ' + esc(d.by || ''), fmtMoney(d.type === 'pay' ? d.amount : -d.amount)); }).join('') + '</div>' +
    (open && left > 0 ? '<div class="field-row" style="margin-top:12px;"><div class="field"><label>' + tr('Payment now') + '</label><input id="lbAmt" type="number" inputmode="decimal" step="0.01" min="0" max="' + left + '" placeholder="' + left.toFixed(2) + '"></div>' + pwrMethodHtml('lbM') + '</div>' : '') +
    pwrActions([].concat(open && left > 0 ? [['lbPay', 'Take payment', 'btn-primary']] : []).concat(open && left <= 0 ? [['lbDone', 'Hand over the goods', 'btn-primary']] : []).concat([['lbWa', 'Send on WhatsApp'], ['lbPrint', 'Print slip']]).concat(open ? [['lbCancel', 'Cancel this lay by', 'btn-danger']] : []).concat([['lbList', 'All lay bys']])));
  pwrOn(ov, 'lbList', function(){ closeModal(); pwrOpenLaybys(); });
  pwrOn(ov, 'lbWa', function(){ pwrWa(l.phone, pwrLaybyText(l)); });
  pwrOn(ov, 'lbPrint', function(){ pwrSlip(tr('Lay by') + ' ' + l.no, [[l.name, '', 1]].concat(l.items.map(function(i){ return [i.qty + ' x ' + i.name, fmtMoney(mMul(i.unitPrice, i.qty) / 100)]; })).concat([[tr('Total'), fmtMoney(l.total), 1], [tr('Paid so far'), fmtMoney(open ? paid : l.total)], [tr('Still to pay'), fmtMoney(open ? left : 0), 1], [tr('Pay by'), l.due]]), tr('This is not a tax invoice. The receipt is made when the goods are handed over.')); });
  pwrOn(ov, 'lbPay', function(){ var a = pwrNum(ov.querySelector('#lbAmt').value); if(!(a > 0)){ toast(tr('Enter the amount')); return; } if(a > left){ toast(tr('That is more than what is still to be paid')); return; } if(!uiOnce('lbpay' + id, 1500)) return; pwrLaybyPay(l, a, ov.querySelector('#lbM').value); toast(tr('Payment recorded')); pwrLaybySheet(id); });
  pwrOn(ov, 'lbDone', function(){ pwrLaybyFinish(l); });
  pwrOn(ov, 'lbCancel', function(){ askApprovalSheet(tr('Approve cancelling this lay by'), function(ap){ pwrLaybyCancelSheet(l, ap); }); });
}
function pwrLaybyFinish(l){
  if(State.cart.length){ toast(tr('Finish or clear the sale in the cart first')); return; }
  if(l.status !== 'open' || mRound2(l.total - pwrLaybyPaid(l.id)) > 0) return;
  State.cart = l.items.map(function(i){ return Object.assign({ fixed:true, maxQty:Infinity }, JSON.parse(JSON.stringify(i))); });
  var go = function(){
    finalizeSale('voucher', State.customers.find(function(c){ return c.id === l.customerId; }) || null, { laybyId:l.id, laybyNo:l.no, payerName:l.name, voucher:{ platform:'Lay by', code:l.no, amount:l.total, face:l.total, kind:'layby' } });
    if(State.cart.length){ State.cart = []; renderCartBar(); toast(tr('Could not finish it. Try again.')); }
  };
  if(pwrNeedSerials().length) pwrSerialSheet(go, function(){ State.cart = []; renderCartBar(); }); else go();
}
function pwrLaybyCancelSheet(l, ap){
  var paid = pwrLaybyPaid(l.id);
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Cancel') + ' ' + esc(l.no) + '</h2></div><div class="banner" style="display:block;">' + tr('The customer has paid') + ' <b>' + fmtMoney(paid) + '</b>. ' + tr('The goods go back to normal stock and the whole amount goes back to the customer.') + '</div>' + pwrMethodHtml('lcM', 'Give the money back by') + pwrActions([['lcMoney', 'Give the money back', 'btn-danger'], ['lcCredit', 'Give store credit instead', 'btn-primary'], ['lcNo', 'Keep the lay by']]));
  function end(why){ pwrPatch('laybys', l.id, { status:'cancelled', closedAt:new Date().toISOString(), cancelledBy:ap.name }); pwrLog('layby', l.id, 'Cancelled ' + l.no + ', ' + why + ' (approved by ' + ap.name + ')'); }
  pwrOn(ov, 'lcNo', function(){ pwrLaybySheet(l.id); });
  pwrOn(ov, 'lcMoney', function(){ if(!uiOnce('lbc' + l.id, 3000)) return; var m = ov.querySelector('#lcM').value; pwrDeposit({ kind:'layby', type:'refund', refId:l.id, no:l.no, name:l.name, amount:paid, method:m }); if(m === 'cash') pwrTill(-paid); end(fmtMoney(paid) + ' given back'); toast(tr('Lay by cancelled')); pwrLaybySheet(l.id); });
  pwrOn(ov, 'lcCredit', function(){ if(!uiOnce('lbc' + l.id, 3000)) return; var g = pwrGiftNew('credit', l.name, l.phone, paid, ''); pwrDeposit({ kind:'layby', type:'tocredit', refId:l.id, giftId:g.id, no:l.no, name:l.name, amount:paid }); end(fmtMoney(paid) + ' to store credit'); pwrGiftSlip(g.id, true); });
}
function pwrAfterSale(sale){
  var v = sale.voucher; if(!v || !v.kind) return;
  if(v.kind === 'gift'){ var g = pwrGiftFind(v.code); if(g) pwrDeposit({ kind:'gift', type:'use', giftId:g.id, no:g.code, amount:Math.abs(v.amount), receiptNo:sale.receiptNo || '' }); }
  else if(v.kind === 'layby' && sale.laybyId){ pwrDeposit({ kind:'layby', type:'use', refId:sale.laybyId, no:sale.laybyNo, name:sale.payerName || '', amount:Math.abs(v.amount), receiptNo:sale.receiptNo || '' }); pwrPatch('laybys', sale.laybyId, { status:'done', closedAt:new Date().toISOString(), receiptNo:sale.receiptNo || '' }); }
}

/* ================= gift vouchers and store credit ================= */
function pwrGiftFind(code){ var c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length < 6 ? null : (State.giftCards || []).find(function(g){ return g.code.replace(/[^A-Z0-9]/g, '') === c; }) || null; }
function pwrGiftBalance(id){ var c = 0; (State.depositLog || []).forEach(function(d){ if(d.giftId !== id) return; c += (d.type === 'use' || (d.kind === 'gift' && d.type === 'refund') ? -1 : 1) * mC(d.amount); }); return c / 100; }
function pwrGiftExpired(g){ return !!(g.expires && g.expires < todayKey()); }
function pwrGiftNew(source, name, phone, amount, expires){ var c = pwrCode(8), doc = { code:'GV-' + c.slice(0, 4) + '-' + c.slice(4), source:source, name:name || '', phone:phone || '', amount:amount, expires:expires || '', createdAt:new Date().toISOString(), by:pwrMe() }; return Object.assign({ id:pwrPut('giftCards', null, doc) }, doc); }
function pwrOpenGifts(){
  var all = (State.giftCards || []).map(function(g){ return { g:g, b:pwrGiftBalance(g.id) }; }).sort(function(a, b){ return String(b.g.createdAt).localeCompare(String(a.g.createdAt)); }), owe = all.reduce(function(a, x){ return a + mC(x.b); }, 0) / 100;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Gift vouchers and store credit') + '</h2></div><div class="tillcard"><div class="tillrow grand"><span class="l">' + tr('Not used yet, you still owe') + '</span><span class="v num">' + fmtMoney(owe) + '</span></div></div><div class="banner" style="display:block;">' + tr('To use one at the till: Charge, Customer has a voucher, then Our gift voucher or store credit. To give a refund as store credit, tick it on the refund screen. A code works on another device once both devices have synced.') + '</div>' +
    '<div class="field"><input id="gfQ" placeholder="' + tr('Search a code or a name') + '"></div><div id="gfL"></div>' + pwrActions([['gfNew', 'Sell a gift voucher', 'btn-primary']]) + btBack());
  btWireBack(ov); pwrOn(ov, 'gfNew', pwrGiftSell);
  function paint(){ var q = ov.querySelector('#gfQ').value.toLowerCase().replace(/[^a-z0-9 ]/g, ''); var l = all.filter(function(x){ return !q || (x.g.code + ' ' + x.g.name).toLowerCase().replace(/[^a-z0-9 ]/g, '').indexOf(q) > -1; }).slice(0, 60);
    ov.querySelector('#gfL').innerHTML = l.length ? '<div class="rowlist">' + l.map(function(x){ return pwrRow(esc(x.g.code), tr(x.g.source === 'sold' ? 'Gift voucher' : 'Store credit') + (x.g.name ? ' · ' + esc(x.g.name) : '') + ' · ' + esc(fmtDateNice(todayKey(new Date(x.g.createdAt)))) + (pwrGiftExpired(x.g) ? ' · ' + tr('Expired') : ''), fmtMoney(x.b), 'data-gf="' + esc(x.g.id) + '"'); }).join('') + '</div>' : '<div class="empty" style="padding:12px 0;">' + tr('Nothing here yet.') + '</div>';
    ov.querySelectorAll('[data-gf]').forEach(function(b){ b.addEventListener('click', function(){ pwrGiftSlip(b.getAttribute('data-gf')); }); }); }
  ov.querySelector('#gfQ').addEventListener('input', paint); paint();
}
function pwrGiftSell(){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Sell a gift voucher') + '</h2></div><div class="field"><label>' + tr('Amount') + '</label><input id="gsA" type="number" inputmode="decimal" step="0.01" min="0"></div><div class="field"><label>' + tr('For (name, optional)') + '</label><input id="gsN" maxlength="80"></div><div class="field"><label>' + tr('Phone (optional)') + '</label><input id="gsP" type="tel" maxlength="20"></div><div class="field"><label>' + tr('Expires (optional)') + '</label><input id="gsE" type="date" min="' + todayKey() + '"></div>' + pwrMethodHtml('gsM') +
    '<div style="font-size:12px;color:var(--text-muted);">' + tr('A voucher is not a sale yet. The sale and its VAT are recorded when it is used. This, and any expiry date you set, is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.') + '</div>' + pwrActions([['gsOk', 'Record the money and make the voucher', 'btn-primary'], ['gsNo', 'Back']]));
  pwrOn(ov, 'gsNo', function(){ closeModal(); pwrOpenGifts(); });
  pwrOn(ov, 'gsOk', function(){ var a = mRound2(pwrNum(ov.querySelector('#gsA').value)), m = ov.querySelector('#gsM').value; if(!(a > 0) || a > 100000){ toast(tr('Enter the amount')); return; } if(!uiOnce('gift', 2000)) return;
    var g = pwrGiftNew('sold', ov.querySelector('#gsN').value.trim(), ov.querySelector('#gsP').value.trim(), a, ov.querySelector('#gsE').value); pwrDeposit({ kind:'gift', type:'sell', giftId:g.id, no:g.code, name:g.name, amount:a, method:m }); if(m === 'cash'){ pwrTill(a); try{ openCashDrawer(false); }catch(e){} }
    pwrLog('gift', g.id, 'Gift voucher ' + g.code + ' sold for ' + fmtMoney(a)); pwrGiftSlip(g.id, true); });
}
function pwrGiftSlip(id, fresh){
  var g = (State.giftCards || []).find(function(x){ return x.id === id; }); if(!g) return; var b = pwrGiftBalance(id), kind = tr(g.source === 'sold' ? 'Gift voucher' : 'Store credit');
  var ov = openSheet('<div class="sheet-head"><h2>' + kind + '</h2></div><div class="tillcard" style="text-align:center;"><div style="font-size:24px;font-weight:800;letter-spacing:1px;" id="gvCode">' + esc(g.code) + '</div><div style="font-size:20px;margin-top:6px;" class="num">' + fmtMoney(b) + '</div><div style="font-size:12.5px;color:var(--text-muted);">' + esc(g.name || '') + (g.expires ? ' · ' + tr('Use by') + ' ' + esc(fmtDateNice(g.expires)) : '') + '</div></div>' + (fresh ? '<div class="banner" style="display:block;">' + tr('Give the customer this code. Whoever has the code can spend it, so keep it private.') + '</div>' : '') +
    '<div class="rowlist">' + (State.depositLog || []).filter(function(d){ return d.giftId === id; }).sort(function(a, c){ return String(a.createdAt).localeCompare(String(c.createdAt)); }).map(function(d){ return pwrRow(tr({ sell:'Sold', use:'Used', back:'Refund put on it', tocredit:'From a lay by' }[d.type] || d.type), esc(fmtDateTime(d.createdAt)) + (d.receiptNo ? ' · ' + esc(d.receiptNo) : ''), fmtMoney(d.type === 'use' ? -d.amount : d.amount)); }).join('') + '</div>' + pwrActions([['gvPrint', 'Print', 'btn-primary'], ['gvWa', 'Send on WhatsApp'], ['gvAll', 'All vouchers']]));
  pwrOn(ov, 'gvPrint', function(){ pwrSlip(kind, [[g.code, '', 1], [tr('Worth'), fmtMoney(b), 1]].concat(g.name ? [[tr('For'), g.name]] : []).concat(g.expires ? [[tr('Use by'), g.expires]] : []), tr('Show this code when you pay. Keep it private.')); });
  pwrOn(ov, 'gvWa', function(){ pwrWa(g.phone, btShop() + '\n' + kind + ' ' + fmtMoney(b) + '\n' + tr('Code') + ': ' + g.code + (g.expires ? '\n' + tr('Use by') + ' ' + fmtDateNice(g.expires) : '')); });
  pwrOn(ov, 'gvAll', function(){ closeModal(); pwrOpenGifts(); });
}
/* refunds as store credit. Goods from a lay by were paid from deposits, so their refund always goes to store credit. */
function pwrRefundHtml(sale, isVoid){ if(isVoid || sale.paymentMethod === 'credit') return ''; if(sale.voucher && sale.voucher.kind === 'layby') return '<div class="banner" style="display:block;">' + tr('This was a lay by, so the refund goes to store credit.') + '</div>'; return '<div class="field"><label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="rfCredit" style="width:auto;">' + tr('Give store credit instead of money') + '</label></div>'; }
var pwrRB = refundBuild;
refundBuild = function(sale, picks, reason, kind){
  var r = pwrRB.apply(this, arguments), lay = sale.voucher && sale.voucher.kind === 'layby';
  if(lay || (PWR.refCredit && kind !== 'void' && sale.paymentMethod !== 'credit')){ r.paymentMethod = 'voucher'; delete r.payments; r.voucher = { platform:'Store credit', kind:'gift', code:PWR.refCode || '', amount:r.total }; }
  return r;
};
var pwrRS = refundSale;
refundSale = function(sale, picks, reason, kind, approver){
  var was = sale.voucher || {}, fresh = was.kind === 'layby' || (PWR.refCredit && kind !== 'void' && sale.paymentMethod !== 'credit'), g = null;
  if(fresh){ g = pwrGiftNew('refund', sale.customerName || sale.payerName || '', '', 0, ''); PWR.refCode = g.code; }
  try{
    var res = pwrRS.apply(this, arguments), v = res.rec.voucher;
    if(v && v.kind === 'gift'){ g = g || pwrGiftFind(v.code); if(g) pwrDeposit({ kind:'gift', type:'back', giftId:g.id, no:g.code, amount:Math.abs(v.amount), receiptNo:res.rec.receiptNo || '' }); }
    if(fresh){ pwrPatch('giftCards', g.id, { amount:Math.abs(v.amount) }); res.gift = g; }
    var lim = pwrAlertCfg().refund; if(Math.abs(res.rec.total) >= lim) pwrPush(tr('Refund of') + ' ' + fmtMoney(Math.abs(res.rec.total)), (sale.receiptNo || '') + ' · ' + pwrMe());
    return res;
  } finally { PWR.refCode = ''; }
};

/* ================= bank matching ================= */
function pwrCanBank(){ return isManagerOrOwner() || secRoleNow() === 'finance'; }
function pwrCsv(text){
  text = String(text || '').replace(/^\uFEFF/, ''); var head = text.split(/\r?\n/).slice(0, 15).join('\n'), sep = ',', most = 0;
  ['\t', ';', ',', '|'].forEach(function(s){ var n = head.split(s).length; if(n > most){ most = n; sep = s; } });
  var rows = [], r = [], c = '', q = false;
  for(var i = 0; i < text.length; i++){ var ch = text[i];
    if(q){ if(ch === '"'){ if(text[i + 1] === '"'){ c += '"'; i++; } else q = false; } else c += ch; }
    else if(ch === '"') q = true; else if(ch === sep){ r.push(c.trim()); c = ''; } else if(ch === '\n'){ r.push(c.trim()); rows.push(r); r = []; c = ''; } else if(ch !== '\r') c += ch; }
  if(c || r.length){ r.push(c.trim()); rows.push(r); } return rows;
}
function pwrBankAmt(v){
  var s = String(v == null ? '' : v).trim(); if(!s || !/\d/.test(s) || /[a-z]{3,}/i.test(s.replace(/NAD|ZAR/gi, ''))) return null;
  var neg = /^\(.*\)$/.test(s) || /-\s*$/.test(s) || /^\s*(?:N\$|R|NAD)?\s*-/.test(s) || /\bdr\b/i.test(s); s = s.replace(/[^\d.,]/g, '');
  if(/,\d{1,2}$/.test(s) && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  var n = parseFloat(s); return isFinite(n) ? (neg ? -n : n) : null;
}
var PWR_MON = { jan:1, feb:2, mar:3, mrt:3, apr:4, may:5, mei:5, jun:6, jul:7, aug:8, sep:9, oct:10, okt:10, nov:11, dec:12, des:12 };
function pwrBankDate(v, mdy){
  var s = String(v || '').trim(), m, y, mo, d;
  if((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s)) || (m = /^(20\d\d)(\d\d)(\d\d)$/.exec(s))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if((m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4}|\d{2})\b/.exec(s))){ d = +m[mdy ? 2 : 1]; mo = +m[mdy ? 1 : 2]; y = +m[3]; }
  else if((m = /^(\d{1,2})[-\/ ]?([A-Za-z]{3})[a-z]*[-\/ ,]*(\d{4}|\d{2})\b/.exec(s))){ d = +m[1]; mo = PWR_MON[m[2].toLowerCase()]; y = +m[3]; }
  else if(/^[34]\d{4}(?:\.\d+)?$/.test(s) || /^5\d{4}$/.test(s)){ var x = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); y = x.getUTCFullYear(); mo = x.getUTCMonth() + 1; d = x.getUTCDate(); }
  else return '';
  if(y < 100) y += 2000; var t = new Date(y, mo - 1, d); return t.getMonth() === mo - 1 && t.getDate() === d && y > 2000 && y < 2100 ? todayKey(t) : '';
}
/** Reads a bank statement file: finds the heading row, then date, description and amount (one column, or money in and money out). */
function pwrBankRead(text){
  var rows = pwrCsv(text), col = null, at = -1;
  for(var i = 0; i < Math.min(rows.length, 40) && !col; i++){
    var h = rows[i].map(function(x){ return x.toLowerCase(); }), f = function(re, no){ return h.findIndex(function(x){ return re.test(x) && !(no && no.test(x)); }); }, c = { d:f(/date|datum/), t:f(/descr|detail|narrat|particular|transaction|reference|beskryw|omskryw/, /date|amount|bedrag|type|code|id\b/), a:f(/amount|bedrag|value/, /date|balance|saldo/), o:f(/debit|paid out|money out|withdraw|debiet/), n:f(/credit|paid in|money in|deposit|krediet/) };
    if(c.d > -1 && (c.a > -1 || (c.o > -1 && c.n > -1))){ col = c; at = i; }
  }
  if(!col){   // no headings: the first column that reads as a date, the first amount after it, the longest text
    var r0 = rows.find(function(r){ return r.some(function(x){ return pwrBankDate(x); }) && r.length > 2; }); if(!r0) return { lines:[], bad:rows.length };
    var dI = r0.findIndex(function(x){ return !!pwrBankDate(x); }), aI = r0.findIndex(function(x, k){ return k !== dI && pwrBankAmt(x) != null && /\d[.,]\d\d/.test(x); }), tI = -1; r0.forEach(function(x, k){ if(k !== dI && k !== aI && /[a-z]/i.test(x) && (tI < 0 || x.length > r0[tI].length)) tI = k; }); col = { d:dI, t:tI, a:aI, o:-1, n:-1 };
  }
  var body = rows.slice(at + 1), mdy = body.some(function(r){ var m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/.exec(r[col.d] || ''); return m && +m[2] > 12; }), out = [], bad = 0, seen = {};
  body.forEach(function(r){
    var d = pwrBankDate(r[col.d], mdy), a = null;
    if(col.a > -1) a = pwrBankAmt(r[col.a]);
    if(a == null && col.o > -1 && col.n > -1){ var o = pwrBankAmt(r[col.o]), n = pwrBankAmt(r[col.n]); if(o || n) a = Math.abs(n || 0) - Math.abs(o || 0); }
    if(!d || !a){ if(r.join('')) bad++; return; }
    var t = String(col.t > -1 ? r[col.t] : '').replace(/\s+/g, ' ').slice(0, 160), k = d + '|' + mC(a) + '|' + t.toLowerCase(); seen[k] = (seen[k] || 0) + 1;
    out.push({ id:'b' + sha256Pure(k + '|' + seen[k]).slice(0, 24), date:d, desc:t, amount:mC(a) / 100 });
  });
  return { lines:out, bad:bad };
}
/* what Pesa expects to see on the bank statement: + in, - out, in cents */
function pwrBankCands(ledgers){
  var out = [], day = {}, dk = function(x){ return x.date || todayKey(new Date(x.createdAt)); }, add = function(k, d, c, t){ if(c) out.push({ k:k, d:d, c:c, t:t }); };
  (State.sales || []).forEach(function(s){ var d = dk(s); if(s.cashBack) day[d] = (day[d] || 0) + mC(s.cashBack); salePayParts(s).forEach(function(q, i){ if(q.method === 'card') day[d] = (day[d] || 0) + mC(q.amount); else if(q.method === 'wallet') add('sale:' + s.id + ':' + i, d, mC(q.amount), (s.receiptNo || tr('Sale')) + ' · ' + (q.walletProvider || tr('Mobile wallet')) + (s.payRef ? ' · ' + s.payRef : '')); }); });
  (State.depositLog || []).forEach(function(x){ if(['pay', 'sell', 'refund'].indexOf(x.type) < 0) return; var c = mC(x.amount) * (x.type === 'refund' ? -1 : 1), d = dk(x); if(x.method === 'card') day[d] = (day[d] || 0) + c; else if(x.method === 'bank' || x.method === 'wallet') add('dep:' + x.id, d, c, (x.no || '') + ' ' + (x.name || '')); });
  Object.keys(ledgers || {}).forEach(function(cid){ var cu = State.customers.find(function(x){ return x.id === cid; }) || {}; (ledgers[cid] || []).forEach(function(e){ if(e.type === 'payment' && !/cash/i.test(e.method || '')) add('cust:' + e.id, dk(e), mC(e.amount), tr('Payment from') + ' ' + (cu.name || '')); }); });
  voucherClaims().forEach(function(c){ add('vcl:' + c.id, c.date, mC(c.amount), tr('Voucher money from') + ' ' + c.platform); });
  (State.expenses || []).forEach(function(e){ if(!/cash/i.test(e.paidFrom || '') && e.paidFrom) add('exp:' + e.id, dk(e), -mC(e.amount), e.category + (e.note ? ' · ' + e.note : '')); });
  (State.supplierPayments || []).forEach(function(p){ if(/cash/i.test(p.method || '')) return; var su = State.suppliers.find(function(x){ return x.id === p.supplierId; }) || {}; add('sup:' + p.id, dk(p), -mC(p.amount), tr('Payment to') + ' ' + (su.name || tr('supplier'))); });
  Object.keys(day).forEach(function(d){ add('card:' + d, d, day[d], tr('Card sales of') + ' ' + fmtDateNice(d)); });
  return out;
}
function pwrDayGap(a, b){ return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
/** Matches open bank lines to Pesa records. Exact amounts only, close in time; card money may be 1 to 4 days together and up to 6 percent less (the bank's fee). Returns { lineId: match } */
function pwrBankMatch(lines, cands){
  var used = {}, out = {}; (State.bankLines || []).forEach(function(b){ if(b.match) (b.match.keys || []).forEach(function(k){ used[k] = 1; }); });
  var open = lines.filter(function(l){ return !l.match && !l.ignored; }).sort(function(a, b){ return a.date.localeCompare(b.date); });
  var tryOne = function(maxGap){ open.forEach(function(l){ if(out[l.id]) return; var c = mC(l.amount), best = null, bg = 99; cands.forEach(function(x){ if(used[x.k] || x.c !== c) return; var g = pwrDayGap(x.d, l.date); if(g < -2 || g > maxGap) return; g = Math.abs(g); if(g < bg){ bg = g; best = x; } }); if(best){ used[best.k] = 1; out[l.id] = { keys:[best.k], label:best.t, diff:0 }; } }); };
  tryOne(1); tryOne(6);
  var cards = cands.filter(function(x){ return x.k.indexOf('card:') === 0 && x.c > 0; }).sort(function(a, b){ return a.d.localeCompare(b.d); });
  [0, 0.06].forEach(function(fee){ open.forEach(function(l){
    if(out[l.id] || !(l.amount > 0) || (fee && !/card|pos\b|speed|merch|settle|swipe|visa|master|terminal|acquir/i.test(l.desc))) return; var c = mC(l.amount);
    for(var i = 0; i < cards.length && !out[l.id]; i++){ var t = 0, g = []; for(var j = i; j < Math.min(cards.length, i + 4); j++){ var x = cards[j]; if(used[x.k]) break; t += x.c; g.push(x); var gap = pwrDayGap(x.d, l.date); if(pwrDayGap(g[0].d, l.date) <= 7 && gap >= 0 && t >= c && t - c <= t * fee){ g.forEach(function(y){ used[y.k] = 1; }); out[l.id] = { keys:g.map(function(y){ return y.k; }), label:g.map(function(y){ return y.t; }).join(', '), diff:(t - c) / 100 }; break; } } }
  }); });
  return out;
}
function pwrBankRun(cb){ gatherLedgers().then(function(led){ var c = pwrBankCands(led), m = pwrBankMatch(State.bankLines || [], c), n = 0; Object.keys(m).forEach(function(id){ pwrPatch('bankLines', id, { match:m[id] }); n++; }); cb(n, c); }); }
function pwrBankImport(text){
  var r = pwrBankRead(text), have = {}, fresh = 0; (State.bankLines || []).forEach(function(b){ have[b.id] = 1; });
  r.lines.forEach(function(l){ if(have[l.id]) return; var d = Object.assign({}, l); delete d.id; d.createdAt = new Date().toISOString(); pwrPut('bankLines', l.id, d); fresh++; });
  return { read:r.lines.length, fresh:fresh, bad:r.bad };
}
var PWR_EXPCAT = ['Stock purchase', 'Rent', 'Electricity', 'Water', 'Transport', 'Wages', 'Airtime/Data', 'Maintenance', 'PAYE and deductions paid', 'Other'];
function pwrExpGuess(t){ t = String(t).toLowerCase(); return /rent\b|huur/.test(t) ? 'Rent' : /electr|nampower|nored|erongo ?red|cenored|prepaid elec/.test(t) ? 'Electricity' : /water|namwater/.test(t) ? 'Water' : /fuel|petrol|diesel|puma|engen|shell|taxi|transport|courier/.test(t) ? 'Transport' : /salar|wage|loon/.test(t) ? 'Wages' : /mtc|telecom|airtime|data\b|internet|paratus/.test(t) ? 'Airtime/Data' : /paye|social sec/.test(t) ? 'PAYE and deductions paid' : /repair|maint/.test(t) ? 'Maintenance' : 'Other'; }
function pwrOpenBank(tab, note){
  if(!pwrCanBank()){ toast(tr('Only the owner, a manager or finance can open this')); return; }
  tab = typeof tab === 'string' ? tab : 'bank';
  var all = (State.bankLines || []).slice().sort(function(a, b){ return b.date.localeCompare(a.date); }), open = all.filter(function(l){ return !l.match && !l.ignored; }), ok = all.filter(function(l){ return l.match; }), ig = all.filter(function(l){ return l.ignored; });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Bank matching') + '</h2></div><div class="banner" style="display:block;">' + (note ? '<b>' + esc(note) + '</b><br>' : '') + tr('Download your statement from internet banking as CSV or Excel and choose it here. It stays with your shop records. Pesa does not connect to your bank, and matching does not change your books.') + '</div>' +
    '<label class="btn btn-primary btn-block" for="bkFile" style="cursor:pointer;">' + tr('Choose a bank statement') + '</label><input type="file" id="bkFile" accept=".csv,.txt,.tsv,.xlsx" style="display:none;"><div id="bkMsg"></div>' +
    '<div class="segbtns" style="margin:12px 0;flex-wrap:wrap;">' + [['bank', tr('Only on the bank') + ' (' + open.length + ')'], ['pesa', tr('Only in Pesa')], ['ok', tr('Matched') + ' (' + ok.length + ')'], ['ig', tr('Set aside') + ' (' + ig.length + ')']].map(function(t){ return '<button type="button" class="segbtn' + (tab === t[0] ? ' active' : '') + '" data-bkt="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="bkList"></div>' + pwrActions([['bkAgain', 'Match again']]) + btBack());
  btWireBack(ov);
  var again = function(pre){ ov.querySelector('#bkMsg').innerHTML = '<div class="banner">' + tr('Matching') + '</div>'; pwrBankRun(function(n){ if(document.body.contains(ov)) pwrOpenBank('bank', pre + n + ' ' + tr('matched now') + '.'); }); };
  pwrOn(ov, 'bkAgain', function(){ again(''); });
  ov.querySelectorAll('[data-bkt]').forEach(function(b){ b.addEventListener('click', function(){ pwrOpenBank(b.getAttribute('data-bkt')); }); });
  ov.querySelector('#bkFile').addEventListener('change', function(e){
    var f = e.target.files && e.target.files[0]; if(!f) return; var msg = ov.querySelector('#bkMsg'), bad = function(){ msg.innerHTML = '<div class="banner">' + tr('No dates and amounts were found in that file. Choose the CSV or Excel statement from your bank.') + '</div>'; };
    if(f.size > 8000000){ msg.innerHTML = '<div class="banner">' + tr('That file is too big.') + '</div>'; return; }
    var rd = new FileReader(), x = /\.xlsx$/i.test(f.name); rd.onerror = bad;
    rd.onload = function(){ Promise.resolve(x ? autoXlsxText(rd.result) : rd.result).then(function(t){ var r = pwrBankImport(t); if(!r.read) return bad(); pwrLog('bank', null, 'Bank statement read: ' + r.fresh + ' new lines'); again(r.fresh + ' ' + tr('new lines read') + (r.read > r.fresh ? ', ' + (r.read - r.fresh) + ' ' + tr('were already here') : '') + '. '); }).catch(bad); };
    if(x) rd.readAsArrayBuffer(f); else rd.readAsText(f);
  });
  var box = ov.querySelector('#bkList'), empty = '<div class="empty" style="padding:14px 0;">' + tr('Nothing here.') + '</div>';
  function rows(l, f){ box.innerHTML = l.length ? '<div class="rowlist">' + l.slice(0, 200).map(f).join('') + '</div>' + (l.length > 200 ? '<div style="font-size:12px;">' + tr('The first 200 are shown') + '</div>' : '') : empty; box.querySelectorAll('[data-bl]').forEach(function(b){ b.addEventListener('click', function(){ pwrBankLine(b.getAttribute('data-bl')); }); }); }
  if(tab !== 'pesa') return rows(tab === 'ok' ? ok : tab === 'ig' ? ig : open, function(l){ return pwrRow(esc(l.desc || tr('No description')), esc(fmtDateNice(l.date)) + (l.match ? '<br>' + esc(l.match.label) + (l.match.diff ? ' · ' + tr('bank fee or difference') + ' ' + fmtMoney(l.match.diff) : '') : '') + (l.ignored ? '<br>' + esc(l.ignored) : ''), fmtMoney(l.amount), 'data-bl="' + esc(l.id) + '"'); });
  if(!all.length){ box.innerHTML = empty; return; }
  gatherLedgers().then(function(led){
    if(!document.body.contains(box)) return; var used = {}, from = all[all.length - 1].date, to = all[0].date; all.forEach(function(l){ if(l.match) l.match.keys.forEach(function(k){ used[k] = 1; }); });
    var miss = pwrBankCands(led).filter(function(c){ return !used[c.k] && c.d >= from && c.d <= to; }).sort(function(a, b){ return b.d.localeCompare(a.d); });
    rows(miss, function(c){ return pwrRow(esc(c.t), esc(fmtDateNice(c.d)) + (pwrDayGap(c.d, to) < 4 ? ' · ' + tr('may still be on its way') : ''), fmtMoney(c.c / 100)); });
  });
}
function pwrBankLine(id){
  var l = (State.bankLines || []).find(function(x){ return x.id === id; }); if(!l) return; var out = l.amount < 0 && !l.match && !l.ignored, g = pwrExpGuess(l.desc);
  var ov = openSheet('<div class="sheet-head"><h2>' + fmtMoney(l.amount) + '</h2></div><div class="banner" style="display:block;">' + esc(l.desc) + '<br>' + esc(fmtDateNice(l.date)) + (l.match ? '<br><b>' + tr('Matched to') + '</b> ' + esc(l.match.label) : '') + '</div>' +
    (out ? '<div class="field"><label>' + tr('Record it as an expense') + '</label><select id="blCat">' + PWR_EXPCAT.map(function(c){ return '<option' + (c === g ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' : '') + (!l.match && !l.ignored ? '<div class="field"><label>' + tr('Or set it aside (why)') + '</label><input id="blWhy" maxlength="120" placeholder="' + tr('For example: money I put in myself') + '"></div>' : '') +
    pwrActions([].concat(out ? [['blExp', 'Record the expense', 'btn-primary']] : []).concat(!l.match && !l.ignored ? [['blIg', 'Set aside']] : [['blUn', l.match ? 'This match is wrong' : 'Bring it back']]).concat([['blBack', 'Back']])));
  pwrOn(ov, 'blBack', function(){ pwrOpenBank(); });
  pwrOn(ov, 'blUn', function(){ pwrPatch('bankLines', id, { match:null, ignored:'' }); pwrOpenBank(); });
  pwrOn(ov, 'blIg', function(){ var w = ov.querySelector('#blWhy').value.trim(); if(!w){ toast(tr('Write why it is set aside')); return; } pwrPatch('bankLines', id, { ignored:w }); pwrOpenBank(); });
  pwrOn(ov, 'blExp', function(){
    var cat = ov.querySelector('#blCat').value, amt = Math.abs(l.amount);
    confirmSheet(tr('Record this expense?'), cat + ' · ' + fmtMoney(amt) + ' · ' + fmtDateNice(l.date) + '. ' + tr('Paid from the bank.'), tr('Record the expense'), function(){
      if(!uiOnce('bkexp' + id, 3000) || l.match) return; var doc = { category:cat, amount:amt, note:l.desc, paidFrom:'Bank', ref:'', createdAt:new Date(l.date + 'T12:00:00').toISOString() }, eid = pwrPut('expenses', null, doc);
      pwrLog('expense', eid, 'Expense ' + fmtMoney(amt) + ' (' + cat + ') from the bank statement'); pwrPatch('bankLines', id, { match:{ keys:['exp:' + eid], label:cat + ' · ' + l.desc, diff:0 } }); closeModal(); toast(tr('Expense recorded')); pwrOpenBank();
    });
  });
}

/* ================= phone alerts while Pesa is closed (web push through the Pesa Shop service) ================= */
function pwrAlertCfg(){ var c = (State.settings && State.settings.phoneAlerts) || {}; return { refund:Number(c.refund) > 0 ? Number(c.refund) : 500, short:Number(c.short) > 0 ? Number(c.short) : 20 }; }
function pwrPushOk(){ return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
function pwrPush(title, body){ try{ var c = shopCfg(); if(!SHOP_API || !c.slug || !c.token || navigator.onLine === false || navigator.webdriver && !window.__pushForce) return; shopCall('pushsend', { title:String(title).slice(0, 80), text:String(body).slice(0, 160) }, function(){}); }catch(e){} }
function pwrB64(s){ s = s.replace(/-/g, '+').replace(/_/g, '/'); var b = atob(s + '==='.slice((s.length + 3) % 4)), a = new Uint8Array(b.length); for(var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
if(typeof blazeTillClosed === 'function'){ var pwrBTC = blazeTillClosed; blazeTillClosed = function(v){ try{ if(v <= -pwrAlertCfg().short) pwrPush(tr('Till closed short by') + ' ' + fmtMoney(-v), pwrMe()); }catch(e){} return pwrBTC.apply(this, arguments); }; }
/* the phone is linked to the person signed in on it, so a private message only reaches that person's phone */
function pwrPushTag(){ return State.session ? State.session.userId + ':' + (isManagerOrOwner() ? 1 : 0) : ''; }
function pwrPushSave(x, cb){ var w = pwrPushTag(); shopCall('pushsub', { sub:x.toJSON(), who:State.session.userId, boss:isManagerOrOwner() }, function(j, e){ if(j) try{ localStorage.setItem('pesa_push_who', j.v === 2 ? w : 'old'); }catch(x2){} cb(j, e); }); }
/* somebody else signed in on this phone: its alerts move to them */
function pwrPushRelink(){ var w = ''; try{ w = localStorage.getItem('pesa_push_who') || ''; }catch(e){} if(!State.session || !pwrPushOk() || w === pwrPushTag() || Notification.permission !== 'granted' || navigator.onLine === false || !shopCfg().token) return; navigator.serviceWorker.getRegistration().then(function(r){ return r && r.pushManager.getSubscription(); }).then(function(x){ if(x) pwrPushSave(x, function(){}); }).catch(function(){}); }
setInterval(pwrPushRelink, 300000); setTimeout(pwrPushRelink, 15000);
function pwrOpenAlerts(){
  var boss = isManagerOrOwner(), c = pwrAlertCfg(), s = shopCfg(), live = !!(SHOP_API && s.slug && s.token && s.published);
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Phone alerts') + '</h2></div><div class="banner" style="display:block;">' + tr(boss ? 'This phone shows a message for a new chat message, a new online order, a big refund or a till that is short, also when Pesa is closed. A chat alert says who wrote, not what.' : 'This phone shows a message when somebody writes to you, also when Pesa is closed. It says who wrote, not what.') + ' ' + tr('Alerts are for the person signed in on this phone. The message goes through the Pesa Shop service and your browser’s message service. On an iPhone, add Pesa to the Home Screen first.') + '</div>' +
    (!live ? '<div class="banner" style="display:block;">' + tr(boss ? 'Publish your Pesa Shop order page first. Phone alerts use the same service.' : 'The owner must publish the Pesa Shop order page first. Phone alerts use the same service.') + '</div>' : !pwrPushOk() ? '<div class="banner" style="display:block;">' + tr('This browser cannot show messages when Pesa is closed.') + '</div>' : '') + '<div id="paState" style="font-weight:700;margin:8px 2px;"></div>' +
    '<div class="field-row"' + (boss ? '' : ' style="display:none;"') + '><div class="field"><label>' + tr('Refunds from') + '</label><input id="paR" type="number" min="1" step="1" value="' + c.refund + '"></div><div class="field"><label>' + tr('Till short by') + '</label><input id="paS" type="number" min="1" step="1" value="' + c.short + '"></div></div>' + pwrActions((boss ? [['paSave', 'Save amounts']] : []).concat(live && pwrPushOk() ? [['paOn', 'Switch on for this phone', 'btn-primary'], ['paOff', 'Switch off for this phone']].concat(boss ? [['paTest', 'Send a test message']] : []) : [])) + btBack());
  btWireBack(ov); var st = ov.querySelector('#paState'), say = function(t){ st.textContent = tr(t); };
  pwrOn(ov, 'paSave', function(){ btSave({ phoneAlerts:{ refund:pwrNum(ov.querySelector('#paR').value), short:pwrNum(ov.querySelector('#paS').value) } }); toast(tr('Saved')); });
  if(!live || !pwrPushOk()) return;
  var sub = function(){ return navigator.serviceWorker.ready.then(function(r){ return r.pushManager.getSubscription(); }); }, why = function(e){ say(e === 'unknown_action' || e === 'push_off' || e === 'server_error' ? 'The alert service is not switched on yet. Ask Pesa support.' : 'That did not work. Check your connection and try again.'); };
  sub().then(function(x){ say(x && Notification.permission === 'granted' ? 'On for this phone' : 'Off for this phone'); }).catch(function(){});
  pwrOn(ov, 'paOn', function(){ Notification.requestPermission().then(function(p){
    if(p !== 'granted'){ say('Messages are blocked for Pesa. Allow them in your browser settings.'); return; } say('Switching on');
    shopCall('pushkey', {}, function(j, e){ if(!j || !j.key) return why(e); navigator.serviceWorker.ready.then(function(r){ return r.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:pwrB64(j.key) }); }).then(function(x){ pwrPushSave(x, function(k, e2){ if(k){ say('On for this phone'); pwrLog('alerts', null, 'Phone alerts switched on for a phone'); } else why(e2); }); }).catch(function(){ why(''); }); });
  }); });
  pwrOn(ov, 'paOff', function(){ sub().then(function(x){ if(!x){ say('Off for this phone'); return; } shopCall('pushunsub', { endpoint:x.endpoint }, function(){}); try{ localStorage.removeItem('pesa_push_who'); }catch(e){} return x.unsubscribe().then(function(){ say('Off for this phone'); }); }).catch(function(){ why(''); }); });
  pwrOn(ov, 'paTest', function(){ shopCall('pushsend', { title:tr('Pesa test message'), text:tr('Phone alerts work on this phone.') }, function(j, e){ if(!j) return why(e); say(j.sent ? 'Sent' : 'No phone has alerts switched on yet'); }); });
}

/* ================= reminders and Blaze ================= */
try{ var pwrSA = smartAlerts; smartAlerts = function(){ var al = pwrSA.apply(this, arguments) || []; try{ var t = todayKey(), l = pwrLaybyOpen().filter(function(x){ return x.due < t; }); if(l.length) al.push({ id:'laybydue', level:'med', title:l.length + ' ' + tr(l.length === 1 ? 'lay by is overdue' : 'lay bys are overdue'), body:tr('Open Business tools, Lay by, to send the customer a reminder.') }); }catch(e){} return al; }; }catch(e){}
var PWR_ASK = [[/^(?:open |show |my |the |new |make a |create a |add a )*(?:specials?|combos?|promotions?)(?: page| list)?$/, 'specials', 'Specials and combos'], [/^(?:open |show |my |the |all )*(?:open )?lay ?-?bys?(?: list| page)?$/, 'laybys', 'Lay by'], [/^(?:open |show |sell |new |a |the |my )*(?:gift (?:vouchers?|cards?)|store credit)$/, 'giftcards', 'Gift vouchers and store credit'], [/^(?:open |do |show |the |my )*(?:bank (?:matching|recon(?:ciliation)?)|match (?:the |my )?bank(?: statement)?)$/, 'bankmatch', 'Bank matching'], [/^(?:open |show |find |search |a |the )*(?:serial numbers?|imei|warranty)(?: numbers?)?$/, 'serials', 'Serial numbers and warranty'], [/^(?:open |switch on |set up |the )*phone alerts?$/, 'phonealerts', 'Phone alerts']];
if(typeof agentParse === 'function'){ var pwrAP = agentParse; agentParse = function(raw){ var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, ''), h = PWR_ASK.find(function(x){ return x[0].test(q); }); if(h) return { text:tr('I can open') + ' ' + tr(h[2]) + '.', confirmLabel:'Open it', confirm:function(){ setTimeout(function(){ openBizSection(h[1]); }, 250); return tr('Opening it.'); } }; return pwrAP.apply(this, arguments); }; }

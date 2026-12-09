/* ============================== BUSINESS TYPES: Barbershop and Salon, Retail, Hospitality ==============================
 * The business type is chosen when signing up (State.company.businessType: 'retail' | 'beauty' | 'hospitality').
 * Retail keeps the full RoyalStay dashboard exactly as it is. Barbershop and Salon, and Hospitality, get their own dashboard and
 * their own pages on top of the same app: sales, till, VAT, reports, accounting, staff, messages and the assistant all stay.
 * Anything sold goes through the normal Sell and Charge steps, so receipts, VAT, the till and the books keep working.
 *  - Services (cuts, braids, nails) are saved as products with isService:true and no stock count.
 *  - Appointments and the walk in queue are one list (State.appointments).
 *  - Rooms, room bookings and open tabs are State.hosRooms, State.hosBookings, State.hosTabs.
 * Wording avoids dashes on purpose. Tax and levy figures are estimates, to be confirmed with the relevant authorities. */
var BIZ_TYPES = [
  { k:'hospitality', name:'Hospitality', sub:'Guest houses, lodges, B and Bs, restaurants and bars. Rooms, bookings and tabs.' }
];
function bizType(){ return 'hospitality'; }   // RoyalStay is for lodges, guest houses, hotels, restaurants and bars only
function vertActive(){ return true; }
function vAddDays(key, n){ var d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return todayKey(d); }
function vDayLabel(key){ try{ return new Date(key + 'T12:00:00').toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' }); }catch(e){ return key; } }
function nightsTxt(n){ return n + ' ' + tr(n === 1 ? 'night' : 'nights'); }
function vNights(a, b){ return Math.max(1, Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)); }
function vList(n){ var a = State[n]; return Array.isArray(a) ? a : []; }
function vSave(coll, id, doc){ var ref = refs[coll].doc(id); ref.set(doc); var o = Object.assign({ id:id }, doc), l = vList(coll).filter(function(x){ return x.id !== id; }); l.push(o); State[coll] = l; return o; }
function vPatch(coll, id, patch){ try{ refs[coll].doc(id).update(patch); }catch(e){} vList(coll).forEach(function(x){ if(x.id === id) Object.assign(x, patch); }); }
function vStaff(){ return (State.users || []).filter(function(u){ return u.active !== false && !u.pending && u.role !== 'stockclerk'; }); }
function vSalesToday(){ var t = todayKey(); return (State.sales || []).filter(function(s){ return String(s.createdAt || '').slice(0, 10) === t; }); }
function vSum(list, f){ return list.reduce(function(a, x){ return a + (Number(f(x)) || 0); }, 0); }
function vField(label, inner){ return '<div class="field"><label>' + tr(label) + '</label>' + inner + '</div>'; }
function vOpts(list, sel, blank){ return (blank ? '<option value="">' + esc(tr(blank)) + '</option>' : '') + list.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
function vClientsList(){ return State.customers || []; }
function vCartIsFree(){ if(State.cart && State.cart.length){ toast(tr('Finish or clear the sale in the cart first.')); setTab('sell'); return false; } return true; }
function vCartAdd(line){ State.cart.push(Object.assign({ qty:1, cost:0, unit:'', maxQty:Infinity }, line)); }
function vOpenCharge(){ try{ renderCartBar(); }catch(e){} closeModal(); setTimeout(openChargeSheet, 60); }
function vWaLink(phone, text){ var p = String(phone || '').replace(/[^0-9]/g, ''); if(p.length === 9 && p.charAt(0) === '8') p = '264' + p; else if(p.length === 10 && p.charAt(0) === '0') p = '264' + p.slice(1); return p ? 'https://wa.me/' + p + '?text=' + encodeURIComponent(text) : ''; }
function vShop(){ return (State.company && (State.company.tradingName || State.company.companyName)) || 'our shop'; }

/* ---- sales made from an appointment, a room booking or a tab carry that link, and close the job once the sale is recorded ---- */
function vertSaleMeta(){
  var c = State.cart || [], a = c.find(function(i){ return i.apptId; }), b = c.find(function(i){ return i.bookingId; }), t = c.filter(function(i){ return i.tabId; }), ch = c.find(function(i){ return i.channelLogId; }), acts = c.filter(function(i){ return i.activityId; });
  if(!a && !b && !t.length && !ch && !acts.length) return null;
  var extra = {}, tabIds = [];
  if(a){ extra.appointmentId = a.apptId; extra.stylistId = a.stylistId || ''; extra.stylistName = a.stylistName || ''; }
  if(b){ extra.bookingId = b.bookingId; extra.roomId = b.roomId || ''; }
  t.forEach(function(i){ if(tabIds.indexOf(i.tabId) < 0) tabIds.push(i.tabId); });
  if(tabIds.length) extra.tabIds = tabIds;
  if(acts.length) extra.activityIds = acts.map(function(i){ return i.activityId; });
  if(ch){ extra.channelOrderId = ch.channelOrderId; extra.channel = ch.channel; }
  return { extra:extra, after:function(sale){
    var at = new Date().toISOString();
    if(a) vPatch('appointments', a.apptId, { status:'done', doneAt:at, saleTotal:sale.total });
    if(b) vPatch('hosBookings', b.bookingId, { status:'out', checkedOutAt:at, paidTotal:sale.total });
    acts.forEach(function(i){ vPatch('hosActivities', i.activityId, { status:'done', doneAt:at }); });
    tabIds.forEach(function(id){ vPatch('hosTabs', id, { status:'closed', closedAt:at }); });
    if(ch) entPatch('channelLogs', ch.channelLogId, { status:'recorded', recordedAt:at, receiptNo:sale.receiptNo || '' });
  } };
}

/* ---- the three type cards on the sign up page ---- */
function regTypeHtml(){ return ''; }   // there is no choice of business type: RoyalStay is for hospitality
function regPickedType(root){ return 'hospitality'; }

/* ---- menu rows and page keys ---- */
var VERT_PAGES = {
  beauty: [['v-appts', 'Appointments', 'clock'], ['v-queue', 'Walk in queue', 'people'], ['v-clients', 'Clients', 'people'], ['v-services', 'Services and prices', 'clipboard', 1], ['v-earn', 'Stylist earnings', 'chartbar', 1]],
  hospitality: [['v-bookings', 'Room bookings', 'clock'], ['v-rooms', 'Rooms', 'box'], ['v-tabs', 'Tables and tabs', 'receipt'], ['v-kds', 'Kitchen and bar board', 'clipboard'], ['v-guests', 'Guests', 'people'], ['v-comply', 'Licences and levy', 'clipboard', 1]]
};
/* What each business type does NOT need. Retail hides nothing. Everything hidden is still in the app and comes back if the business type is changed.
   Salon: no full screen point of sale (Sell does the job), no purchase orders, stock takes, wastage, branches or invoices, no barcode labels, import cost calculator, currency or quotes.
   Hospitality: keeps the point of sale (bars and restaurants use it), purchase orders, stock takes and wastage, but no branches, barcode labels or import cost calculator. */
var VERT_HIDE = {
  beauty:      { menu:['tab-invoices', 'terminal', 'stocktake', 'pos', 'wastage', 'branches'], biz:['labels', 'landed', 'currency', 'quotes'], smart:['reorder'], tabs:['invoices'] },
  hospitality: { menu:['branches'], biz:['labels', 'landed'], smart:[], tabs:[] }
};
function vertTiles(kind, tiles){ var h = VERT_HIDE[bizType()]; if(!h || !h[kind]) return tiles; return tiles.filter(function(t){ return h[kind].indexOf(t[0]) < 0; }); }
/* Each business type has its own menu and nothing from another type. Barbershop and salon, and hospitality, get only their own pages plus the few things
   every business needs (messages, reports, expenses, team, accounts, settings). Retail keeps the full RoyalStay app and none of the pages below. */
var VERT_KEEP = {
  beauty:      ['inbox', 'tab-dashboard', 'tab-stock', 'tab-reports', 'tab-expenses', 'tab-team', 'vat', 'accountant', 'pay', 'v-type', 'settings', 'hub-money', 'hub-team', 'hub-pesa'],
  hospitality: ['inbox', 'tab-dashboard', 'tab-stock', 'tab-invoices', 'tab-reports', 'tab-expenses', 'tab-team', 'vat', 'accountant', 'pay', 'v-type', 'settings', 'hub-money', 'hub-team', 'hub-pesa', 'hub-tools', 'insights', 'bizhub', 'smart', 'agent', 'logout']
};
function vStrictRows(html){
  var t = bizType(), keep = VERT_KEEP[t].concat(['tab-me', 'tab-records']); if(!isManagerOrOwner()) keep.push('tab-till');
  html = html.replace(/<button class="drawer-row"[^>]*data-drawer-row="([^"]+)"[\s\S]*?<\/button>/g, function(m, k){ return (k.indexOf('v-') === 0 || keep.indexOf(k) >= 0) ? m : ''; });
  for(var i = 0; i < 4; i++) html = html.replace(/<div class="drawer-sub">[^<]*<\/div>\s*(?=<div class="drawer-sub">|$)/g, '');
  return html;
}
function vertFilterRows(html){
  // the owner's Business type row sits with Settings, at the bottom of the menu
  if(VERT_KEEP[bizType()]) return vStrictRows(html);
  var h = VERT_HIDE[bizType()]; if(!h) return html;
  h.menu.forEach(function(k){ html = html.replace(new RegExp('<button class="drawer-row"[^>]*data-drawer-row="' + k + '"[\\s\\S]*?</button>', 'g'), ''); });
  return html;
}
(function(){ try{ var _mrh = menuRowsHtml; menuRowsHtml = function(){ return vertFilterRows(_mrh()); }; var _rt = roleTabs; roleTabs = function(role){ var a = _rt(role), h = VERT_HIDE[bizType()]; return h ? a.filter(function(x){ return h.tabs.indexOf(x) < 0; }) : a; }; }catch(e){} })();
/* the side menu is short: each department opens and closes with a tap, and the choice is remembered on this device */
var VH_OPEN_KEY = 'rs_menu_closed';
function vMenuClosed(){ try{ var a = JSON.parse(localStorage.getItem(VH_OPEN_KEY)); if(Array.isArray(a)) return a; }catch(e){} return []; }
function vMenuGroups(html){
  var parts = html.split(/<div class="drawer-sub">([^<]*)<\/div>/), out = parts[0], closed = vMenuClosed();
  for(var i = 1; i < parts.length; i += 2){
    var name = parts[i], body = parts[i + 1] || '';
    if(name === 'Main menu' || name === 'More'){ out += '<div class="rs-group"><div class="drawer-sub">' + name + '</div>' + body + '</div>'; continue; }
    var on = closed.indexOf(name) < 0;
    out += '<div class="rs-group' + (on ? '' : ' shut') + '"><button type="button" class="drawer-sub rs-head" data-grp="' + name + '" aria-expanded="' + on + '">' + name + '</button><div class="rs-items">' + body + '</div></div>';
  }
  return out;
}
(function(){ try{
  var _g = menuRowsHtml; menuRowsHtml = function(){ return vMenuGroups(_g()); };
  document.addEventListener('click', function(e){
    var h = e.target && e.target.closest ? e.target.closest('[data-grp]') : null; if(!h) return;
    var name = h.getAttribute('data-grp'), g = h.parentNode, on = g.classList.contains('shut');
    g.classList.toggle('shut', !on); h.setAttribute('aria-expanded', on);
    var list = vMenuClosed().filter(function(x){ return x !== name; }); if(!on) list.push(name);
    try{ localStorage.setItem(VH_OPEN_KEY, JSON.stringify(list)); }catch(err){}
  });
}catch(e){} })();
/* the first run setup guide speaks the language of the business type */
(function(){
  try{
    var _steps = btSetupSteps, _go = btSetupGo;
    btSetupSteps = function(){
      var list = _steps(), t = bizType(); if(t === 'retail') return list;
      var rep = {
        beauty:{ pro:{ t:'Add your services and prices', d:'Cuts, braids, nails and more, with prices and minutes.', done:vServices().length > 0, go:'v-services' },
                 cus:{ t:'Add your clients', d:'They are also added whenever you book someone.', done:(State.customers || []).length > 0, go:'v-clients' },
                 team:{ t:'Add your barbers and stylists', d:'Give each person their own login.' },
                 sale:{ t:'Take your first booking', d:'Book a client, then charge when they are done.', done:vList('appointments').length > 0, go:'v-appts' } },
        hospitality:{ pro:{ t:'Add your rooms and rates', d:'Each room with its type and price per night.', done:vRooms().length > 0, go:'v-rooms' },
                 team:{ t:'Add your front desk, waiters and housekeeping', d:'Give each person their own login.' },
                 sale:{ t:'Take your first room booking', d:'Book a guest, check them in, then check them out.', done:vList('hosBookings').length > 0, go:'v-bookings' } }
      }[t], drop = t === 'beauty' ? ['sup'] : ['cus'];
      return list.filter(function(x){ return drop.indexOf(x.k) < 0; }).map(function(x){ return rep[x.k] ? Object.assign({}, x, rep[x.k]) : x; });
    };
    btSetupGo = function(k){ if(String(k).indexOf('v-') === 0){ vertDrawerAction(k); return; } return _go(k); };
  }catch(e){}
})();
/* header and footer: see through at every screen size, no bar, no gold line */
var VH_DEPTS = [
  ['My work', [['v-tasks', 'Tasks and assigned rooms', 'clipboard'], ['v-maint', 'Maintenance', 'box'], ['v-news', 'News and announcements', 'people']]],
  ['Reception', [['v-bookings', 'Room bookings', 'clock'], ['v-rooms', 'Rooms', 'box'], ['v-guests', 'Guests', 'people']]],
  ['Restaurant', [['v-tabs', 'Tables and tabs', 'receipt'], ['v-resv', 'Table reservations', 'clock'], ['v-kds', 'Kitchen and bar board', 'clipboard'], ['v-yield', 'Kitchen weights and plates', 'stack'], ['v-menu', 'Restaurant menu', 'invoice', 1]]],
  ['Farmstall', [['v-stall', 'Farmstall till', 'till']]],
  ['Housekeeping', [['v-house', 'Room cleaning', 'clipboard']]],
  ['Activities', [['v-activities', 'Game drives and boat rides', 'clock']]],
  ['Management', [['v-comply', 'Licences and levy', 'clipboard', 1]]]
];
var VERT_MGR = { 'v-menu':1, 'v-services':1, 'v-earn':1, 'v-comply':1, 'v-type':1 };
/* the job names people see for the cashier and stock clerk roles change with the business type (the permissions underneath stay the same) */
var VERT_ROLE_BASE = null;
var VERT_JOBS = { beauty:['Barber', 'Stylist', 'Braider', 'Nail technician', 'Receptionist', 'Apprentice'], hospitality:['Receptionist', 'Waiter', 'Bartender', 'Cook', 'Housekeeper', 'Cashier'], retail:[] };
function vertLabels(){
  try{
    if(!VERT_ROLE_BASE) VERT_ROLE_BASE = { l:Object.assign({}, ROLE_LABELS), c:Object.assign({}, ROLE_INFO.cashier), k:Object.assign({}, ROLE_INFO.stockclerk) };
    var t = bizType();
    ROLE_LABELS.cashier = t === 'beauty' ? 'Barber, Stylist or Receptionist' : t === 'hospitality' ? 'Front desk, Waiter or Bar staff' : VERT_ROLE_BASE.l.cashier;
    ROLE_LABELS.stockclerk = t === 'hospitality' ? 'Housekeeping or Stock clerk' : VERT_ROLE_BASE.l.stockclerk;
    if(t === 'beauty') ROLE_INFO.cashier = { desc:'Works with clients: sees the booking list and walk in queue, starts and charges their own jobs, sells products and runs their own till.', can:['See and update appointments and the walk in queue', 'Charge services and sell products', 'Open and close your own till', 'See your own sales and records'], cannot:['Change prices or services', 'See earnings of other people, reports or profit', 'Open the team list or business settings'] };
    else if(t === 'hospitality') ROLE_INFO.cashier = { desc:'Works the front desk, restaurant or bar: takes room bookings, checks guests in and out, opens and charges tabs and runs their own till.', can:['See and edit room bookings, check in and check out', 'Open tabs and charge them', 'Open and close your own till', 'See your own sales and records'], cannot:['Change room rates or licence details', 'See reports, profit or other staff', 'Open the team list or business settings'] };
    else ROLE_INFO.cashier = VERT_ROLE_BASE.c;
  }catch(e){}
}
function vertStaffTweaks(){
  try{
    var t = bizType(); if(t === 'retail') return;
    var job = document.getElementById('sfJob'); if(job){ job.setAttribute('list', 'sfJobList'); job.setAttribute('placeholder', 'e.g. ' + VERT_JOBS[t][0]); if(!document.getElementById('sfJobList')) job.insertAdjacentHTML('afterend', '<datalist id="sfJobList">' + VERT_JOBS[t].map(function(j){ return '<option value="' + j + '">'; }).join('') + '</datalist>'); }
    var role = document.getElementById('sfRole'); if(role && t === 'beauty') [].slice.call(role.options).forEach(function(o){ if(o.value === 'stockclerk') o.remove(); });
    if(role) [].slice.call(role.options).forEach(function(o){ if(o.value === 'cashier') o.textContent = ROLE_LABELS.cashier; else if(o.value === 'stockclerk') o.textContent = ROLE_LABELS.stockclerk; });
  }catch(e){}
}
(function(){ try{ var _oss = openStaffSheet; openStaffSheet = function(u){ vertLabels(); var r = _oss(u); vertStaffTweaks(); return r; }; }catch(e){} })();
function vertMenuRows(){
  var t = bizType(), rows = '';
  vertLabels();
  if(t !== 'retail'){
    // the owner sees which type this business is set to, right at the top, with one tap to change it
    if(t === 'hospitality'){
      // the menu follows the departments of a lodge
      VH_DEPTS.forEach(function(d){
        var list = d[1].filter(function(p){ if(p[3] && !isManagerOrOwner()) return false; return !(p[0] === 'v-stall' && State.session && State.session.role === 'stockclerk'); });
        if(list.length) rows += '<div class="drawer-sub">' + d[0] + '</div>' + list.map(function(p){ return drawerRowHtml(p[0], ICONS[p[2]] || ICONS.clipboard, p[1]); }).join('');
      });
      rows += '<div class="drawer-sub">Office</div>';
    } else {
      rows += '<div class="drawer-sub">Barbershop and Salon</div>';
      VERT_PAGES[t].forEach(function(p){ if(p[3] && !isManagerOrOwner()) return; rows += drawerRowHtml(p[0], ICONS[p[2]] || ICONS.clipboard, p[1]); });
    }
  }
  return rows;
}
function vertDrawerAction(key){
  if(key.indexOf('v-') !== 0) return false;
  if(VERT_MGR[key] && !isManagerOrOwner()){ toast(tr('That page is for owners and managers.')); return true; }
  var m = { 'v-appts':function(){ openApptSheet(todayKey()); }, 'v-queue':openQueueSheet, 'v-clients':openClientsSheet, 'v-services':openServicesSheet, 'v-earn':openEarningsSheet,
    'v-bookings':openBookingsSheet, 'v-rooms':openRoomsSheet, 'v-tabs':openTabsSheet, 'v-kds':function(){ openKitchenBoard(''); }, 'v-guests':openGuestsSheet, 'v-yield':function(){ openKitchenWeights(''); }, 'v-stall':function(){ posOpen(); }, 'v-house':openHouseSheet, 'v-tasks':openTasksSheet, 'v-maint':openMaintSheet, 'v-news':openNewsSheet, 'v-resv':openResvSheet, 'v-menu':openMenuListSheet, 'v-activities':openActivitiesSheet, 'v-comply':openComplySheet, 'v-type':openBizTypeSheet }[key];
  if(m) m(); return !!m;
}
(function(){ try{ [['Appointments', 'v-appts'], ['Walk in queue', 'v-queue'], ['Clients', 'v-clients'], ['Services and prices', 'v-services'], ['Room bookings', 'v-bookings'], ['Rooms', 'v-rooms'], ['Tables and tabs', 'v-tabs']].forEach(function(p){ AGENT_PAGES.unshift([new RegExp(p[0].toLowerCase().replace(/ and /g, '.*')), p[1], p[0]]); }); }catch(e){} })();

/* ---- business type switcher (owner) ---- */
function openBizTypeSheet(){
  var cur = bizType();
  var html = '<div class="sheet-head"><h2>' + tr('Business type') + '</h2></div><div class="banner" style="display:block;">' + tr('This sets which dashboard and pages RoyalStay shows. Your sales, stock and records are never removed when you change it.') + '</div>' +
    '<div class="rowlist">' + BIZ_TYPES.map(function(t){ return '<button class="row" type="button" data-bt="' + t.k + '" style="width:100%;text-align:left;' + (t.k === cur ? 'border-color:#F2C25A;' : '') + '"><div class="main"><div class="title">' + tr(t.name) + (t.k === cur ? ' (' + tr('current') + ')' : '') + '</div><div class="sub">' + tr(t.sub) + '</div></div></button>'; }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="btClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#btClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-bt]').forEach(function(b){ b.addEventListener('click', function(){
    var k = b.getAttribute('data-bt'); if(k === cur){ closeModal(); return; }
    vSetBizType(k); closeModal(); toast(tr('Business type changed')); setTab('dashboard'); render();
  }); });
}

/* ---- smart business type: RoyalStay looks at what the shop really does and offers the right dashboard.
   The type is saved on the business record, so every phone and every employee who syncs gets the same menu and dashboard. ---- */
function vSetBizType(k){
  var at = new Date().toISOString();
  try{ refs.company.update({ businessType:k, businessTypeAt:at }); State.company = Object.assign({}, State.company, { businessType:k, businessTypeAt:at }); logAudit('update', 'company', null, 'Business type set to ' + k); }catch(e){}
  State.showRetailDash = false;
}
// Returns { type, why } when the shop's records clearly point to a different type than the one saved, otherwise null.
function bizTypeSuggest(){
  return null;   // the type never changes
  var cur = bizType(), hos = vList('hosRooms').length + vList('hosBookings').length + vList('hosTabs').length,
    appts = vList('appointments').length, services = vServices().length,
    stock = (State.products || []).filter(function(p){ return !p.isService; }).length, sales = (State.sales || []).length;
  if(hos > 0 && cur !== 'hospitality') return { type:'hospitality', why:'It has rooms, room bookings or tabs.' };
  if(hos === 0 && (appts > 0 || services >= 3) && cur !== 'beauty') return { type:'beauty', why:'It has appointments or services with prices.' };
  if(cur !== 'retail' && hos === 0 && appts === 0 && services === 0 && sales >= 3 && stock >= 3) return { type:'retail', why:'It sells stock and has no rooms, bookings or appointments.' };
  return null;
}
function vSmartTypeKey(type){ return 'pesa_bt_nudge_' + (typeof WS !== 'undefined' ? WS.id : '') + '_' + type; }
function vSmartTypeCard(){
  try{
    if(!State.session || !isManagerOrOwner()) return '';
    var sg = bizTypeSuggest(); if(!sg) return '';
    try{ var d = +localStorage.getItem(vSmartTypeKey(sg.type)) || 0; if(d && Date.now() - d < 14 * 86400000) return ''; }catch(e){}
    var nm = (BIZ_TYPES.filter(function(t){ return t.k === sg.type; })[0] || {}).name || sg.type;
    return '<div class="card" id="btSmartCard" style="margin:10px 0;padding:14px;border:1.5px solid #D99A1E;"><div style="font-weight:800;margin-bottom:4px;">' + tr('Is this a ' + nm + ' business?') + '</div>' +
      '<div style="font-size:13.5px;line-height:1.5;margin-bottom:10px;">' + tr('RoyalStay is set up for ' + (({ retail:'Retail', beauty:'Barbershop and Salon', hospitality:'Hospitality' })[bizType()])) + ', but ' + esc(tr(sg.why)).charAt(0).toLowerCase() + esc(tr(sg.why)).slice(1) + ' ' + tr('Switching changes the dashboard and menu for you and everyone on your team. Nothing is deleted.') + '</div>' +
      '<div class="actions" style="display:flex;gap:8px;"><button class="btn btn-primary" type="button" data-btsmart="accept" data-bttype="' + sg.type + '">' + tr('Switch to') + ' ' + esc(tr(nm)) + '</button><button class="btn btn-ghost" type="button" data-btsmart="keep" data-bttype="' + sg.type + '">' + tr('Keep it as it is') + '</button></div></div>';
  }catch(e){ return ''; }
}
(function(){ try{
  var _dw = dashWrap; dashWrap = function(inner){ return _dw(vSmartTypeCard() + inner); };
  document.addEventListener('click', function(e){
    var b = e.target && e.target.closest ? e.target.closest('[data-btsmart]') : null; if(!b) return;
    var act = b.getAttribute('data-btsmart'), type = b.getAttribute('data-bttype');
    if(act === 'accept'){ vSetBizType(type); toast(tr('Business type changed')); setTab('dashboard'); render(); }
    else { try{ localStorage.setItem(vSmartTypeKey(type), String(Date.now())); }catch(x){} var c = document.getElementById('btSmartCard'); if(c) c.remove(); }
  });
}catch(e){} })();

/* ==================================== shared dashboard pieces ==================================== */
function vTile(act, icon, label, sub){
  return '<button class="qa-btn" type="button" data-vq="' + act + '"><span class="qa-ico">' + (ICONS[icon] || ICONS.clipboard) + '</span><span class="qa-lbl">' + tr(label) + '</span>' + (sub ? '<span class="qa-sub" style="display:block;font-size:11px;opacity:.8;">' + esc(sub) + '</span>' : '') + '</button>';
}
function vStat(label, val, color){ return '<div class="stat"><div class="lbl">' + tr(label) + '</div><div class="v num small"' + (color ? ' style="color:' + color + ';"' : '') + '>' + val + '</div></div>'; }
function vHero(label, val, sub){
  return '<div class="hero-card"><div class="hero-top"><div><div class="hero-lbl">' + tr(label) + '</div><div class="hero-val num">' + val + '</div><div class="hero-delta" style="opacity:.9;">' + sub + '</div></div></div></div>';
}
/* new messages for the owner or a manager sit at the top of the dashboard, with one tap to the inbox */
function vUnreadCard(){
  if(!isManagerOrOwner()) return '';
  var u = unreadMessages(), n = u.length; if(!n) return '';
  return '<div class="me-msg" data-goinbox="1"><div class="t">' + ICONS.bolt + '<span>' + n + ' ' + tr(n === 1 ? 'new message' : 'new messages') + '</span></div><div class="s">' + esc(u[0].fromName + ': ' + msgPreview(u[0]).slice(0, 90)) + '</div></div>';
}
function vertDashboardHtml(){
  var html = '';
  try{ html += pilotHomeNote(); }catch(e){}
  try{ html += vUnreadCard(); }catch(e){}
  vertLabels();
  html += (bizType() === 'beauty' ? vBeautyDash() : vHospDash());
  html += vSetupCard() + vManageTiles();
  return dashWrap(html);
}
var _vInit = false;
/* the get started card: shown to the owner until the three first steps are done */
function vSetupCard(){
  if(!isManagerOrOwner()) return '';
  var t = bizType(), staffN = (State.users || []).filter(function(u){ return u.active !== false && u.role !== 'owner'; }).length;
  var steps = t === 'beauty' ? [[vServices().length > 0, 'Add your services and prices', 'services'], [staffN > 0, 'Add your barbers and stylists', 'addstaff'], [vList('appointments').length > 0, 'Take your first booking', 'newbook']]
    : [[vRooms().length > 0, 'Add your rooms and rates', 'rooms'], [staffN > 0, 'Add your front desk, waiters and housekeeping', 'addstaff'], [vList('hosBookings').length > 0, 'Take your first room booking', 'newstay']];
  if(steps.every(function(x){ return x[0]; })) return '';
  return '<div class="section-title">' + tr('Get started') + '</div><div class="rowlist">' + steps.map(function(x, i){
    return '<button class="row" type="button" data-vq="' + x[2] + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + (x[0] ? '&#10003; ' : (i + 1) + '. ') + tr(x[1]) + '</div></div><div class="trail">' + (x[0] ? tr('Done') : tr('Open')) + '</div></button>'; }).join('') + '</div>';
}
/* everything else the owner needs sits at the top of Settings, not on the dashboard */
function vManageTiles(){ return ''; }
function vSettingsRunHtml(){
  if(!isManagerOrOwner()) return '';
  var tile = function(a, icon, label){ return vTile(a, icon, label).replace('data-vq=', 'data-run='); };
  return '<div class="section-title">' + tr('Run your business') + '</div><div class="qa-row">' + tile('team', 'people', 'Team') + tile('addstaff', 'plus', 'Add employee') + tile('expenses', 'receipt', 'Expenses') + tile('stock', 'box', 'Menu and stock') + '</div>' +
    '<div class="qa-row" style="margin-bottom:12px;">' + tile('accountant', 'book', 'Accountant') + tile('invoices', 'invoice', 'Invoices') + tile('msgs', 'bolt', 'Messages') + '</div>';
}
(function(){ try{
  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-run]') : null; if(!el) return;
    var go = { team:openTeamSheet, addstaff:function(){ openStaffSheet(null); }, expenses:function(){ setTab('expenses'); }, stock:function(){ setTab('stock'); },
      accountant:function(){ handleDrawerAction('accountant'); }, invoices:function(){ setTab('invoices'); }, msgs:openInboxSheet }[el.getAttribute('data-run')];
    if(go){ closeModal(); setTimeout(go, 200); }
  });
}catch(e){} })();
/* an employee's own page: their jobs for today */
function vertMeHtml(){
  var t = bizType(); if(t === 'retail') return '';
  var me = State.session && State.session.userId, today = todayKey(), h = '';
  if(t === 'beauty'){
    var mine = vApptsOn(today).filter(function(a){ return a.stylistId === me && a.status !== 'done' && a.status !== 'noshow'; }).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); });
    var queue = vApptsOn(today).filter(function(a){ return a.status === 'waiting'; }).length;
    h += '<div class="section-title">' + tr('My clients today') + '</div>' + (mine.length ? '<div class="rowlist">' + mine.slice(0, 6).map(function(a){ return '<button class="row" type="button" data-vq="appt" data-id="' + a.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(a.time || '') + ' ' + esc(a.clientName) + '</div><div class="sub">' + esc((a.serviceNames || []).join(', ')) + '</div></div><div class="trail"><span class="rolebadge">' + esc(tr(VS_STATUS[a.status] || a.status)) + '</span></div></button>'; }).join('') + '</div>' : '<div class="banner" style="display:block;">' + tr('No clients booked for you right now.') + '</div>') +
      '<div class="qa-row">' + vTile('appts', 'clock', 'Appointments') + vTile('queue', 'people', 'Walk in queue', queue ? queue + ' ' + tr('waiting') : '') + vTile('newbook', 'plus', 'New booking') + vTile('clients', 'people', 'Clients') + '</div>';
  } else {
    var arr = vList('hosBookings').filter(function(b){ return b.status === 'reserved' && b.checkIn === today; }).length, dep = vList('hosBookings').filter(function(b){ return b.status === 'in' && b.checkOut <= today; }).length, tabs = vList('hosTabs').filter(function(x){ return x.status === 'open'; }).length;
    h += '<div class="section-title">' + tr('Front desk today') + '</div><div class="stats">' + vStat('Arriving today', arr) + vStat('Leaving today', dep) + vStat('Open tabs', tabs) + '</div>' +
      '<div class="qa-row">' + vTile('bookings', 'clock', 'Bookings') + vTile('newstay', 'plus', 'New booking') + vTile('tabs', 'receipt', 'Tabs') + vTile('rooms', 'box', 'Rooms') + '</div>';
  }
  return h;
}
function vertInit(){
  if(_vInit) return; _vInit = true;
  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-vq]') : null; if(!el) return;
    var a = el.getAttribute('data-vq'), id = el.getAttribute('data-id') || '';
    var go = { sell:function(){ setTab('sell'); }, stock:function(){ setTab('stock'); }, expenses:function(){ setTab('expenses'); }, reports:function(){ setTab('reports'); },
      appts:function(){ openApptSheet(todayKey()); }, queue:openQueueSheet, clients:openClientsSheet, services:openServicesSheet, earn:openEarningsSheet, newbook:function(){ openApptForm(null, todayKey()); },
      bookings:openBookingsSheet, rooms:openRoomsSheet, tabs:openTabsSheet, guests:openGuestsSheet, comply:openComplySheet, kitchen:function(){ openKitchenWeights(''); }, newstay:function(){ openStayForm(null); },
      team:openTeamSheet, addstaff:function(){ openStaffSheet(null); }, suppliers:function(){ handleDrawerAction('suppliers'); }, accountant:function(){ handleDrawerAction('accountant'); }, msgs:openInboxSheet, tools:openBizHub, till:function(){ setTab('till'); }, settings:openSettingsSheet, smart:openSmartToolsSheet, assistant:openAgentSheet, vat:function(){ handleDrawerAction('vat'); }, invoices:function(){ setTab('invoices'); },
      retail:function(){ State.showRetailDash = true; render(); }, vert:function(){ State.showRetailDash = false; render(); },
      appt:function(){ var a2 = vList('appointments').find(function(x){ return x.id === id; }); if(a2) openApptSheet(a2.date); }, stay:function(){ var b = vList('hosBookings').find(function(x){ return x.id === id; }); if(b) openStayView(b); } }[a];
    if(go){ e.preventDefault(); go(); }
  });
}

/* ==================================== BARBERSHOP AND SALON ==================================== */
function vServices(){ return (State.products || []).filter(function(p){ return p.isService; }); }
var VS_STATUS = { booked:'Booked', arrived:'Arrived', inchair:'In the chair', waiting:'Waiting', done:'Done', noshow:'No show', cancelled:'Cancelled' };
function vApptsOn(date){ return vList('appointments').filter(function(a){ return a.date === date && a.status !== 'cancelled'; }); }
function vBeautyDash(){
  var t = todayKey(), all = vApptsOn(t), sales = vSalesToday(), total = vSum(sales, function(s){ return s.total; });
  var todo = all.filter(function(a){ return a.status !== 'done' && a.status !== 'noshow'; }).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); });
  var waiting = all.filter(function(a){ return a.status === 'waiting'; }).length, done = all.filter(function(a){ return a.status === 'done'; }).length, ns = all.filter(function(a){ return a.status === 'noshow'; }).length;
  var tomorrow = vApptsOn(vAddDays(t, 1)).length;
  var h = vHero('Today’s takings', fmtMoney(total), done + ' ' + tr('done') + ', ' + todo.length + ' ' + tr('still to come'));
  h += '<div class="qa-row">' + vTile('newbook', 'plus', 'New booking') + vTile('queue', 'people', 'Walk in') + vTile('clients', 'people', 'Clients') + '</div>';
  h += '<div class="section-title">' + tr('Today at a glance') + '</div><div class="stats">' + vStat('Bookings today', all.length) + vStat('Walk ins waiting', waiting) + vStat('Done', done, 'var(--success)') + vStat('No shows', ns, ns ? 'var(--danger)' : '') + vStat('Tomorrow', tomorrow + ' ' + tr('booked')) + vStat('Clients', vClientsList().length) + '</div>';
  h += '<div class="section-title">' + tr('Next up') + '</div>';
  h += todo.length ? '<div class="rowlist">' + todo.slice(0, 5).map(function(a){
    return '<button class="row" type="button" data-vq="appt" data-id="' + a.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(a.time || '') + ' ' + esc(a.clientName || '') + '</div><div class="sub">' + esc((a.serviceNames || []).join(', ')) + (a.stylistName ? ' · ' + esc(a.stylistName) : '') + '</div></div><div class="trail"><span class="rolebadge">' + esc(tr(VS_STATUS[a.status] || a.status)) + '</span></div></button>';
  }).join('') + '</div>' : '<div class="banner" style="display:block;">' + tr('No one is booked yet today. Tap New booking, or Walk in when someone arrives.') + '</div>';
  h += '<div class="section-title">' + tr('Your salon') + '</div><div class="qa-row">' + vTile('appts', 'clock', 'Appointments') + vTile('services', 'clipboard', 'Services') + vTile('earn', 'chartbar', 'Earnings') + vTile('reports', 'chartbar', 'Reports') + '</div>';
  return h;
}

var VS_STARTER = [
  ['Men’s haircut', 60, 30, 'Barber'], ['Fade', 80, 40, 'Barber'], ['Kids haircut', 50, 25, 'Barber'], ['Beard trim', 40, 15, 'Barber'], ['Shave', 50, 20, 'Barber'], ['Haircut and beard', 90, 45, 'Barber'], ['Line up', 30, 15, 'Barber'],
  ['Wash and blow dry', 120, 45, 'Hair'], ['Box braids', 450, 240, 'Hair'], ['Cornrows', 200, 90, 'Hair'], ['Weave install', 600, 180, 'Hair'], ['Relaxer', 250, 90, 'Hair'], ['Hair colour', 350, 120, 'Hair'], ['Deep conditioning treatment', 150, 45, 'Hair'],
  ['Gel nails', 250, 60, 'Nails'], ['Manicure', 120, 45, 'Nails'], ['Pedicure', 180, 60, 'Nails'], ['Makeup', 300, 60, 'Beauty'], ['Eyebrow shaping', 60, 20, 'Beauty']
];
function openServicesSheet(){
  var list = vServices().sort(function(a, b){ return String(a.category || '').localeCompare(String(b.category || '')) || String(a.name).localeCompare(String(b.name)); });
  var html = '<div class="sheet-head"><h2>' + tr('Services and prices') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('These are what you book and charge. Services have no stock count. The starter prices are only examples in Namibian dollars, change them to your own prices.') + '</div>' +
    (list.length ? '<div class="rowlist">' + list.map(function(p){ return '<button class="row" type="button" data-sv="' + p.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(p.name) + '</div><div class="sub">' + esc(p.category || '') + ' · ' + (p.durationMin || 30) + ' ' + tr('min') + '</div></div><div class="trail num"><b>' + fmtMoney(p.sellPrice || 0) + '</b></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No services yet') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="svAdd" type="button">' + tr('Add a service') + '</button>' + (list.length ? '' : '<button class="btn btn-accent" id="svStarter" type="button">' + tr('Add starter services') + '</button>') + '<button class="btn btn-ghost" id="svClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#svClose').addEventListener('click', closeModal);
  ov.querySelector('#svAdd').addEventListener('click', function(){ openServiceForm(null); });
  var st = ov.querySelector('#svStarter'); if(st) st.addEventListener('click', function(){
    VS_STARTER.forEach(function(s){ refs.products.doc().set({ name:s[0], category:s[3], unit:'', costPrice:0, sellPrice:s[1], stockQty:null, lowStock:null, barcode:'', expiryDate:'', supplierId:'', isService:true, durationMin:s[2], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() }); });
    logAudit('create', 'product', null, 'Added starter salon services'); syncNowSafe(); closeModal(); setTimeout(openServicesSheet, 400);
  });
  ov.querySelectorAll('[data-sv]').forEach(function(b){ b.addEventListener('click', function(){ openServiceForm(vServices().find(function(p){ return p.id === b.getAttribute('data-sv'); })); }); });
}
function openServiceForm(p){
  var html = '<div class="sheet-head"><h2>' + tr(p ? 'Edit service' : 'Add a service') + '</h2></div>' +
    vField('Service name', '<input id="svName" value="' + esc(p ? p.name : '') + '" placeholder="e.g. Fade">') +
    '<div class="field-row">' + vField('Price (N$)', '<input id="svPrice" type="number" inputmode="decimal" step="0.01" value="' + (p ? p.sellPrice : '') + '">') + vField('Minutes it takes', '<input id="svMin" type="number" inputmode="numeric" value="' + (p ? p.durationMin || 30 : 30) + '">') + '</div>' +
    vField('Group', '<select id="svCat">' + vOpts(['Barber', 'Hair', 'Nails', 'Beauty', 'Treatment', 'Other'].map(function(x){ return [x, x]; }), p ? p.category : 'Barber') + '</select>') +
    '<div id="svErr"></div><div class="actions"><button class="btn btn-primary btn-block" id="svSave" type="button">' + tr('Save') + '</button>' + (p ? '<button class="btn btn-danger" id="svOff" type="button">' + tr('Hide this service') + '</button>' : '') + '<button class="btn btn-ghost" id="svBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#svBack').addEventListener('click', function(){ closeModal(); openServicesSheet(); });
  ov.querySelector('#svSave').addEventListener('click', function(){
    var name = ov.querySelector('#svName').value.trim(), price = parseFloat(ov.querySelector('#svPrice').value);
    if(!name || !isFinite(price) || price < 0){ ov.querySelector('#svErr').innerHTML = '<div class="banner">' + esc(tr('Enter the service name and its price.')) + '</div>'; return; }
    var d = { name:name, sellPrice:price, durationMin:parseInt(ov.querySelector('#svMin').value, 10) || 30, category:ov.querySelector('#svCat').value, isService:true, stockQty:null, updatedAt:new Date().toISOString() };
    if(p){ refs.products.doc(p.id).update(d); logAudit('update', 'product', p.id, 'Edited service ' + name); }
    else { refs.products.doc().set(Object.assign({ costPrice:0, unit:'', lowStock:null, barcode:'', expiryDate:'', supplierId:'', createdAt:new Date().toISOString() }, d)); logAudit('create', 'product', null, 'Added service ' + name); }
    syncNowSafe(); closeModal(); setTimeout(openServicesSheet, 350);
  });
  var off = ov.querySelector('#svOff'); if(off) off.addEventListener('click', function(){ refs.products.doc(p.id).update({ hidden:true, isService:true, archived:true }); logAudit('update', 'product', p.id, 'Hid service ' + p.name); closeModal(); setTimeout(openServicesSheet, 350); });
}

/* ---- appointments ---- */
function openApptSheet(date){
  var list = vApptsOn(date).sort(function(a, b){ return String(a.time).localeCompare(String(b.time)); });
  var html = '<div class="sheet-head"><h2>' + tr('Appointments') + '</h2></div>' +
    '<div class="actions" style="margin:0 0 8px;"><button class="btn btn-ghost" id="apPrev" type="button">&larr;</button><button class="btn btn-ghost" id="apToday" type="button" style="flex:1;">' + esc(date === todayKey() ? tr('Today') + ', ' : '') + esc(vDayLabel(date)) + '</button><button class="btn btn-ghost" id="apNext" type="button">&rarr;</button></div>' +
    (list.length ? '<div class="rowlist">' + list.map(function(a){
      var late = a.status === 'booked' && date === todayKey() && String(a.time) < new Date().toTimeString().slice(0, 5);
      return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(a.time || '') + ' ' + esc(a.clientName || '') + '</div><div class="sub">' + esc((a.serviceNames || []).join(', ')) + (a.stylistName ? ' · ' + esc(a.stylistName) : '') + (a.deposit ? ' · ' + tr('deposit') + ' ' + fmtMoney(a.deposit) : '') + '</div>' + (a.notes ? '<div class="sub">' + esc(a.notes) + '</div>' : '') + '</div><div class="trail num"><b>' + fmtMoney(a.total || 0) + '</b><div class="sub" style="color:' + (late ? 'var(--danger)' : 'inherit') + ';">' + esc(tr(VS_STATUS[a.status] || a.status)) + (late ? ' ' + tr('(late)') : '') + '</div></div></div>' +
        '<div class="actions" style="margin:8px 0 0;flex-wrap:wrap;">' + apptButtons(a) + '</div></div>';
    }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No appointments this day') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="apNew" type="button">' + tr('New booking') + '</button><button class="btn btn-ghost" id="apClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#apClose').addEventListener('click', closeModal);
  ov.querySelector('#apNew').addEventListener('click', function(){ closeModal(); openApptForm(null, date); });
  ov.querySelector('#apPrev').addEventListener('click', function(){ closeModal(); openApptSheet(vAddDays(date, -1)); });
  ov.querySelector('#apNext').addEventListener('click', function(){ closeModal(); openApptSheet(vAddDays(date, 1)); });
  ov.querySelector('#apToday').addEventListener('click', function(){ closeModal(); openApptSheet(todayKey()); });
  ov.querySelectorAll('[data-ap]').forEach(function(b){ b.addEventListener('click', function(){ apptAction(b.getAttribute('data-id'), b.getAttribute('data-ap'), date); }); });
}
function apptButtons(a){
  var b = function(k, label, cls){ return '<button class="btn ' + (cls || 'btn-ghost') + '" type="button" data-ap="' + k + '" data-id="' + a.id + '" style="padding:6px 10px;font-size:12.5px;">' + tr(label) + '</button>'; };
  var out = '';
  if(a.status === 'booked') out += b('arrived', 'Arrived', 'btn-accent') + b('remind', 'WhatsApp reminder') + b('noshow', 'No show') + b('cancel', 'Cancel');
  else if(a.status === 'arrived' || a.status === 'waiting') out += b('start', 'Start', 'btn-accent') + b('charge', 'Charge', 'btn-primary') + b('cancel', 'Cancel');
  else if(a.status === 'inchair') out += b('charge', 'Finish and charge', 'btn-primary');
  else if(a.status === 'noshow') out += b('rebook', 'Rebook');
  return out;
}
function apptAction(id, act, date){
  var a = vList('appointments').find(function(x){ return x.id === id; }); if(!a) return;
  if(act === 'arrived') vPatch('appointments', id, { status:'arrived' });
  else if(act === 'start') vPatch('appointments', id, { status:'inchair' });
  else if(act === 'noshow'){ vPatch('appointments', id, { status:'noshow' }); logAudit('other', 'appointment', id, 'No show: ' + a.clientName); }
  else if(act === 'cancel'){ vPatch('appointments', id, { status:'cancelled' }); logAudit('other', 'appointment', id, 'Cancelled: ' + a.clientName); }
  else if(act === 'rebook'){ closeModal(); openApptForm(null, vAddDays(todayKey(), 1), a); return; }
  else if(act === 'remind'){
    var link = vWaLink(a.clientPhone, 'Hello ' + (a.clientName || '') + ', this is a reminder of your appointment at ' + vShop() + ' on ' + vDayLabel(a.date) + ' at ' + a.time + '. Reply to confirm. Thank you.');
    if(!link){ toast(tr('Add the client phone number first.')); return; } window.open(link, '_blank', 'noopener'); return;
  } else if(act === 'charge'){
    if(!vCartIsFree()) return;
    var svc = (a.serviceIds || []).map(function(sid){ return State.products.find(function(p){ return p.id === sid; }); }).filter(Boolean);
    if(!svc.length){ toast(tr('This booking has no services. Edit it or sell from the Sell page.')); return; }
    svc.forEach(function(p){ vCartAdd({ productId:p.id, name:p.name, unitPrice:p.sellPrice || 0, cost:p.costPrice || 0, unit:'', apptId:a.id, stylistId:a.stylistId || '', stylistName:a.stylistName || '' }); });
    vOpenCharge(); return;
  }
  closeModal(); openApptSheet(date);
}
function openApptForm(a, date, from){
  var svc = vServices(), staff = vStaff(), src = a || from || {};
  var html = '<div class="sheet-head"><h2>' + tr(a ? 'Edit booking' : 'New booking') + '</h2></div>' +
    vField('Client name', '<input id="apName" list="apClients" autocomplete="off" value="' + esc(src.clientName || '') + '"><datalist id="apClients">' + vClientsList().map(function(c){ return '<option value="' + esc(c.name) + '">'; }).join('') + '</datalist>') +
    vField('Phone or WhatsApp', '<input id="apPhone" inputmode="tel" placeholder="081 234 5678" value="' + esc(src.clientPhone || '') + '">') +
    vField('Services', svc.length ? '<div id="apSvc" style="display:grid;gap:6px;">' + svc.map(function(p){ return '<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" data-s="' + p.id + '" style="width:auto;"' + ((src.serviceIds || []).indexOf(p.id) > -1 ? ' checked' : '') + '><span style="flex:1;">' + esc(p.name) + '</span><span class="num">' + fmtMoney(p.sellPrice || 0) + '</span></label>'; }).join('') + '</div>' : '<div class="banner">' + tr('Add your services first under Services and prices.') + '</div>') +
    '<div class="field-row">' + vField('Date', '<input id="apDate" type="date" value="' + (src.date && a ? src.date : date) + '">') + vField('Time', '<input id="apTime" type="time" value="' + (a ? a.time : '09:00') + '">') + '</div>' +
    vField('Barber or stylist', '<select id="apStaff">' + vOpts(staff.map(function(u){ return [u.id, u.name]; }), src.stylistId, 'Anyone') + '</select>') +
    '<div class="field-row">' + vField('Deposit received (N$, optional)', '<input id="apDep" type="number" inputmode="decimal" step="0.01" value="' + (src.deposit || '') + '">') + '</div>' +
    vField('Notes (hair type, style wanted, allergies)', '<textarea id="apNotes" rows="2">' + esc(src.notes || '') + '</textarea>') +
    '<div id="apErr"></div><div class="actions"><button class="btn btn-primary btn-block" id="apSave" type="button">' + tr('Save booking') + '</button><button class="btn btn-ghost" id="apBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#apBack').addEventListener('click', function(){ closeModal(); openApptSheet(date); });
  ov.querySelector('#apName').addEventListener('change', function(){ var c = vClientsList().find(function(x){ return String(x.name).toLowerCase() === ov.querySelector('#apName').value.trim().toLowerCase(); }); if(c && c.phone && !ov.querySelector('#apPhone').value) ov.querySelector('#apPhone').value = c.phone; });
  ov.querySelector('#apSave').addEventListener('click', function(){
    var name = ov.querySelector('#apName').value.trim(), ids = [].slice.call(ov.querySelectorAll('[data-s]:checked')).map(function(x){ return x.getAttribute('data-s'); }),
        d = ov.querySelector('#apDate').value, t = ov.querySelector('#apTime').value;
    function fail(m){ ov.querySelector('#apErr').innerHTML = '<div class="banner">' + esc(tr(m)) + '</div>'; }
    if(!name) return fail('Enter the client name.'); if(!d || !t) return fail('Choose the date and time.');
    var sv = ids.map(function(i){ return State.products.find(function(p){ return p.id === i; }); }).filter(Boolean);
    var su = vStaff().find(function(u){ return u.id === ov.querySelector('#apStaff').value; });
    var clash = su && vList('appointments').some(function(x){ return x.id !== (a && a.id) && x.stylistId === su.id && x.date === d && x.time === t && x.status !== 'cancelled' && x.status !== 'noshow'; });
    if(clash) return fail('This person already has a booking at that time. Choose another time or person.');
    var phone = ov.querySelector('#apPhone').value.trim();
    var cust = vClientsList().find(function(c){ return String(c.name).toLowerCase() === name.toLowerCase(); });
    if(!cust){ var cid = uid('c'); refs.customers.doc(cid).set({ name:name, phone:phone, balance:0, createdAt:new Date().toISOString() }); cust = { id:cid }; }
    else if(phone && !cust.phone) refs.customers.doc(cust.id).update({ phone:phone });
    var doc = { clientName:name, clientPhone:phone, customerId:cust.id, serviceIds:ids, serviceNames:sv.map(function(p){ return p.name; }), total:vSum(sv, function(p){ return p.sellPrice; }), durationMin:vSum(sv, function(p){ return p.durationMin || 30; }) || 30,
      stylistId:su ? su.id : '', stylistName:su ? su.name : '', date:d, time:t, status:a ? a.status : 'booked', kind:'booking', deposit:parseFloat(ov.querySelector('#apDep').value) || 0, notes:ov.querySelector('#apNotes').value.trim(), createdAt:a ? a.createdAt : new Date().toISOString() };
    vSave('appointments', a ? a.id : uid('ap'), doc); logAudit('create', 'appointment', null, 'Booking for ' + name + ' on ' + d + ' ' + t); syncNowSafe();
    closeModal(); openApptSheet(d);
  });
}

/* ---- walk in queue ---- */
function openQueueSheet(){
  var t = todayKey(), q = vList('appointments').filter(function(a){ return a.date === t && (a.status === 'waiting' || a.status === 'inchair') && a.kind === 'walkin'; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); });
  var svc = vServices(), staff = vStaff();
  var html = '<div class="sheet-head"><h2>' + tr('Walk in queue') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Add people who arrive without a booking. Start them when a chair is free, then charge when done.') + '</div>' +
    (q.length ? '<div class="rowlist">' + q.map(function(a, i){ return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;"><div class="main"><div class="title">' + (a.status === 'waiting' ? (i + 1) + '. ' : '') + esc(a.clientName) + '</div><div class="sub">' + esc((a.serviceNames || []).join(', ')) + (a.stylistName ? ' · ' + esc(a.stylistName) : '') + '</div></div><div class="trail num"><b>' + fmtMoney(a.total || 0) + '</b><div class="sub">' + esc(tr(VS_STATUS[a.status])) + '</div></div></div><div class="actions" style="margin:8px 0 0;">' + apptButtons(a) + '</div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Nobody waiting') + '</div></div>') +
    '<div class="section-title">' + tr('Add someone') + '</div>' +
    vField('Name', '<input id="qName" placeholder="First name">') + vField('Service', '<select id="qSvc">' + vOpts(svc.map(function(p){ return [p.id, p.name + ' (' + fmtMoney(p.sellPrice || 0) + ')']; }), '', 'Choose a service') + '</select>') +
    vField('Barber or stylist', '<select id="qStaff">' + vOpts(staff.map(function(u){ return [u.id, u.name]; }), '', 'Next free') + '</select>') +
    '<div id="qErr"></div><div class="actions"><button class="btn btn-primary" id="qAdd" type="button">' + tr('Add to the queue') + '</button><button class="btn btn-ghost" id="qClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#qClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-ap]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.getAttribute('data-id'), act = b.getAttribute('data-ap');
    if(act === 'cancel') { apptAction(id, act, t); closeModal(); openQueueSheet(); return; }
    if(act === 'start'){ vPatch('appointments', id, { status:'inchair' }); closeModal(); openQueueSheet(); return; }
    apptAction(id, act, t);
  }); });
  ov.querySelector('#qAdd').addEventListener('click', function(){
    var name = ov.querySelector('#qName').value.trim(), p = svc.find(function(x){ return x.id === ov.querySelector('#qSvc').value; });
    if(!name || !p){ ov.querySelector('#qErr').innerHTML = '<div class="banner">' + esc(tr('Enter a name and choose a service.')) + '</div>'; return; }
    var su = staff.find(function(u){ return u.id === ov.querySelector('#qStaff').value; });
    vSave('appointments', uid('ap'), { clientName:name, clientPhone:'', customerId:'', serviceIds:[p.id], serviceNames:[p.name], total:p.sellPrice || 0, durationMin:p.durationMin || 30, stylistId:su ? su.id : '', stylistName:su ? su.name : '', date:t, time:new Date().toTimeString().slice(0, 5), status:'waiting', kind:'walkin', deposit:0, notes:'', createdAt:new Date().toISOString() });
    syncNowSafe(); closeModal(); openQueueSheet();
  });
}

/* ---- clients ---- */
function vClientVisits(c){ return (State.sales || []).filter(function(s){ return s.customerId === c.id && s.appointmentId; }).length + vList('appointments').filter(function(a){ return a.customerId === c.id && a.status === 'done' && !(State.sales || []).some(function(s){ return s.appointmentId === a.id; }); }).length; }
function openClientsSheet(){
  var html = '<div class="sheet-head"><h2>' + tr('Clients') + '</h2></div><div class="searchbar" style="margin-bottom:10px;">' + ICONS.search + '<input id="clQ" placeholder="' + esc(tr('Search clients')) + '"></div><div id="clList"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="clNew" type="button">' + tr('Add a client') + '</button><button class="btn btn-ghost" id="clClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#clClose').addEventListener('click', closeModal);
  ov.querySelector('#clNew').addEventListener('click', function(){ closeModal(); openClientForm(null); });
  function paint(){
    var q = (ov.querySelector('#clQ').value || '').toLowerCase(), list = vClientsList().filter(function(c){ return !q || String(c.name).toLowerCase().indexOf(q) > -1 || String(c.phone || '').indexOf(q) > -1; }).slice(0, 80);
    ov.querySelector('#clList').innerHTML = list.length ? '<div class="rowlist">' + list.map(function(c){ var v = vClientVisits(c); return '<button class="row" type="button" data-cl="' + c.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(c.name) + '</div><div class="sub">' + esc(c.phone || tr('No phone')) + (c.prefs ? ' · ' + esc(String(c.prefs).slice(0, 40)) : '') + '</div></div><div class="trail">' + v + ' ' + tr(v === 1 ? 'visit' : 'visits') + '</div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No clients yet. They are added when you book them.') + '</div></div>';
    ov.querySelectorAll('[data-cl]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openClientForm(vClientsList().find(function(c){ return c.id === b.getAttribute('data-cl'); })); }); });
  }
  ov.querySelector('#clQ').addEventListener('input', paint); paint();
}
function openClientForm(c){
  var hist = c ? vList('appointments').filter(function(a){ return a.customerId === c.id; }).sort(function(a, b){ return String(b.date).localeCompare(String(a.date)); }).slice(0, 8) : [];
  var html = '<div class="sheet-head"><h2>' + tr(c ? 'Client' : 'Add a client') + '</h2></div>' + vField('Name', '<input id="cfName" value="' + esc(c ? c.name : '') + '">') + vField('Phone or WhatsApp', '<input id="cfPhone" inputmode="tel" value="' + esc(c ? c.phone || '' : '') + '">') +
    vField('Preferences and notes (style, hair type, products, allergies)', '<textarea id="cfPrefs" rows="3">' + esc(c ? c.prefs || '' : '') + '</textarea>') +
    (c ? '<div class="section-title">' + tr('Recent visits') + '</div>' + (hist.length ? '<div class="rowlist">' + hist.map(function(a){ return '<div class="row"><div class="main"><div class="title">' + esc(vDayLabel(a.date)) + '</div><div class="sub">' + esc((a.serviceNames || []).join(', ')) + '</div></div><div class="trail">' + esc(tr(VS_STATUS[a.status] || a.status)) + '</div></div>'; }).join('') + '</div>' : '<div class="banner" style="display:block;">' + tr('No visits yet.') + '</div>') : '') +
    '<div class="actions"><button class="btn btn-primary" id="cfSave" type="button">' + tr('Save') + '</button>' + (c ? '<button class="btn btn-accent" id="cfBook" type="button">' + tr('Book now') + '</button>' : '') + '<button class="btn btn-ghost" id="cfBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#cfBack').addEventListener('click', function(){ closeModal(); openClientsSheet(); });
  ov.querySelector('#cfSave').addEventListener('click', function(){
    var name = ov.querySelector('#cfName').value.trim(); if(!name){ toast(tr('Enter the client name.')); return; }
    var d = { name:name, phone:ov.querySelector('#cfPhone').value.trim(), prefs:ov.querySelector('#cfPrefs').value.trim() };
    if(c) refs.customers.doc(c.id).update(d); else refs.customers.doc(uid('c')).set(Object.assign({ balance:0, createdAt:new Date().toISOString() }, d));
    syncNowSafe(); closeModal(); openClientsSheet();
  });
  var bk = ov.querySelector('#cfBook'); if(bk) bk.addEventListener('click', function(){ closeModal(); openApptForm(null, todayKey(), { clientName:c.name, clientPhone:c.phone }); });
}

/* ---- stylist earnings: commission or chair rent, from sales made through bookings ---- */
function openEarningsSheet(){
  if(!isManagerOrOwner()){ toast(tr('Earnings are for owners and managers.')); return; }
  var now = new Date(), mo = new Date(now.getFullYear(), now.getMonth(), 1).getTime(), wk = Date.now() - 7 * 86400000, tdy = new Date(todayKey() + 'T00:00:00').getTime();
  var rows = vStaff().map(function(u){
    var mine = (State.sales || []).filter(function(s){ return s.stylistId === u.id; });
    var inP = function(t){ return mine.filter(function(s){ return tms(s.createdAt) >= t; }); };
    var pct = Number(u.commissionPct) || 0, rent = Number(u.chairRent) || 0, m = vSum(inP(mo), function(s){ return s.total; });
    return { u:u, today:vSum(inP(tdy), function(s){ return s.total; }), week:vSum(inP(wk), function(s){ return s.total; }), month:m, jobs:inP(mo).length, pct:pct, rent:rent, earn:Math.round(m * pct) / 100 };
  });
  var html = '<div class="sheet-head"><h2>' + tr('Stylist earnings') + '</h2></div><div class="banner" style="display:block;">' + tr('Worked out from sales charged through bookings and the walk in queue. Set each person’s commission percent, or a weekly chair rent if they rent a chair from you. Check payouts against your agreement with each person.') + '</div>' +
    (rows.length ? '<div class="rowlist">' + rows.map(function(r){ return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;"><div class="main"><div class="title">' + esc(r.u.name) + '</div><div class="sub">' + tr('Today') + ' ' + fmtMoney(r.today) + ' · ' + tr('7 days') + ' ' + fmtMoney(r.week) + ' · ' + r.jobs + ' ' + tr('jobs this month') + '</div></div><div class="trail num"><b>' + fmtMoney(r.month) + '</b><div class="sub">' + tr('this month') + '</div></div></div>' +
      '<div style="display:flex;gap:8px;align-items:end;margin-top:8px;"><div class="field" style="margin:0;flex:1;"><label>' + tr('Commission %') + '</label><input type="number" inputmode="decimal" min="0" max="100" data-pct="' + r.u.id + '" value="' + (r.pct || '') + '"></div><div class="field" style="margin:0;flex:1;"><label>' + tr('Chair rent per week (N$)') + '</label><input type="number" inputmode="decimal" min="0" data-rent="' + r.u.id + '" value="' + (r.rent || '') + '"></div></div>' +
      '<div class="sub" style="margin-top:6px;">' + (r.pct ? tr('Earned this month') + ' ' + fmtMoney(r.earn) + '. ' : '') + (r.rent ? tr('Rent due each week') + ' ' + fmtMoney(r.rent) + '.' : '') + '</div>' +
      (r.pct && r.earn > 0 ? '<div class="actions" style="margin:6px 0 0;"><button class="btn btn-ghost" type="button" data-pay="' + r.u.id + '" style="padding:6px 10px;font-size:12.5px;">' + tr('Record payout as an expense') + '</button></div>' : '') + '</div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Add your team under Employee tracking first.') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="erSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="erClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#erClose').addEventListener('click', closeModal);
  ov.querySelector('#erSave').addEventListener('click', function(){
    rows.forEach(function(r){ var p = parseFloat(ov.querySelector('[data-pct="' + r.u.id + '"]').value) || 0, c = parseFloat(ov.querySelector('[data-rent="' + r.u.id + '"]').value) || 0;
      if(p !== r.pct || c !== r.rent) refs.users.doc(r.u.id).update({ commissionPct:Math.min(100, Math.max(0, p)), chairRent:Math.max(0, c) }); });
    toast(tr('Saved')); closeModal();
  });
  ov.querySelectorAll('[data-pay]').forEach(function(b){ b.addEventListener('click', function(){
    var r = rows.find(function(x){ return x.u.id === b.getAttribute('data-pay'); }); if(!r) return;
    refs.expenses.doc().set({ category:'Wages', amount:r.earn, note:'Commission for ' + r.u.name, paidFrom:'Cash drawer', ref:'', createdAt:new Date().toISOString() });
    logAudit('create', 'expense', null, 'Commission payout ' + fmtMoney(r.earn) + ' for ' + r.u.name); toast(tr('Payout recorded under Expenses')); b.disabled = true;
  }); });
}

/* ==================================== HOSPITALITY ==================================== */
function vRooms(){ return vList('hosRooms').filter(function(r){ return r.active !== false; }); }
function vStaysOn(date){ return vList('hosBookings').filter(function(b){ return b.status !== 'cancelled' && b.checkIn <= date && b.checkOut > date; }); }
function vRoomFree(roomId, a, b, exceptId){ return !vList('hosBookings').some(function(x){ return x.id !== exceptId && x.roomId === roomId && x.status !== 'cancelled' && x.status !== 'out' && x.checkIn < b && x.checkOut > a; }); }
function vGlance(icon, label, val, color){ return '<div class="stat"><span class="vhd-ico">' + (ICONS[icon] || ICONS.clipboard) + '</span><div><div class="lbl">' + tr(label) + '</div><div class="v num small"' + (color ? ' style="color:' + color + ';"' : '') + '>' + val + '</div></div></div>'; }
/* one card per department with its own live numbers; a tap opens that department */
function vDeptCards(t){
  var tasks = vList('hosTasks').filter(function(x){ return x.status !== 'cancelled'; }), done = tasks.filter(function(x){ return x.status === 'done'; }).length, open = tasks.length - done,
      fix = vList('hosMaint').filter(function(x){ return x.status === 'open'; }), urgent = fix.filter(function(x){ return x.urgent; }).length,
      dirty = vRooms().filter(function(r){ return r.status === 'dirty'; }).length,
      resv = vList('hosTableRes').filter(function(x){ return x.status === 'booked' && x.date === t; }).length,
      drives = vList('hosActivities').filter(function(x){ return x.status === 'booked' && x.date === t; }).length,
      news = vList('hosNews').filter(function(x){ return x.active !== false; }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); });
  var cards = [
    ['v-tasks', 'Staff tasks', open + ' ' + tr('open'), tasks.length ? Math.round(done * 100 / tasks.length) + '% ' + tr('completed') : tr('No tasks yet')],
    ['v-house', 'Housekeeping', dirty + ' ' + tr('to clean'), dirty ? tr('Rooms waiting') : tr('All caught up')],
    ['v-maint', 'Maintenance', fix.length + ' ' + tr('open'), urgent + ' ' + tr('urgent')],
    ['v-resv', 'Restaurant', resv + ' ' + tr('reserved'), tr('Tables today')],
    ['v-activities', 'Activities', drives + ' ' + tr('booked'), tr('Drives today')],
    ['v-news', 'News', String(news.length), news.length ? news[0].title : tr('No announcements')]
  ];
  return '<div class="section-title">' + tr('Departments today') + '</div><div class="vhd-depts">' + cards.map(function(c){
    return '<button class="stat" type="button" data-dept="' + c[0] + '"><span class="vhd-ico">' + (RS_NAV_ICON[c[0]] || '') + '</span><span style="min-width:0;"><span class="lbl">' + tr(c[1]) + '</span><span class="v num small">' + esc(c[2]) + '</span><span class="vhd-sub">' + esc(c[3]) + '</span></span></button>'; }).join('') + '</div>';
}
(function(){ try{ document.addEventListener('click', function(e){ var b = e.target && e.target.closest ? e.target.closest('[data-dept]') : null; if(b) vertDrawerAction(b.getAttribute('data-dept')); }); }catch(e){} })();
function vHospDash(){
  var t = todayKey(), rooms = vRooms(), inhouse = vList('hosBookings').filter(function(b){ return b.status === 'in'; }),
      arrivals = vList('hosBookings').filter(function(b){ return b.status === 'reserved' && b.checkIn === t; }), departs = inhouse.filter(function(b){ return b.checkOut <= t; }),
      sales = vSalesToday(), total = vSum(sales, function(s){ return s.total; }), occ = rooms.length ? Math.round(inhouse.length * 100 / rooms.length) : 0, tabs = vList('hosTabs').filter(function(x){ return x.status === 'open'; });
  var h = vHero('Today’s takings', fmtMoney(total), occ + '% ' + tr('occupied') + ', ' + inhouse.length + ' ' + tr('of') + ' ' + rooms.length + ' ' + tr(rooms.length === 1 ? 'room' : 'rooms'));
  h += '<div class="qa-row vhd-main">' + vTile('newstay', 'plus', 'New booking') + '</div>';
  h += '<div class="section-title">' + tr('Today at a glance') + '</div><div class="stats">' + vGlance('clock', 'Arriving today', arrivals.length) + vGlance('receipt', 'Leaving today', departs.length, departs.length ? 'var(--warn,#d98e2b)' : '') + vGlance('box', 'In house', inhouse.length + ' ' + tr(inhouse.length === 1 ? 'room' : 'rooms')) + vGlance('invoice', 'Open tabs', tabs.length) + vGlance('clipboard', 'Rooms ready', rooms.filter(function(r){ return (r.status || 'clean') === 'clean' && !inhouse.some(function(b){ return b.roomId === r.id; }); }).length) + vGlance('people', 'Guests this month', vList('hosBookings').filter(function(b){ return String(b.checkIn).slice(0, 7) === t.slice(0, 7) && b.status !== 'cancelled'; }).length) + '</div>';
  h += '<div class="section-title">' + tr('Arrivals and departures') + '</div>';
  var ad = arrivals.map(function(b){ return [b, 'Arriving']; }).concat(departs.map(function(b){ return [b, 'Leaving']; }));
  h += ad.length ? '<div class="rowlist">' + ad.slice(0, 6).map(function(p){ var b = p[0]; return '<button class="row" type="button" data-vq="stay" data-id="' + b.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(b.guestName) + '</div><div class="sub">' + esc(b.roomName || '') + ' · ' + nightsTxt(vNights(b.checkIn, b.checkOut)) + '</div></div><div class="trail"><span class="rolebadge">' + tr(p[1]) + '</span></div></button>'; }).join('') + '</div>' : '<div class="banner" style="display:block;">' + tr(rooms.length ? 'No arrivals or departures today.' : 'Add your rooms first, then take bookings.') + '</div>';
  h += vDeptCards(t);
  var m = t.slice(0, 7), roomRev = 0;
  (State.sales || []).forEach(function(s){ if(String(s.createdAt).slice(0, 7) === m) (s.items || []).forEach(function(i){ if(String(i.productId).indexOf('room:') === 0) roomRev += Number(i.lineTotal) || 0; }); });
  h += '<div class="banner" style="display:block;margin-top:10px;">' + tr('Room fees this month') + ': <b>' + fmtMoney(roomRev) + '</b>. ' + tr('Estimated Namibia Tourism Board levy at 2 percent') + ': <b>' + fmtMoney(roomRev * 0.02) + '</b>. ' + tr('This is an estimate, to be confirmed with the Namibia Tourism Board.') + '</div>';
  return '<div class="vhd">' + h + '</div>';
}

/* ---- rooms ---- */
var VH_TYPES = ['Single', 'Double', 'Twin', 'Family', 'Suite', 'Chalet', 'Campsite', 'Dormitory bed'];
var VH_STATUS = { clean:'Clean and ready', dirty:'Needs cleaning', maintenance:'Out of order' };
function openRoomsSheet(){
  var rooms = vRooms(), inhouse = vList('hosBookings').filter(function(b){ return b.status === 'in'; });
  var html = '<div class="sheet-head"><h2>' + tr('Rooms') + '</h2></div>' +
    (rooms.length ? '<div class="rowlist">' + rooms.map(function(r){ var occ = inhouse.find(function(b){ return b.roomId === r.id; }); return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub">' + esc(r.type || '') + ' · ' + (r.capacity || 2) + ' ' + tr('guests') + (occ ? ' · ' + tr('In use by') + ' ' + esc(occ.guestName) : '') + '</div></div><div class="trail num"><b>' + fmtMoney(r.rate || 0) + '</b><div class="sub">' + tr('per night') + '</div></div></div><div class="actions" style="margin:8px 0 0;"><select data-rs="' + r.id + '" style="flex:1;">' + vOpts(Object.keys(VH_STATUS).map(function(k){ return [k, tr(VH_STATUS[k])]; }), r.status || 'clean') + '</select><button class="btn btn-ghost" type="button" data-re="' + r.id + '" style="padding:6px 10px;">' + tr('Edit') + '</button></div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No rooms yet') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="rmAdd" type="button">' + tr('Add a room') + '</button><button class="btn btn-ghost" id="rmBatch" type="button">' + tr('Add several rooms') + '</button><button class="btn btn-ghost" id="rmClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#rmClose').addEventListener('click', closeModal);
  ov.querySelector('#rmAdd').addEventListener('click', function(){ closeModal(); openRoomForm(null); });
  ov.querySelector('#rmBatch').addEventListener('click', function(){ closeModal(); openRoomsBatchForm(); });
  ov.querySelectorAll('[data-rs]').forEach(function(s){ s.addEventListener('change', function(){ vPatch('hosRooms', s.getAttribute('data-rs'), { status:s.value }); toast(tr('Room updated')); }); });
  ov.querySelectorAll('[data-re]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openRoomForm(rooms.find(function(r){ return r.id === b.getAttribute('data-re'); })); }); });
}
// a lodge with many rooms of one kind adds them in one go: a name start, the first number, how many, the type, the sleeps and the rate
function openRoomsBatchForm(){
  var html = '<div class="sheet-head"><h2>' + tr('Add several rooms') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('For rooms of the same kind. Example: start of the name Room, first number 1, how many 5 gives Room 1 to Room 5. You can change any room afterwards.') + '</div>' +
    '<div class="field-row">' + vField('Start of the name', '<input id="rbPre" value="Room " placeholder="e.g. Room or Chalet">') + vField('First number', '<input id="rbFrom" type="number" inputmode="numeric" value="1">') + '</div>' +
    '<div class="field-row">' + vField('How many rooms', '<input id="rbCount" type="number" inputmode="numeric" value="5">') + vField('Sleeps', '<input id="rbCap" type="number" inputmode="numeric" value="2">') + '</div>' +
    vField('Type', '<select id="rbType">' + vOpts(VH_TYPES.map(function(x){ return [x, x]; }), 'Double') + '</select>') +
    vField('Rate per night (N$)', '<input id="rbRate" type="number" inputmode="decimal" step="0.01">') +
    '<div id="rbPrev" class="note" style="margin:6px 0;"></div><div id="rbErr"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="rbSave" type="button">' + tr('Add the rooms') + '</button><button class="btn btn-ghost" id="rbBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  function names(){ var pre = ov.querySelector('#rbPre').value, from = parseInt(ov.querySelector('#rbFrom').value, 10), n = parseInt(ov.querySelector('#rbCount').value, 10), out = []; if(!isFinite(from) || !isFinite(n) || n < 1) return out; for(var i = 0; i < Math.min(n, 60); i++) out.push((pre + (from + i)).trim()); return out; }
  function prev(){ var a = names(); ov.querySelector('#rbPrev').textContent = a.length ? (a.length > 1 ? a[0] + ' ' + tr('to') + ' ' + a[a.length - 1] : a[0]) : ''; }
  ['#rbPre', '#rbFrom', '#rbCount'].forEach(function(id){ ov.querySelector(id).addEventListener('input', prev); }); prev();
  ov.querySelector('#rbBack').addEventListener('click', function(){ closeModal(); openRoomsSheet(); });
  ov.querySelector('#rbSave').addEventListener('click', function(){
    var a = names(), rate = parseFloat(ov.querySelector('#rbRate').value), n = parseInt(ov.querySelector('#rbCount').value, 10);
    if(!a.length || !isFinite(rate) || rate < 0){ ov.querySelector('#rbErr').innerHTML = '<div class="banner">' + esc(tr('Enter the first number, how many rooms and the rate.')) + '</div>'; return; }
    if(n > 60){ ov.querySelector('#rbErr').innerHTML = '<div class="banner">' + esc(tr('Add up to 60 rooms at a time.')) + '</div>'; return; }
    var have = {}; vList('hosRooms').forEach(function(x){ have[String(x.name).toLowerCase()] = 1; });
    var clash = a.filter(function(x){ return have[x.toLowerCase()]; });
    if(clash.length){ ov.querySelector('#rbErr').innerHTML = '<div class="banner">' + esc(tr('A room with this name already exists:') + ' ' + clash[0]) + '</div>'; return; }
    var type = ov.querySelector('#rbType').value, cap = parseInt(ov.querySelector('#rbCap').value, 10) || 2, now = new Date().toISOString();
    a.forEach(function(nm){ vSave('hosRooms', uid('rm'), { name:nm, type:type, capacity:cap, rate:rate, status:'clean', active:true, createdAt:now }); });
    logAudit('create', 'room', null, 'Added ' + a.length + ' rooms');
    syncNowSafe(); toast(a.length + ' ' + tr('rooms added')); closeModal(); openRoomsSheet();
  });
}
function openRoomForm(r){
  var html = '<div class="sheet-head"><h2>' + tr(r ? 'Edit room' : 'Add a room') + '</h2></div>' + vField('Room name or number', '<input id="rfName" value="' + esc(r ? r.name : '') + '" placeholder="e.g. Room 1 or Chalet Oryx">') +
    '<div class="field-row">' + vField('Type', '<select id="rfType">' + vOpts(VH_TYPES.map(function(x){ return [x, x]; }), r ? r.type : 'Double') + '</select>') + vField('Sleeps', '<input id="rfCap" type="number" inputmode="numeric" value="' + (r ? r.capacity || 2 : 2) + '">') + '</div>' +
    vField('Rate per night (N$)', '<input id="rfRate" type="number" inputmode="decimal" step="0.01" value="' + (r ? r.rate || '' : '') + '">') +
    '<div id="rfErr"></div><div class="actions"><button class="btn btn-primary" id="rfSave" type="button">' + tr('Save') + '</button>' + (r ? '<button class="btn btn-danger" id="rfOff" type="button">' + tr('Hide this room') + '</button>' : '') + '<button class="btn btn-ghost" id="rfBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#rfBack').addEventListener('click', function(){ closeModal(); openRoomsSheet(); });
  ov.querySelector('#rfSave').addEventListener('click', function(){
    var name = ov.querySelector('#rfName').value.trim(), rate = parseFloat(ov.querySelector('#rfRate').value);
    if(!name || !isFinite(rate) || rate < 0){ ov.querySelector('#rfErr').innerHTML = '<div class="banner">' + esc(tr('Enter the room name and its rate.')) + '</div>'; return; }
    vSave('hosRooms', r ? r.id : uid('rm'), { name:name, type:ov.querySelector('#rfType').value, capacity:parseInt(ov.querySelector('#rfCap').value, 10) || 2, rate:rate, status:r ? r.status : 'clean', active:true, createdAt:r ? r.createdAt : new Date().toISOString() });
    syncNowSafe(); closeModal(); openRoomsSheet();
  });
  var off = ov.querySelector('#rfOff'); if(off) off.addEventListener('click', function(){ vPatch('hosRooms', r.id, { active:false }); closeModal(); openRoomsSheet(); });
}

/* ---- room bookings: list, 14 day board, new booking, check in, check out ---- */
function openBookingsSheet(){
  var t = todayKey(), rooms = vRooms(), days = []; for(var i = 0; i < 14; i++) days.push(vAddDays(t, i));
  var open = vList('hosBookings').filter(function(b){ return b.status === 'reserved' || b.status === 'in'; }).sort(function(a, b){ return String(a.checkIn).localeCompare(String(b.checkIn)); });
  var board = rooms.length ? '<div style="overflow-x:auto;margin:6px 0 10px;"><table style="border-collapse:collapse;font-size:11px;min-width:100%;color:#EAEFFB;"><tr><th style="text-align:left;padding:3px 6px;">' + tr('Room') + '</th>' + days.map(function(d){ return '<th style="padding:3px 4px;">' + d.slice(8) + '</th>'; }).join('') + '</tr>' +
    rooms.map(function(r){ return '<tr><td style="padding:3px 6px;white-space:nowrap;">' + esc(r.name) + '</td>' + days.map(function(d){ var b = vStaysOn(d).find(function(x){ return x.roomId === r.id; }); return '<td style="padding:0;"><div style="height:22px;min-width:18px;margin:1px;border-radius:5px;background:' + (b ? (b.status === 'in' ? '#2B57D4' : '#F2C25A') : 'rgba(255,255,255,.08)') + ';" title="' + esc(b ? b.guestName : '') + '"></div></td>'; }).join('') + '</tr>'; }).join('') + '</table><div class="sub" style="margin-top:4px;"><span style="color:#2B57D4;">&#9632;</span> ' + tr('In house') + ' <span style="color:#F2C25A;">&#9632;</span> ' + tr('Reserved') + '</div></div>' : '';
  var html = '<div class="sheet-head"><h2>' + tr('Room bookings') + '</h2></div>' + board +
    (open.length ? '<div class="rowlist">' + open.map(function(b){ return '<button class="row" type="button" data-st="' + b.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(b.guestName) + '</div><div class="sub">' + esc(b.roomName || '') + ' · ' + esc(vDayLabel(b.checkIn)) + ' to ' + esc(vDayLabel(b.checkOut)) + ' · ' + nightsTxt(vNights(b.checkIn, b.checkOut)) + '</div></div><div class="trail"><span class="rolebadge">' + tr(b.status === 'in' ? 'In house' : 'Reserved') + '</span></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No current or upcoming bookings') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="bkNew" type="button">' + tr('New booking') + '</button><button class="btn btn-ghost" id="bkClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#bkClose').addEventListener('click', closeModal);
  ov.querySelector('#bkNew').addEventListener('click', function(){ closeModal(); openStayForm(null); });
  ov.querySelectorAll('[data-st]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openStayView(vList('hosBookings').find(function(x){ return x.id === b.getAttribute('data-st'); })); }); });
}
var VH_SOURCES = ['Walk in', 'Phone', 'WhatsApp', 'Booking.com', 'Airbnb', 'Travel agent', 'Other'];
function openStayForm(b){
  var rooms = vRooms(), t = todayKey();
  if(!rooms.length){ toast(tr('Add your rooms first.')); openRoomsSheet(); return; }
  var html = '<div class="sheet-head"><h2>' + tr(b ? 'Edit booking' : 'New room booking') + '</h2></div>' + vField('Guest name', '<input id="sfGuest" list="sfGuests" value="' + esc(b ? b.guestName : '') + '"><datalist id="sfGuests">' + vClientsList().map(function(c){ return '<option value="' + esc(c.name) + '">'; }).join('') + '</datalist>') +
    '<div class="field-row">' + vField('Phone or WhatsApp', '<input id="sfPhone" inputmode="tel" value="' + esc(b ? b.phone || '' : '') + '">') + vField('Email (optional)', '<input id="sfMail" type="email" value="' + esc(b ? b.email || '' : '') + '">') + '</div>' +
    '<div class="field-row">' + vField('Check in', '<input id="sfIn" type="date" value="' + (b ? b.checkIn : t) + '">') + vField('Check out', '<input id="sfOut" type="date" value="' + (b ? b.checkOut : vAddDays(t, 1)) + '">') + '</div>' +
    '<div class="field-row">' + vField('Room', '<select id="sfRoom">' + vOpts(rooms.map(function(r){ return [r.id, r.name + ' (' + fmtMoney(r.rate || 0) + ')']; }), b ? b.roomId : '') + '</select>') + vField('Guests', '<input id="sfAd" type="number" inputmode="numeric" value="' + (b ? b.adults || 2 : 2) + '">') + '</div>' +
    '<div class="field-row">' + vField('Rate per night (N$)', '<input id="sfRate" type="number" inputmode="decimal" step="0.01" value="' + (b ? b.rate : '') + '">') + vField('Deposit received (N$)', '<input id="sfDep" type="number" inputmode="decimal" step="0.01" value="' + (b ? b.deposit || '' : '') + '">') + '</div>' +
    vField('Where did the booking come from?', '<select id="sfSrc">' + vOpts(VH_SOURCES.map(function(x){ return [x, x]; }), b ? b.source : 'Walk in') + '</select>') + vField('Notes (arrival time, meals, requests)', '<textarea id="sfNotes" rows="2">' + esc(b ? b.notes || '' : '') + '</textarea>') +
    '<div id="sfErr"></div><div class="actions"><button class="btn btn-primary btn-block" id="sfSave" type="button">' + tr('Save booking') + '</button><button class="btn btn-ghost" id="sfBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true }), rateEl = ov.querySelector('#sfRate'), roomEl = ov.querySelector('#sfRoom');
  function pickRate(){ var r = rooms.find(function(x){ return x.id === roomEl.value; }); if(r && (!rateEl.value || rateEl.dataset.auto === '1')){ rateEl.value = r.rate || ''; rateEl.dataset.auto = '1'; } }
  roomEl.addEventListener('change', pickRate); rateEl.addEventListener('input', function(){ rateEl.dataset.auto = '0'; }); pickRate();
  ov.querySelector('#sfBack').addEventListener('click', function(){ closeModal(); openBookingsSheet(); });
  ov.querySelector('#sfSave').addEventListener('click', function(){
    var g = ov.querySelector('#sfGuest').value.trim(), a = ov.querySelector('#sfIn').value, c = ov.querySelector('#sfOut').value, room = rooms.find(function(x){ return x.id === roomEl.value; }), rate = parseFloat(rateEl.value);
    function fail(m){ ov.querySelector('#sfErr').innerHTML = '<div class="banner">' + esc(tr(m)) + '</div>'; }
    if(!g) return fail('Enter the guest name.'); if(!a || !c || c <= a) return fail('Check out must be after check in.'); if(!isFinite(rate) || rate < 0) return fail('Enter the rate per night.');
    if(!vRoomFree(room.id, a, c, b && b.id)) return fail('That room is already booked for those dates. Choose another room or other dates.');
    var phone = ov.querySelector('#sfPhone').value.trim(), cust = vClientsList().find(function(x){ return String(x.name).toLowerCase() === g.toLowerCase(); });
    if(!cust){ var cid = uid('c'); refs.customers.doc(cid).set({ name:g, phone:phone, balance:0, createdAt:new Date().toISOString() }); cust = { id:cid }; }
    vSave('hosBookings', b ? b.id : uid('bk'), { guestName:g, customerId:cust.id, phone:phone, email:ov.querySelector('#sfMail').value.trim(), adults:parseInt(ov.querySelector('#sfAd').value, 10) || 1, roomId:room.id, roomName:room.name, checkIn:a, checkOut:c, rate:rate, deposit:parseFloat(ov.querySelector('#sfDep').value) || 0, source:ov.querySelector('#sfSrc').value, notes:ov.querySelector('#sfNotes').value.trim(), status:b ? b.status : 'reserved', createdAt:b ? b.createdAt : new Date().toISOString() });
    logAudit('create', 'booking', null, 'Room booking for ' + g + ', ' + room.name + ', ' + a + ' to ' + c); syncNowSafe(); closeModal(); openBookingsSheet();
  });
}
function stayFolio(b){
  var nights = vNights(b.checkIn, b.checkOut), room = b.rate * nights, tabs = vList('hosTabs').filter(function(x){ return x.bookingId === b.id && x.status === 'open'; }), extras = vSum(tabs, function(x){ return vSum(x.items || [], function(i){ return i.qty * i.unitPrice; }); });
  return { nights:nights, room:room, tabs:tabs, extras:extras, total:room + extras, due:room + extras - (b.deposit || 0) };
}
function openStayView(b){
  var f = stayFolio(b), html = '<div class="sheet-head"><h2>' + esc(b.guestName) + '</h2></div><div class="rowlist">' +
    '<div class="row"><div class="main"><div class="title">' + esc(b.roomName) + '</div><div class="sub">' + esc(vDayLabel(b.checkIn)) + ' to ' + esc(vDayLabel(b.checkOut)) + ' · ' + nightsTxt(f.nights) + ' · ' + (b.adults || 1) + ' ' + tr('guests') + '</div></div><div class="trail"><span class="rolebadge">' + tr({ reserved:'Reserved', in:'In house', out:'Checked out', cancelled:'Cancelled' }[b.status]) + '</span></div></div>' +
    '<div class="row"><div class="main"><div class="title">' + tr('Room') + ' (' + f.nights + ' x ' + fmtMoney(b.rate) + ')</div></div><div class="trail num">' + fmtMoney(f.room) + '</div></div>' +
    f.tabs.map(function(x){ return '<div class="row"><div class="main"><div class="title">' + esc(x.name) + '</div><div class="sub">' + tr('Added to the room') + '</div></div><div class="trail num">' + fmtMoney(vSum(x.items || [], function(i){ return i.qty * i.unitPrice; })) + '</div></div>'; }).join('') +
    '<div class="row"><div class="main"><div class="title"><b>' + tr('Total') + '</b></div></div><div class="trail num"><b>' + fmtMoney(f.total) + '</b></div></div>' + (b.deposit ? '<div class="row"><div class="main"><div class="title">' + tr('Deposit already received') + '</div></div><div class="trail num">' + fmtMoney(b.deposit) + '</div></div><div class="row"><div class="main"><div class="title"><b>' + tr('Balance to collect') + '</b></div></div><div class="trail num"><b>' + fmtMoney(f.due) + '</b></div></div>' : '') + '</div>' +
    (b.notes ? '<div class="banner" style="display:block;">' + esc(b.notes) + '</div>' : '') +
    '<div class="actions vs-acts" style="flex-wrap:wrap;"><style>.vs-acts .btn{flex:1 1 44%;}</style>' + (b.status === 'reserved' ? '<button class="btn btn-accent" data-sa="in" type="button">' + tr('Check in') + '</button>' : '') + (b.status === 'in' ? '<button class="btn btn-primary" data-sa="out" type="button">' + tr('Check out and charge') + '</button><button class="btn btn-ghost" data-sa="tab" type="button">' + tr('Add food or drinks') + '</button>' : '') +
    (b.status === 'reserved' || b.status === 'in' ? '<button class="btn btn-ghost" data-sa="edit" type="button">' + tr('Edit') + '</button>' : '') + (b.status === 'reserved' ? '<button class="btn btn-ghost" data-sa="cancel" type="button">' + tr('Cancel booking') + '</button>' : '') + (b.phone ? '<button class="btn btn-ghost" data-sa="wa" type="button">WhatsApp</button>' : '') + '<button class="btn btn-ghost" data-sa="back" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelectorAll('[data-sa]').forEach(function(x){ x.addEventListener('click', function(){
    var a = x.getAttribute('data-sa');
    if(a === 'back'){ closeModal(); openBookingsSheet(); }
    else if(a === 'in'){ vPatch('hosBookings', b.id, { status:'in', checkedInAt:new Date().toISOString() }); vPatch('hosRooms', b.roomId, { status:'clean' }); logAudit('other', 'booking', b.id, 'Checked in ' + b.guestName); closeModal(); openStayView(Object.assign({}, b, { status:'in' })); }
    else if(a === 'cancel'){ vPatch('hosBookings', b.id, { status:'cancelled' }); logAudit('other', 'booking', b.id, 'Cancelled booking for ' + b.guestName); closeModal(); openBookingsSheet(); }
    else if(a === 'edit'){ closeModal(); openStayForm(b); }
    else if(a === 'tab'){ closeModal(); openTabForm(null, b); }
    else if(a === 'wa'){ var l = vWaLink(b.phone, 'Hello ' + b.guestName + ', thank you for booking with ' + vShop() + ' (' + vDayLabel(b.checkIn) + ' to ' + vDayLabel(b.checkOut) + ').'); if(l) window.open(l, '_blank', 'noopener'); }
    else if(a === 'out'){
      if(!vCartIsFree()) return;
      vCartAdd({ productId:'room:' + b.roomId, name:b.roomName + ', ' + f.nights + (f.nights === 1 ? ' night' : ' nights'), unitPrice:b.rate, qty:f.nights, bookingId:b.id, roomId:b.roomId });
      f.tabs.forEach(function(tb){ (tb.items || []).forEach(function(i){ vCartAdd({ productId:i.productId, name:i.name, unitPrice:i.unitPrice, cost:i.cost || 0, qty:i.qty, tabId:tb.id }); }); });
      vPatch('hosRooms', b.roomId, { status:'dirty' }); vOpenCharge();
    }
  }); });
}

/* ---- tables and tabs (restaurant, bar, room service) ---- */
function vTabTotal(t){ return vSum(t.items || [], function(i){ return i.qty * i.unitPrice; }); }
function openTabsSheet(){
  var tabs = vList('hosTabs').filter(function(x){ return x.status === 'open'; }).sort(function(a, b){ return String(a.createdAt).localeCompare(String(b.createdAt)); });
  var html = '<div class="sheet-head"><h2>' + tr('Tables and tabs') + '</h2></div><div class="banner" style="display:block;">' + tr('Open a tab for a table, the bar or a room. Add food and drinks as they are ordered, then charge the tab. Drinks and food use your normal stock list, so stock goes down when you charge.') + '</div>' +
    (tabs.length ? '<div class="rowlist">' + tabs.map(function(x){ return '<button class="row" type="button" data-tb="' + x.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(x.name) + '</div><div class="sub">' + (x.items || []).length + ' ' + tr('items') + (x.bookingId ? ' · ' + tr('on a room') : '') + '</div></div><div class="trail num"><b>' + fmtMoney(vTabTotal(x)) + '</b></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No open tabs') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="tbNew" type="button">' + tr('Open a tab') + '</button><button class="btn btn-ghost" id="tbClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#tbClose').addEventListener('click', closeModal);
  ov.querySelector('#tbNew').addEventListener('click', function(){ closeModal(); openTabForm(null, null); });
  ov.querySelectorAll('[data-tb]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openTabForm(vList('hosTabs').find(function(x){ return x.id === b.getAttribute('data-tb'); }), null); }); });
}
function openTabForm(tab, booking){
  var t = tab ? JSON.parse(JSON.stringify(tab)) : { id:uid('tb'), name:booking ? booking.roomName + ' ' + booking.guestName : '', items:[], status:'open', bookingId:booking ? booking.id : (tab && tab.bookingId) || '', createdAt:new Date().toISOString(), openedBy:State.session ? State.session.name : '' };
  var prods = (State.products || []).filter(function(p){ return !p.isService && !p.hidden && !p.archived; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  var stays = vList('hosBookings').filter(function(b){ return b.status === 'in'; });
  var ov = openSheet('<div id="tfBody"></div>');
  function paint(){
    ov.querySelector('#tfBody').innerHTML = '<div class="sheet-head"><h2>' + tr('Tab') + '</h2></div>' + vField('Name (table, bar or room)', '<input id="tfName" value="' + esc(t.name) + '" placeholder="e.g. Table 4">') +
      (stays.length ? vField('Put this on a room', '<select id="tfRoom">' + vOpts(stays.map(function(b){ return [b.id, b.roomName + ' ' + b.guestName]; }), t.bookingId, 'Not on a room') + '</select>') : '') +
      '<div class="section-title">' + tr('Items') + '</div>' + (t.items.length ? '<div class="rowlist">' + t.items.map(function(i, n){ return '<div class="row"><div class="main"><div class="title">' + esc(i.name) + '</div><div class="sub">' + fmtMoney(i.unitPrice) + '</div></div><div class="trail" style="display:flex;gap:6px;align-items:center;"><button class="btn btn-ghost" data-m="' + n + '" type="button" style="padding:4px 10px;">-</button><b>' + i.qty + '</b><button class="btn btn-ghost" data-p="' + n + '" type="button" style="padding:4px 10px;">+</button></div></div>'; }).join('') + '</div><div class="row"><div class="main"><div class="title"><b>' + tr('Total') + '</b></div></div><div class="trail num"><b>' + fmtMoney(vTabTotal(t)) + '</b></div></div>' : '<div class="banner" style="display:block;">' + tr('Nothing added yet.') + '</div>') +
      '<div class="field"><label>' + tr('Add an item') + '</label><input id="tfQ" placeholder="' + esc(tr('Search the menu and drinks')) + '" autocomplete="off"></div><div id="tfRes"></div>' +
      '<div class="actions" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"><button class="btn btn-ghost" id="tfSave" type="button">' + tr('Save tab') + '</button>' + (t.items.length ? '<button class="btn btn-ghost" id="tfKitchen" type="button">' + tr('Send to kitchen and bar') + '</button>' : '') + (t.items.length ? '<button class="btn btn-primary" id="tfCharge" type="button">' + tr('Charge the tab') + '</button>' : '') + '<button class="btn btn-ghost" id="tfBack" type="button">' + tr('Back') + '</button></div>';
    var q = ov.querySelector('#tfQ');
    q.addEventListener('input', function(){
      var s = q.value.toLowerCase().trim(), hits = s ? prods.filter(function(p){ return String(p.name).toLowerCase().indexOf(s) > -1; }).slice(0, 8) : [];
      ov.querySelector('#tfRes').innerHTML = hits.length ? '<div class="rowlist">' + hits.map(function(p){ return '<button class="row" type="button" data-add="' + p.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(p.name) + '</div></div><div class="trail num">' + fmtMoney(p.sellPrice || 0) + '</div></button>'; }).join('') + '</div>' : '';
      // a new property has no menu yet: nothing found means the item can be added right here, with its price, and it joins the menu
      if(s && !hits.length){
        ov.querySelector('#tfRes').innerHTML = '<div class="field-row" style="align-items:flex-end;"><div class="field"><label>' + esc(tr('New item')) + ': ' + esc(q.value.trim()) + '</label><input id="tfNewPrice" type="number" inputmode="decimal" min="0" step="0.01" placeholder="' + esc(tr('Price (N$)')) + '"></div><button class="btn btn-primary" id="tfNewAdd" type="button" style="margin-bottom:12px;">' + tr('Add to the menu and this tab') + '</button></div>';
        ov.querySelector('#tfNewAdd').addEventListener('click', function(){
          var price = parseFloat(ov.querySelector('#tfNewPrice').value), nm = q.value.trim();
          if(!(price >= 0)){ toast(tr('Enter the price first.')); return; }
          keep(); var pid = uid('pr'), now = new Date().toISOString();
          var data = { name:nm, category:'Menu', unit:'', costPrice:0, sellPrice:price, stockQty:null, lowStock:null, barcode:'', expiryDate:'', supplierId:'', createdAt:now, updatedAt:now };
          if(State.settings.currentBranchId && State.settings.currentBranchId !== 'all') data.branchId = State.settings.currentBranchId;
          refs.products.doc(pid).set(data); logAudit('create', 'product', pid, 'Added ' + nm + ' from a tab');
          var np = Object.assign({ id:pid }, data); prods.push(np);
          t.items.push({ productId:pid, name:nm, qty:1, unitPrice:price, cost:0 }); paint();
        });
      }
      ov.querySelectorAll('[data-add]').forEach(function(b){ b.addEventListener('click', function(){ keep(); var p = prods.find(function(x){ return x.id === b.getAttribute('data-add'); }), ex = t.items.find(function(i){ return i.productId === p.id; }); if(ex) ex.qty++; else t.items.push({ productId:p.id, name:p.name, qty:1, unitPrice:p.sellPrice || 0, cost:p.costPrice || 0 }); paint(); }); });
    });
    ov.querySelectorAll('[data-p]').forEach(function(b){ b.addEventListener('click', function(){ keep(); t.items[+b.getAttribute('data-p')].qty++; paint(); }); });
    ov.querySelectorAll('[data-m]').forEach(function(b){ b.addEventListener('click', function(){ keep(); var i = t.items[+b.getAttribute('data-m')]; i.qty--; if(i.qty <= 0) t.items.splice(+b.getAttribute('data-m'), 1); paint(); }); });
    ov.querySelector('#tfBack').addEventListener('click', function(){ closeModal(); openTabsSheet(); });
    ov.querySelector('#tfSave').addEventListener('click', function(){ if(!persist()) return; closeModal(); openTabsSheet(); });
    var kt = ov.querySelector('#tfKitchen'); if(kt) kt.addEventListener('click', function(){ if(!persist()) return; var made = entSendTickets(t); toast(made.length ? made.length + ' ' + tr('tickets sent') : tr('Nothing new to send')); paint(); });
    var ch = ov.querySelector('#tfCharge'); if(ch) ch.addEventListener('click', function(){
      if(!persist()) return; if(t.bookingId){ toast(tr('This tab is on a room. It is charged when the guest checks out.')); closeModal(); openTabsSheet(); return; }
      if(!vCartIsFree()) return;
      t.items.forEach(function(i){ vCartAdd({ productId:i.productId, name:i.name, unitPrice:i.unitPrice, cost:i.cost || 0, qty:i.qty, tabId:t.id }); }); vOpenCharge();
    });
  }
  function keep(){ var n = ov.querySelector('#tfName'); if(n) t.name = n.value; var r = ov.querySelector('#tfRoom'); if(r) t.bookingId = r.value; }
  function persist(){ keep(); if(!t.name.trim()){ toast(tr('Name the tab first.')); return false; } vSave('hosTabs', t.id, { name:t.name.trim(), items:t.items, status:'open', bookingId:t.bookingId || '', createdAt:t.createdAt, openedBy:t.openedBy }); syncNowSafe(); return true; }
  paint();
}

/* ---- housekeeping: the rooms that need attention come first ---- */
function openHouseSheet(){
  var order = { dirty:0, maintenance:1, clean:2 }, rooms = vRooms().slice().sort(function(a, b){ return order[a.status || 'clean'] - order[b.status || 'clean'] || String(a.name).localeCompare(String(b.name)); });
  var dirty = rooms.filter(function(r){ return r.status === 'dirty'; }).length;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Room cleaning') + '</h2></div>' +
    (rooms.length ? '<div class="banner" style="display:block;">' + dirty + ' ' + tr('rooms need cleaning') + '</div><div class="rowlist">' + rooms.map(function(r){ return '<div class="row"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub">' + esc(r.type || '') + '</div></div><div class="trail"><select data-hk="' + r.id + '">' + vOpts(Object.keys(VH_STATUS).map(function(k){ return [k, tr(VH_STATUS[k])]; }), r.status || 'clean') + '</select></div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Rooms appear here once reception adds them.') + '</div></div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="hkClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#hkClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-hk]').forEach(function(s){ s.addEventListener('change', function(){ vPatch('hosRooms', s.getAttribute('data-hk'), { status:s.value }); syncNowSafe(); toast(tr('Room updated')); }); });
}

/* ---- activities: game drives, and boat rides once they start ---- */
var VH_ACTS = { drive:'Game drive', boat:'Boat ride' };
var VH_ACT_PENDING = { boat:1 };   // not offered yet: take this out when boat rides start
function openActivitiesSheet(){
  var today = todayKey(), list = vList('hosActivities').filter(function(a){ return a.status === 'booked'; }).sort(function(a, b){ return String(a.date + a.time).localeCompare(String(b.date + b.time)); });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Game drives and boat rides') + '</h2></div><div class="banner" style="display:block;">' + tr('Boat rides are pending and cannot be booked yet.') + '</div>' +
    (list.length ? '<div class="rowlist">' + list.map(function(a){ return '<button class="row" type="button" data-ac="' + a.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(tr(VH_ACTS[a.kind] || a.kind)) + ', ' + esc(a.guestName) + '</div><div class="sub">' + esc(vDayLabel(a.date)) + ' ' + esc(a.time || '') + ', ' + a.people + ' ' + tr('people') + (a.date < today ? ', ' + tr('not charged yet') : '') + '</div></div><div class="trail num"><b>' + fmtMoney(a.people * a.price) + '</b></div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No activities booked') + '</div></div>') +
    '<div class="actions"><button class="btn btn-primary" id="acNew" type="button">' + tr('Book a game drive') + '</button><button class="btn btn-ghost" id="acClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#acClose').addEventListener('click', closeModal);
  ov.querySelector('#acNew').addEventListener('click', function(){ closeModal(); openActivityForm(); });
  ov.querySelectorAll('[data-ac]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openActivityView(vList('hosActivities').find(function(a){ return a.id === b.getAttribute('data-ac'); })); }); });
}
function openActivityForm(){
  var kinds = Object.keys(VH_ACTS).filter(function(k){ return !VH_ACT_PENDING[k]; });
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Book an activity') + '</h2></div>' + vField('Activity', '<select id="afKind">' + vOpts(kinds.map(function(k){ return [k, tr(VH_ACTS[k])]; }), kinds[0]) + '</select>') +
    vField('Guest name', '<input id="afGuest">') + '<div class="field-row">' + vField('Date', '<input id="afDate" type="date" value="' + todayKey() + '">') + vField('Time', '<input id="afTime" type="time">') + '</div>' +
    '<div class="field-row">' + vField('People', '<input id="afPeople" type="number" inputmode="numeric" value="2">') + vField('Price per person (N$)', '<input id="afPrice" type="number" inputmode="decimal" step="0.01">') + '</div>' +
    '<div id="afErr"></div><div class="actions"><button class="btn btn-primary" id="afSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="afBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  ov.querySelector('#afBack').addEventListener('click', function(){ closeModal(); openActivitiesSheet(); });
  ov.querySelector('#afSave').addEventListener('click', function(){
    var guest = ov.querySelector('#afGuest').value.trim(), date = ov.querySelector('#afDate').value, people = parseInt(ov.querySelector('#afPeople').value, 10), price = parseFloat(ov.querySelector('#afPrice').value);
    if(!guest || !date || !(people > 0) || !isFinite(price) || price < 0){ ov.querySelector('#afErr').innerHTML = '<div class="banner">' + esc(tr('Enter the guest, date, number of people and price.')) + '</div>'; return; }
    vSave('hosActivities', uid('ac'), { kind:ov.querySelector('#afKind').value, guestName:guest, date:date, time:ov.querySelector('#afTime').value, people:people, price:price, status:'booked', createdAt:new Date().toISOString() });
    syncNowSafe(); closeModal(); openActivitiesSheet();
  });
}
function openActivityView(a){
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(tr(VH_ACTS[a.kind] || a.kind)) + '</h2></div><div class="banner" style="display:block;">' + esc(a.guestName) + ', ' + esc(vDayLabel(a.date)) + ' ' + esc(a.time || '') + ', ' + a.people + ' x ' + fmtMoney(a.price) + ' = ' + fmtMoney(a.people * a.price) + '</div>' +
    '<div class="actions" style="flex-wrap:wrap;"><button class="btn btn-primary" id="avCharge" type="button">' + tr('Charge') + '</button><button class="btn btn-danger" id="avCancel" type="button">' + tr('Cancel this booking') + '</button><button class="btn btn-ghost" id="avBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  ov.querySelector('#avBack').addEventListener('click', function(){ closeModal(); openActivitiesSheet(); });
  ov.querySelector('#avCancel').addEventListener('click', function(){ vPatch('hosActivities', a.id, { status:'cancelled' }); logAudit('update', 'activity', a.id, 'Cancelled activity for ' + a.guestName); syncNowSafe(); closeModal(); openActivitiesSheet(); });
  ov.querySelector('#avCharge').addEventListener('click', function(){
    if(!vCartIsFree()) return;
    vCartAdd({ productId:'activity:' + a.kind, name:VH_ACTS[a.kind] + ', ' + a.guestName, unitPrice:a.price, qty:a.people, activityId:a.id }); vOpenCharge();
  });
}

/* ---- staff tasks with assigned rooms and cleaning checklists, maintenance, table reservations, news, restaurant menu ---- */
var VH_CHECK = ['Strip and make the bed', 'Clean the bathroom', 'Replace towels and soap', 'Empty the bins', 'Sweep and mop the floor', 'Check lights, water and keys'];
function vMe(){ return (State.session && State.session.name) || ''; }
function vStaffNames(){ return (State.users || []).filter(function(u){ return u.active !== false && u.name; }).map(function(u){ return [u.name, u.name]; }); }
function vErr(ov, msg){ ov.querySelector('#vxErr').innerHTML = '<div class="banner">' + esc(tr(msg)) + '</div>'; }
function vListSheet(title, rows, empty, addLabel, onAdd, onRow){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr(title) + '</h2></div>' +
    (rows.length ? '<div class="rowlist">' + rows.map(function(r){ return '<button class="row" type="button" data-vx="' + r.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(r.title) + '</div><div class="sub">' + esc(r.sub) + '</div></div><div class="trail">' + esc(r.trail || '') + '</div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr(empty) + '</div></div>') +
    '<div class="actions">' + (addLabel ? '<button class="btn btn-primary" id="vxAdd" type="button">' + tr(addLabel) + '</button>' : '') + '<button class="btn btn-ghost" id="vxClose" type="button">' + tr('Close') + '</button></div>');
  ov.querySelector('#vxClose').addEventListener('click', closeModal);
  var a = ov.querySelector('#vxAdd'); if(a) a.addEventListener('click', function(){ closeModal(); onAdd(); });
  ov.querySelectorAll('[data-vx]').forEach(function(b){ b.addEventListener('click', function(){ if(onRow){ closeModal(); onRow(b.getAttribute('data-vx')); } }); });
}
function vFormSheet(title, body, back, onSave, extra){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr(title) + '</h2></div>' + body + '<div id="vxErr"></div><div class="actions" style="flex-wrap:wrap;"><button class="btn btn-primary" id="vxSave" type="button">' + tr('Save') + '</button>' + (extra ? '<button class="btn btn-danger" id="vxExtra" type="button">' + tr(extra[0]) + '</button>' : '') + '<button class="btn btn-ghost" id="vxBack" type="button">' + tr('Back') + '</button></div>', { center:true });
  function done(){ syncNowSafe(); closeModal(); back(); }
  ov.querySelector('#vxBack').addEventListener('click', function(){ closeModal(); back(); });
  ov.querySelector('#vxSave').addEventListener('click', function(){ if(onSave(ov) !== false) done(); });
  var x = ov.querySelector('#vxExtra'); if(x) x.addEventListener('click', function(){ extra[1](); done(); });
  return ov;
}
function vVal(ov, id){ return ov.querySelector(id).value.trim(); }

/* tasks: a manager sees and assigns all; everyone else sees their own and the unassigned ones */
function openTasksSheet(){
  var mgr = isManagerOrOwner(), rows = vList('hosTasks').filter(function(x){ return x.status !== 'done' && x.status !== 'cancelled' && (mgr || !x.assignee || x.assignee === vMe()); })
    .sort(function(a, b){ return String(a.due).localeCompare(String(b.due)); })
    .map(function(x){ var c = x.checks || [], n = c.filter(function(i){ return i.ok; }).length; return { id:x.id, title:(x.roomName ? x.roomName + ': ' : '') + x.title, sub:(x.assignee || tr('Not assigned')) + ', ' + vDayLabel(x.due), trail:c.length ? n + '/' + c.length : '' }; });
  vListSheet('Tasks and assigned rooms', rows, 'No open tasks', 'New task', function(){ openTaskForm(null); }, function(id){ openTaskForm(vList('hosTasks').find(function(x){ return x.id === id; })); });
}
function openTaskForm(task){
  var rooms = vRooms(), checks = task ? (task.checks || []) : [];
  var body = vField('Task', '<input id="tkTitle" value="' + esc(task ? task.title : '') + '" placeholder="e.g. Clean after check out">') +
    vField('Room', '<select id="tkRoom">' + vOpts(rooms.map(function(r){ return [r.id, r.name]; }), task ? task.roomId : '', 'No room') + '</select>') +
    vField('Assigned to', '<select id="tkWho">' + vOpts(vStaffNames(), task ? task.assignee : (isManagerOrOwner() ? '' : vMe()), 'Not assigned') + '</select>') +
    vField('Due date', '<input id="tkDue" type="date" value="' + (task ? task.due : todayKey()) + '">') +
    (task ? (checks.length ? '<div class="section-title">' + tr('Checklist') + '</div>' + checks.map(function(c, i){ return '<label style="display:flex;gap:10px;align-items:center;padding:6px 0;"><input type="checkbox" data-ck="' + i + '"' + (c.ok ? ' checked' : '') + ' style="width:auto;">' + esc(tr(c.t)) + '</label>'; }).join('') : '')
      : '<label style="display:flex;gap:10px;align-items:center;padding:6px 0;"><input type="checkbox" id="tkList" style="width:auto;">' + tr('Add the room cleaning checklist') + '</label>');
  function read(ov){ var rid = ov.querySelector('#tkRoom').value, r = rooms.find(function(x){ return x.id === rid; });
    return { title:vVal(ov, '#tkTitle'), roomId:rid, roomName:r ? r.name : '', assignee:ov.querySelector('#tkWho').value, due:ov.querySelector('#tkDue').value || todayKey(),
      checks:task ? checks.map(function(c, i){ var b = ov.querySelector('[data-ck="' + i + '"]'); return { t:c.t, ok:!!(b && b.checked) }; }) : (ov.querySelector('#tkList').checked ? VH_CHECK.map(function(t){ return { t:t, ok:false }; }) : []),
      status:'open', createdBy:task ? task.createdBy : vMe(), createdAt:task ? task.createdAt : new Date().toISOString() }; }
  var ov = vFormSheet(task ? 'Task' : 'New task', body, openTasksSheet, function(ov){ var d = read(ov); if(!d.title){ vErr(ov, 'Describe the task.'); return false; } vSave('hosTasks', task ? task.id : uid('tk'), d); },
    task ? ['Mark as done', function(){ var d = read(ov); d.status = 'done'; d.doneBy = vMe(); d.doneAt = new Date().toISOString(); vSave('hosTasks', task.id, d);
      // a finished checklist means the room is ready again
      if(d.roomId && d.checks.length && d.checks.every(function(c){ return c.ok; })) vPatch('hosRooms', d.roomId, { status:'clean' }); }] : null);
}

/* maintenance requests */
function openMaintSheet(){
  var rows = vList('hosMaint').filter(function(x){ return x.status === 'open'; }).sort(function(a, b){ return (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || String(a.createdAt).localeCompare(String(b.createdAt)); })
    .map(function(x){ return { id:x.id, title:x.place + ': ' + x.problem, sub:tr('Reported by') + ' ' + x.createdBy + ', ' + vDayLabel(String(x.createdAt).slice(0, 10)), trail:x.urgent ? tr('Urgent') : '' }; });
  vListSheet('Maintenance', rows, 'Nothing waiting for repair', 'Report a problem', function(){ openMaintForm(null); }, function(id){ openMaintForm(vList('hosMaint').find(function(x){ return x.id === id; })); });
}
function openMaintForm(m){
  var body = vField('Room or place', '<input id="mtPlace" value="' + esc(m ? m.place : '') + '" placeholder="e.g. Room 3 or Kitchen">') + vField('What is wrong', '<input id="mtWhat" value="' + esc(m ? m.problem : '') + '">') +
    '<label style="display:flex;gap:10px;align-items:center;padding:6px 0;"><input type="checkbox" id="mtUrg" style="width:auto;"' + (m && m.urgent ? ' checked' : '') + '>' + tr('Urgent') + '</label>';
  vFormSheet(m ? 'Repair' : 'Report a problem', body, openMaintSheet, function(ov){
    var place = vVal(ov, '#mtPlace'), what = vVal(ov, '#mtWhat'); if(!place || !what){ vErr(ov, 'Enter the place and what is wrong.'); return false; }
    vSave('hosMaint', m ? m.id : uid('mt'), { place:place, problem:what, urgent:ov.querySelector('#mtUrg').checked, status:'open', createdBy:m ? m.createdBy : vMe(), createdAt:m ? m.createdAt : new Date().toISOString() });
  }, m ? ['Mark as fixed', function(){ vPatch('hosMaint', m.id, { status:'done', doneBy:vMe(), doneAt:new Date().toISOString() }); }] : null);
}

/* table reservations */
function openResvSheet(){
  var t = todayKey(), rows = vList('hosTableRes').filter(function(x){ return x.status === 'booked' && x.date >= t; }).sort(function(a, b){ return String(a.date + a.time).localeCompare(String(b.date + b.time)); })
    .map(function(x){ return { id:x.id, title:x.time + ' ' + x.name + ', ' + tr('table') + ' ' + x.table, sub:vDayLabel(x.date) + ', ' + x.people + ' ' + tr('people') + (x.phone ? ', ' + x.phone : '') }; });
  vListSheet('Table reservations', rows, 'No tables reserved', 'Reserve a table', function(){ openResvForm(null); }, function(id){ openResvForm(vList('hosTableRes').find(function(x){ return x.id === id; })); });
}
function openResvForm(r){
  var body = vField('Name', '<input id="rvName" value="' + esc(r ? r.name : '') + '">') + vField('Phone', '<input id="rvPhone" inputmode="tel" value="' + esc(r ? r.phone : '') + '">') +
    '<div class="field-row">' + vField('Date', '<input id="rvDate" type="date" value="' + (r ? r.date : todayKey()) + '">') + vField('Time', '<input id="rvTime" type="time" value="' + (r ? r.time : '19:00') + '">') + '</div>' +
    '<div class="field-row">' + vField('Table', '<input id="rvTable" value="' + esc(r ? r.table : '') + '">') + vField('People', '<input id="rvPeople" type="number" inputmode="numeric" value="' + (r ? r.people : 2) + '">') + '</div>';
  vFormSheet(r ? 'Reservation' : 'Reserve a table', body, openResvSheet, function(ov){
    var d = { name:vVal(ov, '#rvName'), phone:vVal(ov, '#rvPhone'), date:ov.querySelector('#rvDate').value, time:ov.querySelector('#rvTime').value, table:vVal(ov, '#rvTable'), people:parseInt(ov.querySelector('#rvPeople').value, 10), status:'booked', createdAt:r ? r.createdAt : new Date().toISOString() };
    if(!d.name || !d.date || !d.time || !d.table || !(d.people > 0)){ vErr(ov, 'Enter the name, date, time, table and number of people.'); return false; }
    // one table is held for two hours
    var mins = function(x){ var p = String(x).split(':'); return (+p[0]) * 60 + (+p[1]); };
    var clash = vList('hosTableRes').find(function(x){ return x.status === 'booked' && (!r || x.id !== r.id) && x.date === d.date && String(x.table).toLowerCase() === d.table.toLowerCase() && Math.abs(mins(x.time) - mins(d.time)) < 120; });
    if(clash){ vErr(ov, 'That table is already reserved close to this time.'); return false; }
    vSave('hosTableRes', r ? r.id : uid('tr'), d);
  }, r ? ['Cancel reservation', function(){ vPatch('hosTableRes', r.id, { status:'cancelled' }); }] : null);
}

/* news and announcements */
function openNewsSheet(){
  var mgr = isManagerOrOwner(), list = vList('hosNews').filter(function(x){ return x.active !== false; }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); });
  vListSheet('News and announcements', list.map(function(x){ return { id:x.id, title:x.title, sub:(x.body ? x.body + ' · ' : '') + x.createdBy + ', ' + vDayLabel(String(x.createdAt).slice(0, 10)) }; }), 'No announcements', mgr ? 'New announcement' : '', function(){ openNewsForm(null); }, mgr ? function(id){ openNewsForm(list.find(function(x){ return x.id === id; })); } : null);
}
function openNewsForm(n){
  var body = vField('Heading', '<input id="nwTitle" value="' + esc(n ? n.title : '') + '">') + vField('Message', '<textarea id="nwBody" rows="3">' + esc(n ? n.body : '') + '</textarea>');
  vFormSheet(n ? 'Announcement' : 'New announcement', body, openNewsSheet, function(ov){
    var title = vVal(ov, '#nwTitle'); if(!title){ vErr(ov, 'Enter a heading.'); return false; }
    vSave('hosNews', n ? n.id : uid('nw'), { title:title, body:vVal(ov, '#nwBody'), active:true, createdBy:n ? n.createdBy : vMe(), createdAt:n ? n.createdAt : new Date().toISOString() });
  }, n ? ['Remove', function(){ vPatch('hosNews', n.id, { active:false }); }] : null);
}

/* restaurant menu: menu items are products in the Menu category, so tabs and the till find them */
function openMenuListSheet(){
  var items = (State.products || []).filter(function(p){ return p.category === 'Menu' && !p.hidden && !p.archived; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  vListSheet('Restaurant menu', items.map(function(p){ return { id:p.id, title:p.name, sub:tr('Menu item'), trail:fmtMoney(p.sellPrice || 0) }; }), 'No menu items yet', 'Add a menu item', function(){ openMenuItemForm(null); }, function(id){ openMenuItemForm(items.find(function(p){ return p.id === id; })); });
}
function openMenuItemForm(it){
  var body = vField('Dish or drink', '<input id="miName" value="' + esc(it ? it.name : '') + '">') + vField('Price (N$)', '<input id="miPrice" type="number" inputmode="decimal" step="0.01" value="' + (it ? it.sellPrice : '') + '">');
  vFormSheet(it ? 'Menu item' : 'Add a menu item', body, function(){ setTimeout(openMenuListSheet, 350); }, function(ov){
    var name = vVal(ov, '#miName'), price = parseFloat(ov.querySelector('#miPrice').value), now = new Date().toISOString();
    if(!name || !(price >= 0)){ vErr(ov, 'Enter the name and price.'); return false; }
    if(it) refs.products.doc(it.id).update({ name:name, sellPrice:price, updatedAt:now });
    else refs.products.doc(uid('pr')).set({ name:name, category:'Menu', unit:'', costPrice:0, sellPrice:price, stockQty:null, lowStock:null, barcode:'', expiryDate:'', supplierId:'', createdAt:now, updatedAt:now });
    logAudit(it ? 'update' : 'create', 'product', it ? it.id : null, 'Menu item ' + name);
  }, it ? ['Remove from menu', function(){ refs.products.doc(it.id).update({ hidden:true, archived:true }); logAudit('update', 'product', it.id, 'Removed menu item ' + it.name); }] : null);
}

/* ---- guests and compliance ---- */
function openGuestsSheet(){
  var map = {}; vList('hosBookings').filter(function(b){ return b.status !== 'cancelled'; }).forEach(function(b){ var k = String(b.guestName).toLowerCase(), m = map[k] || (map[k] = { name:b.guestName, phone:b.phone, n:0, last:'', nights:0 }); m.n++; m.nights += vNights(b.checkIn, b.checkOut); if(b.checkIn > m.last) m.last = b.checkIn; });
  var list = Object.keys(map).map(function(k){ return map[k]; }).sort(function(a, b){ return String(b.last).localeCompare(String(a.last)); });
  var html = '<div class="sheet-head"><h2>' + tr('Guests') + '</h2></div>' + (list.length ? '<div class="rowlist">' + list.slice(0, 100).map(function(g){ return '<div class="row"><div class="main"><div class="title">' + esc(g.name) + '</div><div class="sub">' + esc(g.phone || tr('No phone')) + ' · ' + tr('last stay') + ' ' + esc(vDayLabel(g.last)) + '</div></div><div class="trail">' + g.n + ' ' + tr(g.n === 1 ? 'stay' : 'stays') + '<div class="sub">' + nightsTxt(g.nights) + '</div></div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Guests appear here after their first booking.') + '</div></div>') + '<div class="actions"><button class="btn btn-ghost btn-block" id="gsClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html); ov.querySelector('#gsClose').addEventListener('click', closeModal);
}
function openComplySheet(){
  var s = State.settings || {}, t = todayKey();
  var html = '<div class="sheet-head"><h2>' + tr('Licences and levy') + '</h2></div><div class="banner" style="display:block;">' + tr('Keep your dates here and RoyalStay reminds you before they run out. Accommodation places register with the Namibia Tourism Board, which also collects a levy on room fees (the regulations give 2 percent). Selling liquor needs a liquor licence under the Liquor Act, and a local authority fitness certificate comes first. Rules and rates change, so confirm them with the relevant authorities and entities of Namibia.') + '</div>' +
    vField('Namibia Tourism Board registration number', '<input id="cpNtb" value="' + esc(s.ntbNumber || '') + '">') + vField('Liquor licence number', '<input id="cpLiq" value="' + esc(s.liquorNumber || '') + '">') + vField('Liquor licence renewal date', '<input id="cpLiqD" type="date" value="' + esc(s.liquorExpiry || '') + '">') + vField('Health certificate renewal date (kitchen)', '<input id="cpHcD" type="date" value="' + esc(s.healthExpiry || '') + '">') +
    '<div class="actions"><button class="btn btn-primary" id="cpSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="cpClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html); ov.querySelector('#cpClose').addEventListener('click', closeModal);
  ov.querySelector('#cpSave').addEventListener('click', function(){ btSave({ ntbNumber:ov.querySelector('#cpNtb').value.trim(), liquorNumber:ov.querySelector('#cpLiq').value.trim(), liquorExpiry:ov.querySelector('#cpLiqD').value, healthExpiry:ov.querySelector('#cpHcD').value }); toast(tr('Saved')); closeModal(); });
}
/* ---- kitchen weights and plates ----
   Ingredients are bought and stocked by weight. When onions are peeled or tomato heads are cut off, the cook weighs the raw item and the offcuts
   (or what is left), the offcuts go to Wastage by themselves and the usable weight goes into prepared stock. The yield of each ingredient is worked out
   from those weighings, so the cost of one usable kilogram is true. A plate (recipe) is the weight of each prepared ingredient on one plate, with its cost
   and food cost percentage. Collections: kitIngredients, kitPreps, kitDishes, kitPlates. Kitchen offcuts show in Wastage; they are management figures and
   are not posted to the accountant's books (ingredient purchases are not tracked as stock there). */
var VK_KINDS = ['Vegetable', 'Fruit', 'Meat', 'Chicken', 'Fish', 'Dairy', 'Dry goods', 'Other'];
var VK_OFFCUTS = ['Peels', 'Tops and heads', 'Stalks and cores', 'Skin', 'Bones', 'Fat and trim', 'Seeds and pips', 'Spoiled parts', 'Other'];
var VK_STARTER = [['Tomatoes', 'Vegetable'], ['Onions', 'Vegetable'], ['Potatoes', 'Vegetable'], ['Carrots', 'Vegetable'], ['Green peppers', 'Vegetable'], ['Cabbage', 'Vegetable'], ['Butternut', 'Vegetable'], ['Garlic', 'Vegetable']];
function vkIngs(){ return vList('kitIngredients').filter(function(i){ return i.active !== false; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }); }
function vkIng(id){ return vList('kitIngredients').find(function(i){ return i.id === id; }); }
function vkNum(v){ var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function vkR(n, d){ var f = Math.pow(10, d == null ? 1 : d); return Math.round((Number(n) || 0) * f) / f; }
function vkFmtG(g){ g = Number(g) || 0; return Math.abs(g) >= 1000 ? vkR(g / 1000, 3) + ' kg' : vkR(g, 1) + ' g'; }
function vkPct(n){ return vkR((Number(n) || 0) * 100, 1) + '%'; }
function vkWho(){ return State.session ? State.session.name : ''; }
function vkWField(id, label, unit, val){
  return '<div class="field"><label id="' + id + 'L">' + tr(label) + '</label><div style="display:flex;gap:8px;"><input id="' + id + '" type="number" inputmode="decimal" step="any" min="0" value="' + (val === '' || val == null ? '' : val) + '" style="flex:1;min-width:0;"><select id="' + id + 'U" style="width:84px;"><option value="g"' + (unit === 'g' ? ' selected' : '') + '>g</option><option value="kg"' + (unit === 'kg' ? ' selected' : '') + '>kg</option></select></div></div>';
}
function vkReadW(ov, id){ var n = vkNum(ov.querySelector('#' + id).value), u = ov.querySelector('#' + id + 'U'); return n * (u && u.value === 'kg' ? 1000 : 1); }
/* how much of the raw weight is usable, from the last 10 preparations of that ingredient (null when it was never weighed) */
function vkYield(ing){
  var l = vList('kitPreps').filter(function(p){ return p.ingredientId === ing.id; }).sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 10);
  var raw = vSum(l, function(p){ return p.rawG; }), use = vSum(l, function(p){ return p.usableG; });
  return raw > 0 ? use / raw : null;
}
function vkUsableKgCost(ing){ var y = vkYield(ing), c = Number(ing.costPerKg) || 0; return y && y > 0 ? c / y : c; }
function vkLineCost(l){ var ing = vkIng(l.ingredientId); return ing ? (Number(l.grams) || 0) / 1000 * vkUsableKgCost(ing) : 0; }
function vkDishCost(d){ return vSum(d.lines || [], vkLineCost); }
function vkDishPossible(d){
  var best = null; (d.lines || []).forEach(function(l){ var g = Number(l.grams) || 0, ing = vkIng(l.ingredientId); if(g <= 0 || !ing) return; var n = Math.floor((Number(ing.prepG) || 0) / g); best = best === null ? n : Math.min(best, n); });
  return best === null ? 0 : best;
}
function vkAudit(what, id, text){ try{ logAudit(what, 'kitchen', id, text); }catch(e){} }

var _vkTab = 'ing';
function openKitchenWeights(tab){
  tab = tab || _vkTab || 'ing'; _vkTab = tab;
  var tabs = [['ing', 'Ingredients'], ['prep', 'Prepare and weigh'], ['dish', 'Plates'], ['sum', 'Offcuts and yield']];
  var html = '<div class="sheet-head"><h2>' + tr('Kitchen weights and plates') + '</h2></div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + tabs.map(function(t){ return '<button class="btn ' + (t[0] === tab ? 'btn-primary' : 'btn-ghost') + '" type="button" data-vkt="' + t[0] + '" style="padding:6px 12px;font-size:13px;">' + tr(t[1]) + '</button>'; }).join('') + '</div>' +
    '<div id="vkBody"></div><div class="actions"><button class="btn btn-ghost" id="vkClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html), body = ov.querySelector('#vkBody');
  ov.querySelector('#vkClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-vkt]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openKitchenWeights(b.getAttribute('data-vkt')); }); });
  var mgr = isManagerOrOwner();
  if(tab === 'ing'){
    var ings = vkIngs();
    var h = '<div class="banner" style="display:block;margin-bottom:8px;">' + tr('How it works: 1. Add each ingredient and the price you pay per kg. 2. Receive stock when you buy. 3. Prepare and weigh: weigh the raw item, then the offcuts or what is left. The offcuts go to Wastage by themselves. 4. Plates: put the weight of each ingredient that goes on one plate, to see the true cost of a plate.') + '</div>' +
      '<div class="actions" style="margin-bottom:8px;"><button class="btn btn-primary" id="vkAddIng" type="button">' + tr('Add an ingredient') + '</button>' + (ings.length ? '' : '<button class="btn btn-ghost" id="vkStarter" type="button">' + tr('Add a starter list') + '</button>') + '</div>';
    h += ings.length ? '<div class="rowlist">' + ings.map(function(i){
      var y = vkYield(i), noPrice = !(Number(i.costPerKg) > 0);
      return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(i.name) + '</div><div class="sub" style="white-space:normal;">' + esc(tr(i.kind || 'Other')) + ' · ' + tr('Raw stock') + ' ' + vkFmtG(i.stockG) + ' · ' + tr('Prepared') + ' ' + vkFmtG(i.prepG) + '</div>' +
        '<div class="sub" style="white-space:normal;">' + (noPrice ? '<span style="color:var(--danger);">' + tr('No price yet') + '</span>' : fmtMoney(i.costPerKg) + ' ' + tr('per kg bought') + ' · ' + fmtMoney(vkUsableKgCost(i)) + ' ' + tr('per usable kg')) + ' · ' + (y === null ? tr('Yield not weighed yet') : tr('Yield') + ' ' + vkPct(y)) + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:4px;"><button class="btn btn-ghost" type="button" data-vkrec="' + i.id + '" style="padding:4px 10px;font-size:12px;">' + tr('Receive') + '</button><button class="btn btn-ghost" type="button" data-vkprep="' + i.id + '" style="padding:4px 10px;font-size:12px;">' + tr('Weigh') + '</button><button class="btn btn-ghost" type="button" data-vked="' + i.id + '" style="padding:4px 10px;font-size:12px;">' + tr('Edit') + '</button></div></div></div>';
    }).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('No ingredients yet. Add the vegetables, meat and other food you buy by weight.') + '</div>';
    body.innerHTML = h;
    body.querySelector('#vkAddIng').addEventListener('click', function(){ closeModal(); openVkIngForm(null); });
    var st = body.querySelector('#vkStarter'); if(st) st.addEventListener('click', function(){ VK_STARTER.forEach(function(p){ vSave('kitIngredients', uid('ki'), { name:p[0], kind:p[1], costPerKg:0, stockG:0, prepG:0, active:true, createdAt:new Date().toISOString() }); }); toast(tr('Starter list added. Now add the price per kg for each one.')); closeModal(); openKitchenWeights('ing'); });
    body.querySelectorAll('[data-vked]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openVkIngForm(vkIng(b.getAttribute('data-vked'))); }); });
    body.querySelectorAll('[data-vkrec]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openVkReceive(vkIng(b.getAttribute('data-vkrec'))); }); });
    body.querySelectorAll('[data-vkprep]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openVkPrep(b.getAttribute('data-vkprep')); }); });
  } else if(tab === 'prep'){
    var preps = vList('kitPreps').slice().sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 30);
    body.innerHTML = '<div class="banner" style="display:block;margin-bottom:8px;">' + tr('Weigh the raw item before you peel or cut it. Then weigh the offcuts (peels, tops, bones) or weigh what is left. The offcuts are recorded in Wastage and the rest goes into prepared stock.') + '</div>' +
      '<div class="actions" style="margin-bottom:8px;"><button class="btn btn-primary" id="vkNewPrep" type="button">' + tr('Prepare and weigh') + '</button></div>' +
      (preps.length ? '<div class="rowlist">' + preps.map(function(p){ var y = p.rawG > 0 ? p.usableG / p.rawG : 0;
        return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(p.ingredientName) + '</div><div class="sub" style="white-space:normal;">' + esc(fmtDateTime(p.createdAt)) + (p.by ? ' · ' + esc(p.by) : '') + '</div><div class="sub" style="white-space:normal;">' + tr('Raw') + ' ' + vkFmtG(p.rawG) + ' → ' + tr('usable') + ' ' + vkFmtG(p.usableG) + ' (' + vkPct(y) + ') · ' + tr('offcuts') + ' ' + vkFmtG(p.offcutG) + (p.offcutKind ? ' (' + esc(tr(p.offcutKind)) + ')' : '') + '</div></div>' +
          (mgr ? '<button class="btn btn-ghost" type="button" data-vkpdel="' + p.id + '" style="padding:4px 10px;font-size:12px;align-self:flex-start;">' + tr('Delete') + '</button>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('Nothing weighed yet.') + '</div>');
    body.querySelector('#vkNewPrep').addEventListener('click', function(){ closeModal(); openVkPrep(''); });
    body.querySelectorAll('[data-vkpdel]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-vkpdel'); closeModal(); vkDeletePrep(vList('kitPreps').find(function(x){ return x.id === id; })); }); });
  } else if(tab === 'dish'){
    var dishes = vList('kitDishes').filter(function(d){ return d.active !== false; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
    body.innerHTML = '<div class="banner" style="display:block;margin-bottom:8px;">' + tr('A plate is the weight of each prepared ingredient that goes on one plate. Weigh a plate once, save it here and see what a plate costs and what it should sell for.') + '</div>' +
      '<div class="actions" style="margin-bottom:8px;"><button class="btn btn-primary" id="vkNewDish" type="button">' + tr('Add a plate') + '</button></div>' +
      (dishes.length ? '<div class="rowlist">' + dishes.map(function(d){ var c = vkDishCost(d), pr = Number(d.price) || 0, wt = vSum(d.lines || [], function(l){ return l.grams; });
        return '<div class="row" style="display:block;"><div style="display:flex;justify-content:space-between;gap:8px;"><div class="main"><div class="title">' + esc(d.name) + '</div><div class="sub" style="white-space:normal;">' + tr('Plate weight') + ' ' + vkFmtG(wt) + ' · ' + tr('Cost') + ' ' + fmtMoney(c) + (pr ? ' · ' + tr('Price') + ' ' + fmtMoney(pr) + ' · ' + tr('Food cost') + ' ' + vkPct(c / pr) : '') + '</div><div class="sub" style="white-space:normal;">' + tr('Plates you can make from prepared stock') + ': <b>' + vkDishPossible(d) + '</b></div></div>' +
          '<div style="display:flex;flex-direction:column;gap:4px;"><button class="btn btn-ghost" type="button" data-vkserve="' + d.id + '" style="padding:4px 10px;font-size:12px;">' + tr('Serve') + '</button><button class="btn btn-ghost" type="button" data-vkded="' + d.id + '" style="padding:4px 10px;font-size:12px;">' + tr('Edit') + '</button></div></div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('No plates yet.') + '</div>');
    body.querySelector('#vkNewDish').addEventListener('click', function(){ closeModal(); openVkDish(null); });
    body.querySelectorAll('[data-vkded]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-vkded'); closeModal(); openVkDish(vList('kitDishes').find(function(x){ return x.id === id; })); }); });
    body.querySelectorAll('[data-vkserve]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-vkserve'); closeModal(); openVkServe(vList('kitDishes').find(function(x){ return x.id === id; })); }); });
  } else {
    var days = _vkDays || 30;
    body.innerHTML = '<div class="field"><label>' + tr('Period') + '</label><select id="vkDays">' + vOpts([['7', tr('Last 7 days')], ['30', tr('Last 30 days')], ['90', tr('Last 90 days')], ['0', tr('All time')]], String(days)) + '</select></div><div id="vkSum"></div>';
    var draw = function(){
      var since = days ? Date.now() - days * 86400000 : 0, preps = vList('kitPreps').filter(function(p){ return new Date(p.createdAt).getTime() >= since; }), by = {};
      preps.forEach(function(p){ var m = by[p.ingredientId] || (by[p.ingredientId] = { name:p.ingredientName, raw:0, use:0, off:0, cost:0 }); m.raw += p.rawG; m.use += p.usableG; m.off += p.offcutG; m.cost += (p.offcutG / 1000) * (Number(p.costPerKg) || 0); });
      var rows = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return b.cost - a.cost; }), tot = { raw:vSum(rows, function(r){ return r.raw; }), off:vSum(rows, function(r){ return r.off; }), cost:vSum(rows, function(r){ return r.cost; }) };
      var plates = vList('kitPlates').filter(function(p){ return new Date(p.createdAt).getTime() >= since; });
      body.querySelector('#vkSum').innerHTML = '<div class="stats">' + vStat('Weighed raw', vkFmtG(tot.raw)) + vStat('Offcuts to wastage', vkFmtG(tot.off)) + vStat('Offcut cost', fmtMoney(tot.cost), tot.cost ? 'var(--danger)' : '') + vStat('Plates served', vSum(plates, function(p){ return p.plates; })) + '</div>' +
        (rows.length ? '<div class="rowlist" style="margin-top:8px;">' + rows.map(function(r){ return '<div class="row" style="cursor:default;"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub" style="white-space:normal;">' + tr('Raw') + ' ' + vkFmtG(r.raw) + ' · ' + tr('usable') + ' ' + vkFmtG(r.use) + ' · ' + tr('offcuts') + ' ' + vkFmtG(r.off) + '</div></div><div class="trail"><div class="amt num">' + vkPct(r.raw > 0 ? r.use / r.raw : 0) + '</div><div class="sub" style="white-space:normal;">' + tr('yield') + ' · ' + fmtMoney(r.cost) + '</div></div></div>'; }).join('') + '</div>' : '<div class="empty" style="padding:14px 0;">' + tr('Nothing weighed in this period.') + '</div>') +
        '<div class="banner" style="display:block;margin-top:10px;">' + tr('Offcuts are also listed in Wastage. They are management figures from your own weighing. They are not posted to the accountant’s books: ingredient purchases are not tracked as stock there. Tax and accounting treatment is to be confirmed with your accountant and the relevant legal bodies, authorities and entities of Namibia.') + '</div>';
    };
    draw(); body.querySelector('#vkDays').addEventListener('change', function(e){ days = parseInt(e.target.value, 10) || 0; _vkDays = days; draw(); });
  }
}
var _vkDays = 30;

function openVkIngForm(i){
  var html = '<div class="sheet-head"><h2>' + tr(i ? 'Edit ingredient' : 'Add an ingredient') + '</h2></div>' + vField('Name', '<input id="ifName" value="' + esc(i ? i.name : '') + '" placeholder="e.g. Tomatoes">') +
    vField('Kind', '<select id="ifKind">' + vOpts(VK_KINDS.map(function(x){ return [x, tr(x)]; }), i ? i.kind : 'Vegetable') + '</select>') +
    vField('Price you pay per kg (N$)', '<input id="ifCost" type="number" inputmode="decimal" step="0.01" min="0" value="' + (i ? i.costPerKg || '' : '') + '">') +
    vkWField('ifStock', i ? 'Raw stock on hand (before preparing)' : 'Stock on hand now (optional)', 'kg', i ? vkR((i.stockG || 0) / 1000, 3) : '') +
    (i ? vkWField('ifPrep', 'Prepared stock on hand (ready to cook)', 'kg', vkR((i.prepG || 0) / 1000, 3)) : '') +
    '<div id="ifErr"></div><div class="actions"><button class="btn btn-primary" id="ifSave" type="button">' + tr('Save') + '</button>' + (i ? '<button class="btn btn-danger" id="ifOff" type="button">' + tr('Hide this ingredient') + '</button>' : '') + '<button class="btn btn-ghost" id="ifBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#ifBack').addEventListener('click', function(){ closeModal(); openKitchenWeights('ing'); });
  ov.querySelector('#ifSave').addEventListener('click', function(){
    var name = ov.querySelector('#ifName').value.trim(), cost = vkNum(ov.querySelector('#ifCost').value);
    if(!name || cost < 0){ ov.querySelector('#ifErr').innerHTML = '<div class="banner">' + esc(tr('Enter the name and the price per kg.')) + '</div>'; return; }
    if(vkIngs().some(function(x){ return x.name.toLowerCase() === name.toLowerCase() && (!i || x.id !== i.id); })){ ov.querySelector('#ifErr').innerHTML = '<div class="banner">' + esc(tr('That ingredient is already in the list.')) + '</div>'; return; }
    vSave('kitIngredients', i ? i.id : uid('ki'), { name:name, kind:ov.querySelector('#ifKind').value, costPerKg:cost, stockG:vkR(vkReadW(ov, 'ifStock'), 2), prepG:i ? vkR(vkReadW(ov, 'ifPrep'), 2) : 0, active:true, createdAt:i ? i.createdAt : new Date().toISOString() });
    syncNowSafe(); toast(tr('Saved')); closeModal(); openKitchenWeights('ing');
  });
  var off = ov.querySelector('#ifOff'); if(off) off.addEventListener('click', function(){ vPatch('kitIngredients', i.id, { active:false }); closeModal(); openKitchenWeights('ing'); });
}

function openVkReceive(i){
  if(!i) return openKitchenWeights('ing');
  var html = '<div class="sheet-head"><h2>' + tr('Receive stock') + ': ' + esc(i.name) + '</h2></div><div class="banner" style="display:block;">' + tr('Weigh what was delivered. Enter what you paid in total and the price per kg is updated to the average of old and new stock.') + '</div>' +
    vkWField('rcW', 'Weight received', 'kg', '') + vField('Total paid for it (N$, optional)', '<input id="rcPaid" type="number" inputmode="decimal" step="0.01" min="0">') +
    '<div id="rcErr"></div><div class="actions"><button class="btn btn-primary" id="rcSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" id="rcBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  ov.querySelector('#rcBack').addEventListener('click', function(){ closeModal(); openKitchenWeights('ing'); });
  ov.querySelector('#rcSave').addEventListener('click', function(){
    var w = vkReadW(ov, 'rcW'), paid = vkNum(ov.querySelector('#rcPaid').value);
    if(!(w > 0)){ ov.querySelector('#rcErr').innerHTML = '<div class="banner">' + esc(tr('Enter the weight received.')) + '</div>'; return; }
    var patch = { stockG:vkR((i.stockG || 0) + w, 2) };
    if(paid > 0){ var oldVal = (i.stockG || 0) / 1000 * (Number(i.costPerKg) || 0); patch.costPerKg = vkR((oldVal + paid) / (patch.stockG / 1000), 2); }
    vPatch('kitIngredients', i.id, patch); vkAudit('update', i.id, 'Received ' + vkFmtG(w) + ' of ' + i.name + (paid > 0 ? ' for ' + fmtMoney(paid) : ''));
    syncNowSafe(); toast(tr('Stock received')); closeModal(); openKitchenWeights('ing');
  });
}

function openVkPrep(ingId){
  var ings = vkIngs();
  if(!ings.length){ toast(tr('Add an ingredient first.')); return openKitchenWeights('ing'); }
  var html = '<div class="sheet-head"><h2>' + tr('Prepare and weigh') + '</h2></div><div class="banner" style="display:block;">' + tr('Weigh the item before you peel or cut it. Then weigh the offcuts, or weigh what is left. The offcuts go to Wastage by themselves.') + '</div>' +
    vField('Ingredient', '<select id="pvIng">' + vOpts(ings.map(function(x){ return [x.id, x.name]; }), ingId || ings[0].id) + '</select>') +
    vkWField('pvRaw', 'Raw weight (before preparing)', 'kg', '') +
    vField('I weighed', '<select id="pvMode"><option value="off">' + esc(tr('The offcuts (peels, heads, bones)')) + '</option><option value="use">' + esc(tr('What is left, ready to use')) + '</option></select>') +
    vkWField('pvOther', 'Weight of the offcuts', 'g', '') +
    vField('What are the offcuts?', '<select id="pvKind">' + vOpts(VK_OFFCUTS.map(function(x){ return [x, tr(x)]; }), 'Peels') + '</select>') +
    vField('Note (optional)', '<input id="pvNote">') +
    '<div id="pvLive" class="banner" style="display:block;"></div><div id="pvErr"></div><div class="actions"><button class="btn btn-primary" id="pvSave" type="button">' + tr('Save weights') + '</button><button class="btn btn-ghost" id="pvBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  function calc(){ var raw = vkReadW(ov, 'pvRaw'), o = vkReadW(ov, 'pvOther'), mode = ov.querySelector('#pvMode').value; return { raw:raw, off:mode === 'off' ? o : raw - o, use:mode === 'off' ? raw - o : o, ok:raw > 0 && o >= 0 && o <= raw }; }
  function live(){
    var c = calc(), ing = vkIng(ov.querySelector('#pvIng').value), mode = ov.querySelector('#pvMode').value;
    ov.querySelector('#pvOtherL').textContent = tr(mode === 'off' ? 'Weight of the offcuts' : 'Weight left, ready to use');
    ov.querySelector('#pvLive').innerHTML = c.raw > 0 && c.ok ? tr('Raw') + ' <b>' + vkFmtG(c.raw) + '</b> · ' + tr('Offcuts to wastage') + ' <b>' + vkFmtG(c.off) + '</b> (' + vkPct(c.off / c.raw) + ') · ' + tr('Ready to use') + ' <b>' + vkFmtG(c.use) + '</b> (' + vkPct(c.use / c.raw) + ')' + (ing && c.use > 0 && Number(ing.costPerKg) > 0 ? '<br>' + tr('Offcut cost') + ' <b>' + fmtMoney(c.off / 1000 * ing.costPerKg) + '</b> · ' + tr('This time, one usable kg costs') + ' <b>' + fmtMoney(ing.costPerKg * c.raw / c.use) + '</b>' : '') : esc(tr('Enter the raw weight and the second weight to see the result.'));
  }
  ['#pvIng', '#pvMode', '#pvRaw', '#pvRawU', '#pvOther', '#pvOtherU'].forEach(function(s){ ov.querySelector(s).addEventListener('input', live); ov.querySelector(s).addEventListener('change', live); }); live();
  ov.querySelector('#pvBack').addEventListener('click', function(){ closeModal(); openKitchenWeights('prep'); });
  ov.querySelector('#pvSave').addEventListener('click', function(){
    var c = calc(), ing = vkIng(ov.querySelector('#pvIng').value);
    if(!ing || !c.ok){ ov.querySelector('#pvErr').innerHTML = '<div class="banner">' + esc(tr('Check the weights: the offcuts or what is left cannot be more than the raw weight.')) + '</div>'; return; }
    var id = uid('kp'), wid = c.off > 0 ? uid('kw') : '', iso = new Date().toISOString(), kind = ov.querySelector('#pvKind').value, note = ov.querySelector('#pvNote').value.trim(), cpg = (Number(ing.costPerKg) || 0) / 1000;
    vSave('kitPreps', id, { ingredientId:ing.id, ingredientName:ing.name, rawG:vkR(c.raw, 2), usableG:vkR(c.use, 2), offcutG:vkR(c.off, 2), offcutKind:c.off > 0 ? kind : '', note:note, costPerKg:Number(ing.costPerKg) || 0, wastageId:wid, by:vkWho(), createdAt:iso });
    if(wid) vSave('wastage', wid, { productId:'', productName:ing.name + ' (offcuts)', qty:vkR(c.off, 1), unit:'g', reason:'preparation offcuts', notes:kind + '. Raw ' + vkFmtG(c.raw) + ', ready to use ' + vkFmtG(c.use) + (note ? '. ' + note : ''), unitCost:cpg, source:'kitchen', prepId:id, recordedBy:vkWho(), createdAt:iso });
    vPatch('kitIngredients', ing.id, { stockG:Math.max(0, vkR((ing.stockG || 0) - c.raw, 2)), prepG:vkR((ing.prepG || 0) + c.use, 2) });
    vkAudit('create', id, 'Prepared ' + ing.name + ': raw ' + vkFmtG(c.raw) + ', offcuts ' + vkFmtG(c.off) + ', ready ' + vkFmtG(c.use));
    syncNowSafe(); toast(c.raw > (ing.stockG || 0) ? tr('Saved. Raw stock was lower than this weight, so it is now 0: check your stock.') : tr('Saved. Offcuts recorded in Wastage.')); closeModal(); openKitchenWeights('prep');
  });
}
function vkDeletePrep(p){
  if(!p) return openKitchenWeights('prep');
  withRemoval('a kitchen preparation record', function(){
    var ing = vkIng(p.ingredientId);
    if(ing) vPatch('kitIngredients', ing.id, { stockG:vkR((ing.stockG || 0) + (p.rawG || 0), 2), prepG:Math.max(0, vkR((ing.prepG || 0) - (p.usableG || 0), 2)) });
    try{ refs.kitPreps.doc(p.id).delete(); }catch(e){} State.kitPreps = vList('kitPreps').filter(function(x){ return x.id !== p.id; });
    if(p.wastageId){ try{ refs.wastage.doc(p.wastageId).delete(); }catch(e){} State.wastage = vList('wastage').filter(function(x){ return x.id !== p.wastageId; }); }
    vkAudit('delete', p.id, 'Deleted preparation of ' + p.ingredientName + ' (stock put back, offcut record removed)');
    toast(tr('Removed. Stock put back.'));
  });
  setTimeout(function(){ openKitchenWeights('prep'); }, 120);
}

function openVkDish(d){
  var ings = vkIngs();
  if(!ings.length){ toast(tr('Add an ingredient first.')); return openKitchenWeights('ing'); }
  var lines = d ? (d.lines || []).map(function(l){ return { ingredientId:l.ingredientId, grams:l.grams }; }) : [{ ingredientId:ings[0].id, grams:'' }];
  var menu = (State.products || []).filter(function(p){ return !p.isService && p.name; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
  var html = '<div class="sheet-head"><h2>' + tr(d ? 'Edit plate' : 'Add a plate') + '</h2></div>' + vField('Name of the plate', '<input id="dfName" value="' + esc(d ? d.name : '') + '" placeholder="e.g. Chicken stew and rice">') +
    '<div class="field-row">' + vField('Selling price (N$)', '<input id="dfPrice" type="number" inputmode="decimal" step="0.01" min="0" value="' + (d ? d.price || '' : '') + '">') + vField('Target food cost %', '<input id="dfTarget" type="number" inputmode="decimal" min="1" max="99" value="' + (d ? d.targetPct || 30 : 30) + '">') + '</div>' +
    vField('Menu item it belongs to (optional)', '<select id="dfProd">' + vOpts(menu.map(function(p){ return [p.id, p.name]; }), d ? d.productId : '', 'None') + '</select>') +
    '<div class="section-title">' + tr('What goes on one plate (prepared weight)') + '</div><div id="dfLines"></div><div class="actions"><button class="btn btn-ghost" id="dfAdd" type="button">' + tr('Add an ingredient to the plate') + '</button></div>' +
    '<div id="dfLive" class="banner" style="display:block;margin-top:8px;"></div>' +
    '<label style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input type="checkbox" id="dfCopy"> ' + tr('Copy the plate cost to the menu item cost price when I save') + '</label>' +
    '<div id="dfErr"></div><div class="actions"><button class="btn btn-primary" id="dfSave" type="button">' + tr('Save') + '</button>' + (d ? '<button class="btn btn-ghost" id="dfServe" type="button">' + tr('Serve plates') + '</button><button class="btn btn-danger" id="dfOff" type="button">' + tr('Hide this plate') + '</button>' : '') + '<button class="btn btn-ghost" id="dfBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true });
  function live(){
    var c = vSum(lines, vkLineCost), price = vkNum(ov.querySelector('#dfPrice').value), tp = vkNum(ov.querySelector('#dfTarget').value) || 30, wt = vSum(lines, function(l){ return l.grams; });
    var missing = lines.some(function(l){ var g = vkIng(l.ingredientId); return g && !(Number(g.costPerKg) > 0) && Number(l.grams) > 0; });
    ov.querySelector('#dfLive').innerHTML = tr('Plate weight') + ' <b>' + vkFmtG(wt) + '</b> · ' + tr('Cost of one plate') + ' <b>' + fmtMoney(c) + '</b>' + (price > 0 ? '<br>' + tr('Food cost') + ' <b>' + vkPct(c / price) + '</b> · ' + tr('Profit per plate') + ' <b>' + fmtMoney(price - c) + '</b>' : '') + (c > 0 ? '<br>' + tr('Price for a food cost of') + ' ' + vkR(tp, 1) + '%: <b>' + fmtMoney(c / (tp / 100)) + '</b>' : '') + (missing ? '<br><span style="color:var(--danger);">' + esc(tr('An ingredient has no price yet, so the cost is too low.')) + '</span>' : '');
  }
  function drawLines(){
    var box = ov.querySelector('#dfLines');
    box.innerHTML = lines.map(function(l, n){ return '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;"><select data-lsel="' + n + '" style="flex:1;min-width:0;">' + vOpts(ings.map(function(x){ return [x.id, x.name]; }), l.ingredientId) + '</select><input data-lg="' + n + '" type="number" inputmode="decimal" step="any" min="0" placeholder="g" value="' + (l.grams === '' ? '' : l.grams) + '" style="width:84px;"><span style="font-size:12px;">g</span><button class="btn btn-ghost" type="button" data-ldel="' + n + '" style="padding:4px 10px;">×</button></div>'; }).join('');
    box.querySelectorAll('[data-lsel]').forEach(function(s){ s.addEventListener('change', function(){ lines[+s.getAttribute('data-lsel')].ingredientId = s.value; live(); }); });
    box.querySelectorAll('[data-lg]').forEach(function(s){ s.addEventListener('input', function(){ lines[+s.getAttribute('data-lg')].grams = s.value === '' ? '' : vkNum(s.value); live(); }); });
    box.querySelectorAll('[data-ldel]').forEach(function(b){ b.addEventListener('click', function(){ lines.splice(+b.getAttribute('data-ldel'), 1); drawLines(); live(); }); });
  }
  drawLines(); live();
  ['#dfPrice', '#dfTarget'].forEach(function(s){ ov.querySelector(s).addEventListener('input', live); });
  ov.querySelector('#dfAdd').addEventListener('click', function(){ lines.push({ ingredientId:ings[0].id, grams:'' }); drawLines(); live(); });
  ov.querySelector('#dfBack').addEventListener('click', function(){ closeModal(); openKitchenWeights('dish'); });
  ov.querySelector('#dfSave').addEventListener('click', function(){
    var name = ov.querySelector('#dfName').value.trim(), use = lines.filter(function(l){ return Number(l.grams) > 0; });
    if(!name || !use.length){ ov.querySelector('#dfErr').innerHTML = '<div class="banner">' + esc(tr('Enter the plate name and the weight of at least one ingredient.')) + '</div>'; return; }
    var pid = ov.querySelector('#dfProd').value, cost = vSum(use, vkLineCost);
    vSave('kitDishes', d ? d.id : uid('kd'), { name:name, price:vkNum(ov.querySelector('#dfPrice').value), targetPct:vkNum(ov.querySelector('#dfTarget').value) || 30, productId:pid, active:true, lines:use.map(function(l){ var g = vkIng(l.ingredientId); return { ingredientId:l.ingredientId, name:g ? g.name : '', grams:vkR(l.grams, 1) }; }), createdAt:d ? d.createdAt : new Date().toISOString() });
    if(pid && ov.querySelector('#dfCopy').checked){ try{ refs.products.doc(pid).update({ costPrice:vkR(cost, 2) }); }catch(e){} }
    vkAudit(d ? 'update' : 'create', d ? d.id : '', 'Plate ' + name + ' costs ' + fmtMoney(cost));
    syncNowSafe(); toast(tr('Saved')); closeModal(); openKitchenWeights('dish');
  });
  var sv = ov.querySelector('#dfServe'); if(sv) sv.addEventListener('click', function(){ closeModal(); openVkServe(d); });
  var off = ov.querySelector('#dfOff'); if(off) off.addEventListener('click', function(){ vPatch('kitDishes', d.id, { active:false }); closeModal(); openKitchenWeights('dish'); });
}

function openVkServe(d){
  if(!d) return openKitchenWeights('dish');
  var html = '<div class="sheet-head"><h2>' + tr('Serve plates') + ': ' + esc(d.name) + '</h2></div><div class="banner" style="display:block;">' + tr('The weight on the plate is taken off prepared stock. Use this when a batch is served or sold.') + '</div>' +
    vField('Number of plates', '<input id="svN" type="number" inputmode="numeric" min="1" value="1">') + '<div id="svLive" class="banner" style="display:block;"></div><div id="svErr"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="svSave" type="button">' + tr('Record plates') + '</button><button class="btn btn-ghost" id="svBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html, { center:true }), force = false;
  function need(n){ return (d.lines || []).map(function(l){ var g = vkIng(l.ingredientId), want = (Number(l.grams) || 0) * n; return { name:l.name, want:want, have:g ? Number(g.prepG) || 0 : 0 }; }); }
  function live(){ var n = Math.max(0, parseInt(ov.querySelector('#svN').value, 10) || 0), r = need(n); force = false; ov.querySelector('#svSave').textContent = tr('Record plates');
    ov.querySelector('#svLive').innerHTML = r.map(function(x){ return esc(x.name) + ': ' + tr('needs') + ' <b>' + vkFmtG(x.want) + '</b>, ' + tr('prepared stock') + ' ' + vkFmtG(x.have) + (x.want > x.have ? ' <span style="color:var(--danger);">(' + tr('short') + ')</span>' : ''); }).join('<br>') + '<br>' + tr('Cost of these plates') + ': <b>' + fmtMoney(vkDishCost(d) * n) + '</b>'; }
  ov.querySelector('#svN').addEventListener('input', live); live();
  ov.querySelector('#svBack').addEventListener('click', function(){ closeModal(); openKitchenWeights('dish'); });
  ov.querySelector('#svSave').addEventListener('click', function(){
    var n = parseInt(ov.querySelector('#svN').value, 10) || 0; if(n < 1){ ov.querySelector('#svErr').innerHTML = '<div class="banner">' + esc(tr('Enter the number of plates.')) + '</div>'; return; }
    var r = need(n), short = r.filter(function(x){ return x.want > x.have; });
    if(short.length && !force){ force = true; ov.querySelector('#svSave').textContent = tr('Record anyway'); ov.querySelector('#svErr').innerHTML = '<div class="banner">' + esc(tr('There is not enough prepared stock for all of these plates. Prepare and weigh more, or record anyway and the stock is set to 0.')) + '</div>'; return; }
    (d.lines || []).forEach(function(l){ var g = vkIng(l.ingredientId); if(g) vPatch('kitIngredients', g.id, { prepG:Math.max(0, vkR((g.prepG || 0) - (Number(l.grams) || 0) * n, 2)) }); });
    vSave('kitPlates', uid('kt'), { dishId:d.id, name:d.name, plates:n, cost:vkR(vkDishCost(d) * n, 2), by:vkWho(), createdAt:new Date().toISOString() });
    vkAudit('create', d.id, 'Served ' + n + ' x ' + d.name);
    syncNowSafe(); toast(tr('Plates recorded')); closeModal(); openKitchenWeights('dish');
  });
}

/* alerts for the Alert centre */
function vertAlerts(){
  var out = [], t = todayKey(), type = bizType();
  if(type === 'hospitality'){
    var s = State.settings || {};
    [['liquorExpiry', 'Liquor licence'], ['healthExpiry', 'Health certificate']].forEach(function(p){ var d = s[p[0]]; if(!d) return; var left = Math.round((new Date(d + 'T12:00:00') - new Date(t + 'T12:00:00')) / 86400000);
      if(left <= 30) out.push({ id:'v-' + p[0], level: left <= 7 ? 'high' : 'med', title:p[1] + (left < 0 ? ' has expired' : ' renews in ' + left + ' days'), body:'Renewal date ' + d + '. Check with the relevant authority.', go:'', label:'' }); });
    var due = vList('hosBookings').filter(function(b){ return b.status === 'in' && b.checkOut < t; });
    if(due.length) out.push({ id:'v-overstay', level:'med', title:due.length + ' guest' + (due.length === 1 ? ' is' : 's are') + ' past the check out date', body:due.slice(0, 3).map(function(b){ return b.guestName + ' (' + b.roomName + ')'; }).join(', '), go:'', label:'' });
  } else if(type === 'beauty'){
    var late = vApptsOn(t).filter(function(a){ return a.status === 'booked' && String(a.time) < new Date(Date.now() - 20 * 60000).toTimeString().slice(0, 5); });
    if(late.length) out.push({ id:'v-late', level:'med', title:late.length + ' client' + (late.length === 1 ? ' is' : 's are') + ' running late', body:late.slice(0, 3).map(function(a){ return a.time + ' ' + a.clientName; }).join(', '), go:'', label:'' });
  }
  return out;
}

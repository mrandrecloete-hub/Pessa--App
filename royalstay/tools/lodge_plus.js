/* ============================== LODGE PLUS: waiting list, lost and found, messages to guests, fair room cleaning ==============================
 * Owner, 2026-12-29: "most lodges use INNkeeper software, I want us to exceed that software with capabilities and automation".
 *  - Waiting list (State.hosWait): when a room comes free RoyalStay says at once who can have it. Two people are never offered the same room.
 *  - Lost and found (State.hosLost): the last guest of that room is looked up, so somebody can be told.
 *  - Messages to guests: before they arrive, while they stay and after they leave. The text is ready, a person sends it. The owner can let email go by itself.
 *  - Room cleaning is shared between the cleaners by how much work each room is.
 * Everything is worked out from this lodge's own records on this device. No dashes in wording. Spec: tests/specs/lplus_t.js */
var _gTalk = false;      // while Blaze answers, the language is the one he was asked in
function gLang(){ if(_gTalk) return blLang(); var c = currentLangCode(); return c === 'af' || c === 'de' ? c : 'en'; }
function G3(en, af, de){ var l = gLang(); return l === 'af' ? af : l === 'de' ? de : en; }
function gD(k){ var l = gLang(); return String(vDayLabel(k, l === 'en' ? undefined : l)).replace(/\.$/, ''); }
function gN(n, one, many){ return n + ' ' + (n === 1 ? one : many); }
function gNights(n){ return gN(n, G3('night', 'nag', 'Nacht'), G3('nights', 'nagte', 'Nächte')); }
function gPeople(n){ return gN(n, G3('person', 'mens', 'Person'), G3('people', 'mense', 'Personen')); }

/* the guest's card, only read: the checks in the background never make a new one */
function gCu(b){ var l = vClientsList(), n = String(b.guestName || '').toLowerCase(); return l.find(function(x){ return b.customerId && x.id === b.customerId; }) || l.find(function(x){ return String(x.name || '').toLowerCase() === n; }) || {}; }

/* ---- waiting list ---- */
function wlSame(w, b){ var p = function(x){ return String(x || '').replace(/\D/g, '').slice(-8); }; return lgLive(b) && b.checkIn < w.checkOut && b.checkOut > w.checkIn && (String(b.guestName || '').trim().toLowerCase() === String(w.guestName || '').trim().toLowerCase() || (p(w.phone).length === 8 && p(b.phone) === p(w.phone))); }
function wlOpen(){ var t = todayKey(); return vList('hosWait').filter(function(w){ return w.status === 'waiting' && w.checkIn >= t && !vList('hosBookings').some(function(b){ return wlSame(w, b); }); }).sort(function(a, b){ return (b.first ? 1 : 0) - (a.first ? 1 : 0) || String(a.createdAt).localeCompare(String(b.createdAt)); }); }
/* who can have which room now. The first on the list chooses first, and a room given to one is not offered to the next for the same nights */
function wlPlan(){
  var t = todayKey(), given = [], rooms = vRooms(), out = [];
  wlOpen().forEach(function(w){
    var n = vNights(w.checkIn, w.checkOut), need = (Number(w.adults) || 1) + (Number(w.children) || 0), hit = null, moves = [0], i; for(i = 1; i <= (Number(w.flex) || 0); i++) moves.push(i, -i);
    moves.some(function(m){
      var a = vAddDays(w.checkIn, m), c = vAddDays(a, n); if(a < t) return false;
      var l = rooms.filter(function(r){ return (Number(r.capacity) || 2) >= need && (!w.type || r.type === w.type) && r.status !== 'maintenance' && vRoomFree(r.id, a, c) && !given.some(function(g){ return g.r === r.id && g.a < c && g.c > a; }); }).map(function(r){ return { r:r, q:lgQuote(r, a, c, '', Number(w.adults) || 1, Number(w.children) || 0).total }; }).sort(function(x, y){ return x.q - y.q; });
      if(l.length) hit = { room:l[0].r, total:l[0].q, a:a, c:c, moved:m, more:l.length - 1 }; return !!hit;
    });
    if(hit) given.push({ r:hit.room.id, a:hit.a, c:hit.c }); out.push({ w:w, hit:hit });
  });
  return out;
}
function wlLine(w){ return gD(w.checkIn) + ' ' + G3('to', 'tot', 'bis') + ' ' + gD(w.checkOut) + ', ' + gPeople((Number(w.adults) || 1) + (Number(w.children) || 0)) + (w.type ? ', ' + tr(w.type) : ''); }
function wlHit(h){ return h ? h.room.name + ' ' + G3('is free', 'is vry', 'ist frei') + (h.moved ? ' ' + G3('from', 'vanaf', 'ab') + ' ' + gD(h.a) : '') + ', ' + fmtMoney(h.total) : G3('Still full', 'Steeds vol', 'Noch ausgebucht'); }
function wlText(w, h){ var me = vShop(); return G3('Hello ', 'Hallo ', 'Hallo ') + w.guestName + ',\n\n' + G3('good news from ' + me + '. A room is free for you: ', 'goeie nuus van ' + me + '. Daar is vir jou ’n kamer vry: ', 'gute Nachrichten von ' + me + '. Für Sie ist ein Zimmer frei: ') + h.room.name + ', ' + gD(h.a) + ' ' + G3('to', 'tot', 'bis') + ' ' + gD(h.c) + ', ' + fmtMoney(h.total) + '.\n\n' + G3('Shall we book it for you? Please answer soon, because the room is not held until you say yes.', 'Moet ons dit vir jou bespreek? Antwoord asseblief gou, want die kamer word nie gehou totdat jy ja sê nie.', 'Sollen wir es für Sie buchen? Bitte antworten Sie bald, denn das Zimmer ist erst nach Ihrer Zusage reserviert.'); }
function openWaitSheet(){
  vList('hosWait').forEach(function(w){ if(w.status === 'waiting' && vList('hosBookings').some(function(b){ return wlSame(w, b); })) vPatch('hosWait', w.id, { status:'booked', closedAt:new Date().toISOString() }); });
  var P = wlPlan().sort(function(a, b){ return (b.hit ? 1 : 0) - (a.hit ? 1 : 0); });
  vListSheet(G3('Waiting list', 'Waglys', 'Warteliste'), P.map(function(x){ return { id:x.w.id, title:x.w.guestName + (x.w.first ? ' ★' : ''), sub:wlLine(x.w) + (x.w.phone ? ', ' + x.w.phone : ''), trail:wlHit(x.hit) }; }), G3('Nobody is waiting for a room', 'Niemand wag vir ’n kamer nie', 'Niemand wartet auf ein Zimmer'), G3('Add a guest', 'Voeg ’n gas by', 'Gast hinzufügen'), function(){ openWaitForm(null); }, function(id){ openWaitView(id); });
}
function openWaitView(id){
  var x = wlPlan().find(function(p){ return p.w.id === id; }); if(!x){ openWaitSheet(); return; } var w = x.w, h = x.hit;
  var ov = openSheet(rsHead(w.guestName) + rsList(rsRow(wlLine(w), [w.phone, w.email, w.notes].filter(Boolean).join(', ')) + rsRow(wlHit(h), h && h.moved ? G3('Other dates than the guest asked for', 'Ander datums as wat die gas gevra het', 'Andere Tage als gewünscht') : '')) +
    rsBar((h ? rsBtn('wvBook', G3('Book this room', 'Bespreek hierdie kamer', 'Dieses Zimmer buchen'), 'btn-primary') + (w.phone ? rsBtn('wvTell', G3('Tell the guest on WhatsApp', 'Laat weet die gas op WhatsApp', 'Gast über WhatsApp informieren')) : '') : '') + rsBtn('wvEdit', 'Edit') + rsBtn('wvOff', G3('Take off the list', 'Haal van die lys af', 'Von der Liste nehmen')) + rsBtn('wvBack', 'Back')));
  rsOn(ov, 'wvBack', rsGo(openWaitSheet)); rsOn(ov, 'wvEdit', rsGo(function(){ openWaitForm(w); }));
  rsOn(ov, 'wvBook', rsGo(function(){ wlBook(w, h); }));
  rsOn(ov, 'wvTell', function(){ var l = vWaLink(w.phone, wlText(w, h)); if(l) window.open(l, '_blank', 'noopener'); vPatch('hosWait', w.id, { toldAt:new Date().toISOString() }); syncNowSafe(); });
  rsOn(ov, 'wvOff', function(){ vPatch('hosWait', w.id, { status:'closed', closedAt:new Date().toISOString(), closedBy:vMe() }); logAudit('other', 'waiting', w.id, 'Taken off the waiting list: ' + w.guestName); syncNowSafe(); closeModal(); setTimeout(openWaitSheet, 60); });
}
function wlBook(w, h){ openStayForm(null, { guestName:w.guestName, phone:w.phone || '', email:w.email || '', adults:Number(w.adults) || 1, children:Number(w.children) || 0, notes:w.notes || '', roomId:h.room.id, checkIn:h.a, checkOut:h.c }); }
function openWaitForm(w, pre){
  var v = Object.assign({ checkIn:todayKey(), checkOut:vAddDays(todayKey(), 1), adults:2, children:0, flex:0 }, pre || {}, w || {}), types = vRooms().map(function(r){ return r.type; }).filter(function(x, i, a){ return x && a.indexOf(x) === i; });
  vFormSheet(G3('Waiting list', 'Waglys', 'Warteliste'), vField('Guest name', '<input id="wfG" value="' + esc(v.guestName || '') + '">') + '<div class="field-row">' + vField('Phone or WhatsApp', '<input id="wfP" inputmode="tel" value="' + esc(v.phone || '') + '">') + vField('Email (optional)', '<input id="wfM" type="email" value="' + esc(v.email || '') + '">') + '</div>' +
    '<div class="field-row">' + vField('Check in', '<input id="wfI" type="date" value="' + v.checkIn + '">') + vField('Check out', '<input id="wfO" type="date" value="' + v.checkOut + '">') + '</div><div class="field-row">' + vField('Adults', '<input id="wfA" type="number" inputmode="numeric" min="1" value="' + v.adults + '">') + vField('Children', '<input id="wfC" type="number" inputmode="numeric" min="0" value="' + v.children + '">') + '</div>' +
    vField(G3('Type of room', 'Soort kamer', 'Zimmerart'), '<select id="wfT">' + vOpts(types.map(function(x){ return [x, tr(x)]; }), v.type || '', G3('Any room', 'Enige kamer', 'Jedes Zimmer')) + '</select>') + vField(G3('Can the dates move?', 'Kan die datums skuif?', 'Sind die Tage flexibel?'), '<select id="wfF">' + vOpts([['0', G3('No, only these dates', 'Nee, net hierdie datums', 'Nein, nur diese Tage')]].concat([1, 2, 3].map(function(n){ return [String(n), G3(n + (n === 1 ? ' day' : ' days') + ' earlier or later', n + (n === 1 ? ' dag' : ' dae') + ' vroeër of later', n + (n === 1 ? ' Tag' : ' Tage') + ' früher oder später')]; })), String(v.flex || 0)) + '</select>') +
    vField(G3('Notes', 'Notas', 'Notizen'), '<input id="wfN" value="' + esc(v.notes || '') + '">') + '<label style="display:flex;gap:10px;align-items:center;padding:6px 0;"><input type="checkbox" id="wfX" style="width:auto;"' + (v.first ? ' checked' : '') + '>' + G3('Goes first when a room comes free', 'Gaan eerste as ’n kamer vry kom', 'Kommt zuerst, wenn ein Zimmer frei wird') + '</label>',
    openWaitSheet, function(ov){
      var d = { guestName:vVal(ov, '#wfG'), phone:vVal(ov, '#wfP'), email:vVal(ov, '#wfM'), checkIn:vVal(ov, '#wfI'), checkOut:vVal(ov, '#wfO'), adults:parseInt(vVal(ov, '#wfA'), 10) || 0, children:Math.max(0, parseInt(vVal(ov, '#wfC'), 10) || 0), type:ov.querySelector('#wfT').value, flex:Number(ov.querySelector('#wfF').value) || 0, notes:vVal(ov, '#wfN'), first:ov.querySelector('#wfX').checked };
      if(!d.guestName || !d.checkIn || d.checkOut <= d.checkIn || d.checkIn < todayKey() || !(d.adults > 0)){ vErr(ov, G3('Enter the name, the days from today on, and how many people.', 'Vul die naam, die dae van vandag af, en hoeveel mense in.', 'Gib den Namen, die Tage ab heute und die Personenzahl ein.')); return false; }
      wlSave(d, w);
    });
}
function wlSave(d, w){ var id = w ? w.id : uid('wl'); vSave('hosWait', id, Object.assign({ status:'waiting', createdAt:w ? w.createdAt : new Date().toISOString(), createdBy:w ? w.createdBy : vMe() }, d)); logAudit(w ? 'update' : 'create', 'waiting', id, 'Waiting list: ' + d.guestName + ', ' + d.checkIn + ' to ' + d.checkOut); syncNowSafe(); return id; }

/* ---- lost and found ---- */
function lfOpen(){ return vList('hosLost').filter(function(x){ return x.status === 'kept'; }).sort(function(a, b){ return String(b.foundOn).localeCompare(String(a.foundOn)); }); }
/* the guest who was in that room last, on or before the day it was found */
function lfGuest(roomId, d){ var l = roomId ? vList('hosBookings').filter(function(b){ return b.roomId === roomId && (b.status === 'in' || b.status === 'out') && b.checkIn <= d && b.checkOut >= vAddDays(d, -14); }).sort(function(a, b){ return String(b.checkIn).localeCompare(String(a.checkIn)); }) : []; return l.find(function(b){ return b.checkOut <= d; }) || l[0] || null; }
function lfAge(x){ return Math.round((new Date(todayKey() + 'T12:00:00') - new Date(x.foundOn + 'T12:00:00')) / 86400000); }
function lfText(x){ return G3('Hello ', 'Hallo ', 'Hallo ') + x.guestName + ',\n\n' + G3('we found something at ' + vShop() + ' that may be yours: ' + x.what + '. We are keeping it safe. How would you like to get it back?', 'ons het iets by ' + vShop() + ' gekry wat dalk joune is: ' + x.what + '. Ons hou dit veilig. Hoe wil jy dit terugkry?', 'wir haben bei ' + vShop() + ' etwas gefunden, das vielleicht Ihnen gehört: ' + x.what + '. Wir bewahren es sicher auf. Wie möchten Sie es zurückbekommen?'); }
function openLostSheet(){
  vListSheet(G3('Lost and found', 'Verlore en gevind', 'Fundsachen'), lfOpen().map(function(x){ return { id:x.id, title:x.what + (x.where ? ', ' + x.where : ''), sub:gD(x.foundOn) + ', ' + G3('found by ', 'gevind deur ', 'gefunden von ') + x.foundBy + (x.guestName ? ', ' + G3('maybe of ', 'dalk van ', 'vielleicht von ') + x.guestName : ''), trail:x.toldAt ? G3('Guest told', 'Gas weet', 'Gast informiert') : lfAge(x) >= 90 ? gN(lfAge(x), G3('day', 'dag', 'Tag'), G3('days', 'dae', 'Tage')) : '' }; }), G3('Nothing is waiting to go back', 'Niks wag om terug te gaan nie', 'Nichts wartet auf Rückgabe'), G3('Something was found', 'Iets is gevind', 'Etwas wurde gefunden'), function(){ openLostForm(); }, openLostView);
}
function openLostForm(){
  vFormSheet(G3('Something was found', 'Iets is gevind', 'Etwas wurde gefunden'), vField(G3('What is it?', 'Wat is dit?', 'Was ist es?'), '<input id="lfW" maxlength="120">') + vField('Room', '<select id="lfR">' + vOpts(vRooms().map(function(r){ return [r.id, r.name]; }), '', G3('Somewhere else', 'Êrens anders', 'Woanders')) + '</select>') + vField(G3('Where exactly', 'Waar presies', 'Wo genau'), '<input id="lfP" maxlength="80">') + vField('Date', '<input id="lfD" type="date" value="' + todayKey() + '" max="' + todayKey() + '">') + vField(G3('Where is it kept now?', 'Waar word dit nou gehou?', 'Wo wird es jetzt aufbewahrt?'), '<input id="lfK" maxlength="80">'),
    openLostSheet, function(ov){ var w = vVal(ov, '#lfW'); if(!w){ vErr(ov, G3('Say what was found.', 'Sê wat gevind is.', 'Gib an, was gefunden wurde.')); return false; } lfSave(w, ov.querySelector('#lfR').value, vVal(ov, '#lfP'), ov.querySelector('#lfD').value, vVal(ov, '#lfK')); });
}
function lfSave(what, roomId, place, day, kept){
  day = day && day <= todayKey() ? day : todayKey(); var r = vRooms().find(function(x){ return x.id === roomId; }), b = lfGuest(roomId, day), id = uid('lf');
  vSave('hosLost', id, { what:what, roomId:roomId || '', where:[r ? r.name : '', place].filter(Boolean).join(', '), foundOn:day, foundBy:vMe(), kept:kept || '', guestName:b ? b.guestName : '', phone:b ? b.phone || '' : '', email:b ? b.email || '' : '', bookingId:b ? b.id : '', status:'kept', createdAt:new Date().toISOString() });
  logAudit('create', 'lost', id, 'Found: ' + what + (r ? ' in ' + r.name : '')); syncNowSafe(); return vList('hosLost').find(function(x){ return x.id === id; });
}
function openLostView(id){
  var x = vList('hosLost').find(function(y){ return y.id === id; }); if(!x){ openLostSheet(); return; }
  var ov = openSheet(rsHead(x.what) + rsList(rsRow(x.where || G3('Place not written down', 'Plek nie neergeskryf nie', 'Ort nicht notiert'), gD(x.foundOn) + ', ' + x.foundBy) + (x.kept ? rsRow(x.kept, G3('Kept here', 'Word hier gehou', 'Hier aufbewahrt')) : '') + (x.guestName ? rsRow(x.guestName, G3('The last guest in that room. Ask, do not assume.', 'Die laaste gas in daardie kamer. Vra, moenie aanneem nie.', 'Der letzte Gast in diesem Zimmer. Bitte nachfragen, nicht annehmen.')) : '')) +
    rsBar((x.phone && vJobMay('v-guests') ? rsBtn('lvTell', G3('Ask the guest on WhatsApp', 'Vra die gas op WhatsApp', 'Gast über WhatsApp fragen'), 'btn-primary') : '') + rsBtn('lvBackTo', G3('Given back', 'Teruggegee', 'Zurückgegeben'), x.phone ? 'btn-ghost' : 'btn-primary') + rsBtn('lvGone', G3('Given away or thrown away', 'Weggegee of weggegooi', 'Weggegeben oder entsorgt')) + rsBtn('lvBack', 'Back')));
  var end = function(s, t){ return function(){ vPatch('hosLost', x.id, { status:s, endedAt:new Date().toISOString(), endedBy:vMe() }); logAudit('other', 'lost', x.id, t + ': ' + x.what); syncNowSafe(); closeModal(); setTimeout(openLostSheet, 60); }; };
  rsOn(ov, 'lvBack', rsGo(openLostSheet)); rsOn(ov, 'lvBackTo', end('returned', 'Given back')); rsOn(ov, 'lvGone', end('gone', 'Given away or thrown away'));
  rsOn(ov, 'lvTell', function(){ var l = vWaLink(x.phone, lfText(x)); if(l) window.open(l, '_blank', 'noopener'); vPatch('hosLost', x.id, { toldAt:new Date().toISOString() }); syncNowSafe(); });
}

/* ---- messages to guests ---- */
/* the guest reads his own language when we know it: German for German speaking countries, English for other visitors, the app's language for the rest */
function gmLang(b){ var n = String(b.nationality || gCu(b).nationality || '').toLowerCase(); return /german|austri|swiss|switz|deutsch|österr|schweiz/.test(n) ? 'de' : n && !/namib|south afr|suid.?afr/.test(n) ? 'en' : gLang(); }
var GM_KINDS = { pre:['Before arrival', 'Voor aankoms', 'Vor der Anreise'], hold:['The hold is ending', 'Die houtyd eindig', 'Die Vormerkung endet'], stay:['While staying', 'Tydens die verblyf', 'Während des Aufenthalts'], bye:['Thank you', 'Dankie', 'Danke'] };
function gmDue(){
  var t = todayKey(), o = [], c = function(b){ return b.phone || b.email || gCu(b).email; };
  vList('hosBookings').forEach(function(b){ var k = '';
    if(b.status === 'reserved' && b.checkIn >= t){ if(lgIsHold(b)){ if(b.holdUntil && b.holdUntil >= t && b.holdUntil <= vAddDays(t, 2)) k = 'hold'; } else if(b.checkIn > t && b.checkIn <= vAddDays(t, 3)) k = 'pre'; }
    else if(b.status === 'in' && b.checkIn < t && b.checkIn >= vAddDays(t, -2) && b.checkOut > t) k = 'stay';
    else if(b.status === 'out' && b.checkOut <= t && b.checkOut >= vAddDays(t, -3)) k = 'bye';
    var m = k && b['msg_' + k], cut = !!m && m.how === 'sending' && Date.now() - Date.parse(m.at) > 600000;      // cut off while sending: a person looks, it never goes twice by itself
    if(k && (!m || cut) && c(b)) o.push({ b:b, k:k, cut:cut });
  });
  return o.sort(function(x, y){ return ['hold', 'pre', 'stay', 'bye'].indexOf(x.k) - ['hold', 'pre', 'stay', 'bye'].indexOf(y.k) || String(x.b.checkIn).localeCompare(String(y.b.checkIn)); });
}
function gmText(b, k){
  var l = gmLang(b), P = function(en, af, de){ return l === 'af' ? af : l === 'de' ? de : en; }, d = function(x){ return String(vDayLabel(x, l === 'en' ? 'en-GB' : l)).replace(/\.$/, ''); }, me = vShop(), c = lgCfg(), due = stayFolio(b).due, L = [P('Hello ', 'Hallo ', 'Hallo ') + b.guestName + ','];
  if(k === 'pre'){
    L.push(P('we look forward to welcoming you at ' + me + ' on ' + d(b.checkIn) + '. Your room is ' + b.roomName + ' and it is ready from ' + c.inTime + '.', 'ons sien uit daarna om jou op ' + d(b.checkIn) + ' by ' + me + ' te verwelkom. Jou kamer is ' + b.roomName + ' en dit is gereed vanaf ' + c.inTime + '.', 'wir freuen uns, Sie am ' + d(b.checkIn) + ' bei ' + me + ' begrüßen zu dürfen. Ihr Zimmer ist ' + b.roomName + ' und ab ' + c.inTime + ' bereit.'));
    var ask = []; if(!b.eta) ask.push(P('What time do you expect to arrive?', 'Hoe laat verwag jy om aan te kom?', 'Wann werden Sie voraussichtlich ankommen?')); if(!b.diet && !gCu(b).diet) ask.push(P('Do you have any food needs or allergies?', 'Het jy enige voedselbehoeftes of allergieë?', 'Haben Sie besondere Essenswünsche oder Allergien?')); if(ask.length) L.push(ask.join(' '));
    if(due > 0.004) L.push(P('Still to pay: ', 'Nog te betaal: ', 'Noch zu zahlen: ') + fmtMoney(due) + '.' + (c.bank ? '\n' + c.bank + '\n' + P('Reference', 'Verwysing', 'Verwendungszweck') + ': ' + lgRef(b) : ''));
  } else if(k === 'hold') L.push(P('we are holding ' + b.roomName + ' for you from ' + d(b.checkIn) + ' to ' + d(b.checkOut) + '. The hold ends on ' + d(b.holdUntil) + '. Shall we confirm your booking?', 'ons hou ' + b.roomName + ' vir jou van ' + d(b.checkIn) + ' tot ' + d(b.checkOut) + '. Die houtyd eindig op ' + d(b.holdUntil) + '. Moet ons jou bespreking bevestig?', 'wir halten ' + b.roomName + ' vom ' + d(b.checkIn) + ' bis ' + d(b.checkOut) + ' für Sie frei. Die Vormerkung endet am ' + d(b.holdUntil) + '. Sollen wir Ihre Buchung bestätigen?'));
  else if(k === 'stay') L.push(P('we hope you are enjoying your stay in ' + b.roomName + '. Is everything as it should be? Just answer this message if you need anything.', 'ons hoop jy geniet jou verblyf in ' + b.roomName + '. Is alles soos dit moet wees? Antwoord net hierdie boodskap as jy iets nodig het.', 'wir hoffen, Sie genießen Ihren Aufenthalt in ' + b.roomName + '. Ist alles in Ordnung? Antworten Sie einfach auf diese Nachricht, wenn Sie etwas brauchen.'));
  else L.push(P('thank you for staying with us. We hope to see you again. What could we do better next time?', 'dankie dat jy by ons gebly het. Ons hoop om jou weer te sien. Wat kan ons volgende keer beter doen?', 'vielen Dank für Ihren Aufenthalt. Wir würden uns freuen, Sie wiederzusehen. Was können wir beim nächsten Mal besser machen?') + (c.review ? '\n\n' + P('If you were happy, a review helps us a lot', 'As jy tevrede was, help ’n resensie ons baie', 'Wenn Sie zufrieden waren, hilft uns eine Bewertung sehr') + ': ' + c.review : ''));
  L.push(P('Kind regards,', 'Vriendelike groete,', 'Mit freundlichen Grüßen') + '\n' + me); return L.join('\n\n');
}
function gmSubject(b, k){ var l = gmLang(b), i = l === 'af' ? 1 : l === 'de' ? 2 : 0; return ({ pre:['Your stay', 'Jou verblyf', 'Ihr Aufenthalt'], hold:['Your room is on hold', 'Jou kamer word gehou', 'Ihr Zimmer ist vorgemerkt'], stay:['Is everything in order?', 'Is alles in orde?', 'Ist alles in Ordnung?'], bye:['Thank you for your stay', 'Dankie vir jou verblyf', 'Danke für Ihren Aufenthalt'] })[k][i] + ', ' + vShop(); }
function gmDone(b, k, how){ var p = {}; p['msg_' + k] = { at:new Date().toISOString(), how:how, by:vMe() }; vPatch('hosBookings', b.id, p); logAudit('other', 'booking', b.id, 'Message to ' + b.guestName + ' (' + GM_KINDS[k][0] + '), ' + how); syncNowSafe(); }
function gmMail(b){ var m = String(b.email || gCu(b).email || '').trim(); return isEmail(m) ? m : ''; }
function openGuestMsgSheet(){
  var l = gmDue(), mgr = isManagerOrOwner(), c = lgCfg(), i = ['en', 'af', 'de'].indexOf(gLang());
  var ov = openSheet(rsHead(G3('Messages to guests', 'Boodskappe aan gaste', 'Nachrichten an Gäste')) + rsNote(G3('RoyalStay writes the message for each guest at the right time. Read it, change it if you want, and send it.', 'RoyalStay skryf die boodskap vir elke gas op die regte tyd. Lees dit, verander dit as jy wil, en stuur dit.', 'RoyalStay schreibt jedem Gast zur richtigen Zeit eine Nachricht. Lies sie, ändere sie, wenn du willst, und sende sie ab.')) +
    (l.length ? '<div class="rowlist">' + l.map(function(x, n){ return '<button class="row" type="button" data-gm="' + n + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(x.b.guestName) + ', ' + esc(x.b.roomName) + '</div><div class="sub">' + esc(GM_KINDS[x.k][i]) + ', ' + esc(gD(x.k === 'bye' ? x.b.checkOut : x.b.checkIn)) + '</div></div><div class="trail">' + tr('Open') + '</div></button>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + G3('No message is due today', 'Geen boodskap is vandag nodig nie', 'Heute ist keine Nachricht fällig') + '</div></div>') +
    (mgr ? '<div class="section-title">' + G3('Let RoyalStay send by itself', 'Laat RoyalStay self stuur', 'RoyalStay selbst senden lassen') + '</div><label style="display:flex;gap:10px;align-items:flex-start;padding:6px 0;"><input type="checkbox" id="gmAuto" style="width:auto;margin-top:3px;"' + (c.autoMsg ? ' checked' : '') + '><span>' + G3('Email these messages to guests by itself, between 8:00 and 19:00, while RoyalStay is open on a device that is connected to RoyalStay email. At most 10 a day. WhatsApp messages always wait for you.', 'Stuur hierdie boodskappe self per e-pos aan gaste, tussen 8:00 en 19:00, terwyl RoyalStay oop is op ’n toestel wat aan RoyalStay e-pos gekoppel is. Hoogstens 10 per dag. WhatsApp boodskappe wag altyd vir jou.', 'Diese Nachrichten zwischen 8:00 und 19:00 Uhr selbst per E-Mail an Gäste senden, solange RoyalStay auf einem Gerät offen ist, das mit der RoyalStay E-Mail verbunden ist. Höchstens 10 am Tag. WhatsApp Nachrichten warten immer auf dich.') + (pmCfg() ? '' : ' <b>' + G3('This device is not connected to RoyalStay email yet. Do that in Settings, Notifications and email.', 'Hierdie toestel is nog nie aan RoyalStay e-pos gekoppel nie. Doen dit in Instellings, Kennisgewings en e-pos.', 'Dieses Gerät ist noch nicht mit der RoyalStay E-Mail verbunden. Das geht unter Einstellungen, Benachrichtigungen und E-Mail.') + '</b>') + '</span></label>' +
      vField(G3('Web address for reviews (optional)', 'Webadres vir resensies (opsioneel)', 'Webadresse für Bewertungen (optional)'), '<input id="gmRev" type="url" inputmode="url" placeholder="https://" value="' + esc(c.review || '') + '">') : '') + rsBar(rsBtn('gmClose', 'Close')));
  rsOn(ov, 'gmClose', closeModal); ov.querySelectorAll('[data-gm]').forEach(function(e){ e.addEventListener('click', function(){ var x = l[+e.getAttribute('data-gm')]; closeModal(); setTimeout(function(){ openGuestMsg(x.b, x.k); }, 60); }); });
  var a = ov.querySelector('#gmAuto'), r = ov.querySelector('#gmRev'); if(a) a.addEventListener('change', function(){ lgSet({ autoMsg:a.checked }); logAudit('update', 'settings', null, 'Emails to guests by itself: ' + (a.checked ? 'on' : 'off')); toast(tr('Saved')); });
  if(r) r.addEventListener('change', function(){ var v = r.value.trim(); if(v && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(v)){ toast(G3('Enter the whole web address, starting with https', 'Vul die hele webadres in, wat met https begin', 'Gib die ganze Webadresse ein, beginnend mit https')); return; } lgSet({ review:v }); toast(tr('Saved')); });
}
function openGuestMsg(b, k){
  var m = gmMail(b), ph = b.phone || gCu(b).phone, ov = openSheet(rsHead(b.guestName) + vField(G3('Message', 'Boodskap', 'Nachricht'), '<textarea id="gtT" rows="12">' + esc(gmText(b, k)) + '</textarea>') + '<div id="gtErr"></div>' + rsBar((ph ? rsBtn('gtWa', 'WhatsApp', 'btn-primary') : '') + (m ? rsBtn('gtMail', G3('Send by email', 'Stuur per e-pos', 'Per E-Mail senden'), ph ? 'btn-ghost' : 'btn-primary') : '') + rsBtn('gtSkip', G3('Not needed', 'Nie nodig nie', 'Nicht nötig')) + rsBtn('gtBack', 'Back')));
  var txt = function(){ return ov.querySelector('#gtT').value.trim(); }, next = function(){ closeModal(); setTimeout(openGuestMsgSheet, 60); };
  rsOn(ov, 'gtBack', rsGo(openGuestMsgSheet)); rsOn(ov, 'gtSkip', function(){ gmDone(b, k, 'not needed'); next(); });
  rsOn(ov, 'gtWa', function(){ var l = vWaLink(ph, txt()); if(!l) return; window.open(l, '_blank', 'noopener'); gmDone(b, k, 'WhatsApp opened'); next(); });
  rsOn(ov, 'gtMail', async function(){
    var e = ov.querySelector('#gtMail'); if(e.disabled) return; if(!pmCfg()){ window.location.href = 'mailto:' + encodeURIComponent(m) + '?subject=' + encodeURIComponent(gmSubject(b, k)) + '&body=' + encodeURIComponent(txt()); gmDone(b, k, 'email app opened'); next(); return; }
    e.disabled = true; var r = await pmSend(m, gmSubject(b, k), txt()); if(r.ok || r.reason === 'unsure') gmDone(b, k, r.ok ? 'emailed' : 'email, no answer yet'); if(r.ok){ toast(tr('Sent')); if(ov.isConnected) next(); return; } e.disabled = false; if(ov.isConnected) rsErr(ov, 'gtErr', pmWhy(r.reason));
  });
}
/* the owner's switch: emails that are due go by themselves. A booking is claimed first and looked at again after a while, so two devices do not both send */
var _gm = { at:0, busy:false };
function gmMay(){ var h = new Date().getHours(); try{ return !!(State.session && isManagerOrOwner() && agentReady() && lgCfg().autoMsg && pmCfg() && agentOnline() && h >= 8 && h < 19); }catch(e){ return false; } }
function gmToday(){ var t = todayKey(), n = 0; vList('hosBookings').forEach(function(b){ Object.keys(GM_KINDS).forEach(function(k){ var m = b['msg_' + k]; if(m && m.how === 'emailed by itself' && todayKey(new Date(m.at)) === t) n++; }); }); return n; }
async function gmAuto(wait){
  if(_gm.busy || !gmMay() || Date.now() - _gm.at < 60000 || gmToday() >= 10) return false; _gm.at = Date.now(); var x = gmDue().find(function(d){ return !d.cut && gmMail(d.b); }); if(!x) return false; _gm.busy = true;
  try{
    var f = 'msg_' + x.k, tag = uid('gm'), p = {}; p[f] = { at:new Date().toISOString(), how:'sending', tag:tag }; vPatch('hosBookings', x.b.id, p); syncNowSafe(); await blWait(wait == null ? 15000 : wait);
    var b = lgBk(x.b.id); if(!b || !b[f] || b[f].tag !== tag || !gmMay()){ if(b && b[f] && b[f].tag === tag){ p[f] = null; vPatch('hosBookings', b.id, p); } return false; }
    var r = await pmSend(gmMail(b), gmSubject(b, x.k), gmText(b, x.k)); if(r.ok || r.reason === 'unsure'){ p[f] = { at:new Date().toISOString(), how:'emailed by itself' }; vPatch('hosBookings', b.id, p); logAudit('other', 'booking', b.id, 'RoyalStay emailed ' + b.guestName + ' by itself (' + GM_KINDS[x.k][0] + ')'); syncNowSafe(); return true; }
    p[f] = null; vPatch('hosBookings', b.id, p); _gm.at = Date.now() + 1800000; return false;      // not sent: try again in half an hour
  } finally { _gm.busy = false; }
}
setInterval(function(){ gmAuto().catch(function(){}); }, 60000);

/* ---- room cleaning shared by the amount of work: 3 for a room somebody left, 1 more for a big room, 1 for a daily service ---- */
function hkWork(){
  var t = todayKey(), bk = vList('hosBookings'); return vRooms().map(function(r){
    var s = bk.find(function(b){ return b.roomId === r.id && b.status === 'in'; }), a = bk.some(function(b){ return b.roomId === r.id && b.status === 'reserved' && b.checkIn === t; }), big = (Number(r.capacity) || 2) > 3 ? 1 : 0, p = r.status === 'maintenance' ? 0 : r.status === 'dirty' || (s && s.checkOut <= t) ? 3 + big : s && s.checkIn < t && r.servedOn !== t ? 1 + big : 0;
    return { r:r, first:a, p:p };
  }).filter(function(x){ return x.p > 0; }).sort(function(a, b){ return (b.first ? 1 : 0) - (a.first ? 1 : 0) || b.p - a.p; });
}
function hkCleaners(){
  var l = vStaff2().filter(function(u){ return VH_JOBS[0].re.test(String(u.jobTitle || '')); }), inn = l.filter(function(u){ return (State.clockLogs || []).some(function(c){ return c.userId === u.id && !c.outAt; }); });
  return { all:l.map(function(u){ return u.name; }), now:(inn.length ? inn : l).map(function(u){ return u.name; }), clocked:inn.length > 0 };
}
function vStaff2(){ return (State.users || []).filter(function(u){ return u.active !== false && !u.pending && u.name; }); }
function hkPlan(names){ var load = names.map(function(n){ return { n:n, p:0, rooms:[] }; }); hkWork().forEach(function(x){ var m = load.slice().sort(function(a, b){ return a.p - b.p || a.rooms.length - b.rooms.length; })[0]; if(!m) return; m.p += x.p; m.rooms.push(x.r); }); return load; }
function hkShare(plan){ plan.forEach(function(m){ m.rooms.forEach(function(r){ vPatch('hosRooms', r.id, { cleaner:m.n }); }); }); logAudit('update', 'room', null, 'Rooms shared: ' + plan.map(function(m){ return m.n + ' ' + m.rooms.length; }).join(', ')); syncNowSafe(); }

/* ---- the new pages, and the buttons that open them ---- */
(function(){ try{
  /* no rows of their own in the menu, it must stay short: Bookings, Guests and Room cleaning have the buttons */
  VH_JOBS[0].p.push('v-lost'); Object.assign(RS_NAV_PIC_ALIAS, { 'v-wait':'v-bookings', 'v-gmsg':'v-guests', 'v-lost':'v-house' });
  var pages = { 'v-wait':function(){ openWaitSheet(); }, 'v-gmsg':function(){ openGuestMsgSheet(); }, 'v-lost':function(){ openLostSheet(); } }, base = vertDrawerAction;
  vertDrawerAction = function(key){ if(!pages[key]) return base(key); if(!vJobMay(key)){ toast(tr('That page is not part of your job. Ask the owner if you need it.')); return true; } pages[key](); return true; };
  var bs = openBookingsSheet; openBookingsSheet = function(from){
    var out = bs(from), c = document.querySelector('#modalRoot #bkClose'), n = wlPlan(), h = n.filter(function(x){ return x.hit; }).length; if(!c) return out;
    var d = document.createElement('div'); d.className = 'actions'; d.innerHTML = '<button type="button" class="btn ' + (h ? 'btn-primary' : 'btn-ghost') + '" id="bkWait">' + esc(G3('Waiting list', 'Waglys', 'Warteliste') + (n.length ? ' (' + n.length + ')' : '') + (h ? ', ' + G3('a room is free', '’n kamer is vry', 'ein Zimmer ist frei') : '')) + '</button>'; c.parentNode.parentNode.insertBefore(d, c.parentNode); d.firstChild.addEventListener('click', rsGo(openWaitSheet)); return out;
  };
  var add = function(id, text, fn, hot){ var sh = document.querySelector('#modalRoot .overlay:last-child .sheet'), l = sh && sh.querySelectorAll(':scope > .actions'), w = l && l[l.length - 1], d = document.createElement('div'); if(!w) return; d.className = 'actions'; d.innerHTML = '<button type="button" class="btn ' + (hot ? 'btn-primary' : 'btn-ghost') + '" id="' + id + '">' + esc(text) + '</button>'; sh.insertBefore(d, w); d.firstChild.addEventListener('click', rsGo(fn)); };
  var gs = openGuestsSheet; openGuestsSheet = function(){ var out = gs.apply(this, arguments), n = gmDue().length; add('guMsg', G3('Messages to guests', 'Boodskappe aan gaste', 'Nachrichten an Gäste') + (n ? ' (' + n + ')' : ''), openGuestMsgSheet, n); return out; };
  var hs = openHouseSheet; openHouseSheet = function(){
    var out = hs(), n = lfOpen().length; add('hkLost', G3('Lost and found', 'Verlore en gevind', 'Fundsachen') + (n ? ' (' + n + ')' : ''), openLostSheet); var c = document.querySelector('#modalRoot #hkClose'); if(!c || !isManagerOrOwner() || !hkWork().length || !hkCleaners().now.length) return out;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-primary'; b.id = 'hkShare'; b.textContent = G3('Share the rooms fairly', 'Verdeel die kamers regverdig', 'Zimmer gerecht verteilen'); c.parentNode.insertBefore(b, c);
    b.addEventListener('click', function(){ var p = hkPlan(hkCleaners().now); confirmSheet(G3('Share the rooms like this?', 'Verdeel die kamers so?', 'Zimmer so verteilen?'), p.map(function(m){ return m.n + ': ' + (m.rooms.map(function(r){ return r.name; }).join(', ') || G3('none', 'geen', 'keine')); }).join('. '), G3('Share', 'Verdeel', 'Verteilen'), function(){ hkShare(p); toast(tr('Saved')); setTimeout(function(){ openHouseSheet(); }, 80); }); }); return out;
  };
  /* a full lodge: Blaze offers the waiting list */
  var bb = blBook; blBook = function(j){ var r = bb(j); if(r && !r.confirm && !r.work && !_bl.job && j.a && j.c && j.a >= todayKey() && !blFree(j.a, j.c).length && vRooms().length) r.opts = (r.opts || []).concat([[L3('Put on the waiting list', 'Sit op die waglys', 'Auf die Warteliste'), L3('put ' + (j.guest || 'a guest') + ' on the waiting list from ' + j.a + ' to ' + j.c + (j.ad ? ' ' + j.ad + ' adults' : ''), 'sit ' + (j.guest || '’n gas') + ' op die waglys van ' + j.a + ' tot ' + j.c + (j.ad ? ' ' + j.ad + ' volwassenes' : ''), 'setze ' + (j.guest || 'einen Gast') + ' auf die warteliste von ' + j.a + ' bis ' + j.c + (j.ad ? ' ' + j.ad + ' Erwachsene' : ''))]]); return r; };
}catch(e){ console.error(e); } })();

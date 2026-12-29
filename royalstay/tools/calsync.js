/* ============================== room calendars shared with Airbnb, Booking.com and other sites ==============================
   Each room can be tied to a booking site with two links: theirs (read by our server) and ours (read by theirs). The server (supabase/functions/calendar) joins them, also while
   this app is closed. Only dates and links are sent, never a guest's name. What a site has booked is not a booking of ours yet: it keeps the room taken and is shown on the
   calendar until somebody adds the guest. The links are kept on the room (cu_airbnb and so on), so every device of the lodge has them. */
var CAL_URL = 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/calendar';
var CAL_SITES = [['airbnb', 'Airbnb'], ['booking', 'Booking.com'], ['vrbo', 'Vrbo'], ['lekke', 'LekkeSlaap'], ['other', 'Another site']];
var CAL_HOW = { airbnb:'On Airbnb: open Calendar, choose this listing, then Availability, then Connect calendars. Copy the Airbnb link there, and paste your RoyalStay link in the same place.',
  booking:'On Booking.com: open Rates and availability, then Sync calendars. It is only offered to places with 20 room types or fewer, and one room of each type.', other:'Look in the calendar settings of the site for iCal, import calendar or export calendar.' };
var CAL_ERR = { bad_link:'That is not a full link. Copy the whole link, starting with https.', own_link:'That is your RoyalStay link. Paste the link that the booking site gives you here.', other_site:'That link is from another booking site. Choose the right site first.', unknown_site:'That link is not from a booking site we know. Check that you copied the calendar link.',
  not_calendar_link:'That is the page of the listing. Copy the calendar link instead: it has the word ical in it.', not_calendar:'The site did not give a calendar on that link. Make a new link on the site and paste it here.', gone:'That link no longer works. Make a new link on the site and paste it here.', blocked:'That link leads to another website, so it was not opened.', too_big:'That calendar is too big to read.', no_answer:'The site did not answer. We keep trying, and the last known dates stay taken.' };
var _cal = null, _calSent = '', _calBusy = false, _calErr = '';
function calName(s){ var x = CAL_SITES.find(function(c){ return c[0] === s; }); return x ? (s === 'other' ? tr(x[1]) : x[1]) : s; }
function calCode(source){ var x = CAL_SITES.find(function(c){ return c[1] === source && c[0] !== 'other'; }); return x ? x[0] : ''; }
function calKey(){ return (State.settings || {}).calKey || ''; }
function calSitesOf(r){ return CAL_SITES.map(function(c){ return c[0]; }).filter(function(s){ return typeof r['cu_' + s] === 'string'; }); }   // '' means only our link goes out so far, null means taken away
function calRooms(){ return calKey() ? vList('hosRooms').filter(function(r){ return calSitesOf(r).length; }) : []; }
function calStore(){ return 'calsync:' + calKey().slice(0, 10); }
function calData(){ if(!_cal || _cal.k !== calKey()){ _cal = { k:calKey(), rooms:{}, now:'' }; try{ var o = JSON.parse(localStorage.getItem(calStore()) || 'null'); if(o && o.rooms) _cal = Object.assign(o, { k:calKey() }); }catch(e){} } return _cal; }
/* everything one site has for one room, with the booking of ours it belongs to */
function calEvents(r){
  if(!calKey()) return []; var t = todayKey(), d = calData().rooms[r.id] || {}, out = [], ign = (State.settings || {}).calIgn || {}, mine = vList('hosBookings');
  calSitesOf(r).forEach(function(s){ ((d[s] || {}).ev || []).forEach(function(e){
    if(!(e[2] > t)) return; var key = 'cal:' + r.id + ':' + s + ':' + e[0] + ':' + e[1];
    var own = mine.find(function(b){ return b.ext && b.ext.s === s && b.ext.r === r.id && b.ext.u === e[0] && b.status !== 'cancelled'; }) || mine.find(function(b){ return b.roomId === r.id && b.checkIn === e[1] && b.checkOut === e[2] && b.status !== 'cancelled' && (b.ext ? b.ext.s === s && b.ext.r === r.id : b.source === calName(s)); });
    out.push({ id:key, room:r, site:s, u:e[0], a:e[1], c:e[2], kind:e[3], echo:!!e[4], own:own || null, ign:!!ign[key] });
  }); });
  return out;
}
function calTaken(r){ return calEvents(r).filter(function(e){ return !e.echo && !e.own; }); }
function calHits(roomId, a, c, except){ if(!calKey()) return false; var r = vList('hosRooms').find(function(x){ return x.id === roomId; }); return !!r && calTaken(r).some(function(e){ return e.id !== except && e.a < c && e.c > a; }); }
/* the same nights in the shape of bookings, for the calendar board */
function calRows(){ var o = []; if(calKey()) vRooms().forEach(function(r){ calTaken(r).forEach(function(e){ o.push({ id:e.id, guestName:calName(e.site), roomId:r.id, checkIn:e.a, checkOut:e.c, status:'site' }); }); }); return o; }
function calPayload(){
  var t = todayKey();
  return calRooms().map(function(r){
    var ev = calEvents(r), busy = vList('hosBookings').filter(function(b){ return b.roomId === r.id && lgLive(b) && b.checkOut > t && b.checkIn < b.checkOut; }).map(function(b){ var e = ev.find(function(x){ return x.own && x.own.id === b.id; }), s = e ? e.site : b.ext && b.ext.r === r.id ? b.ext.s : ''; return s ? [b.checkIn, b.checkOut, s] : [b.checkIn, b.checkOut]; }).sort();
    return { id:r.id, busy:busy.slice(0, 500), sites:calSitesOf(r).map(function(s){ return { site:s, url:r['cu_' + s] || '' }; }) };
  });
}
async function calSync(o){
  o = o || {}; for(var w = 0; _calBusy && w < 60; w++) await new Promise(function(f){ setTimeout(f, 250); }); if(_calBusy || !calKey() || navigator.onLine === false) return false; var rooms = calPayload(); if(!rooms.length && !o.gone) return false;
  _calBusy = true; var sig = JSON.stringify(rooms), k = calKey();
  try{
    var r = await fetch(CAL_URL, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ a:'sync', key:k, rooms:rooms, gone:o.gone, force:!!o.force }) }), j = await r.json(); if(!r.ok) throw new Error(j.error || 'failed');
    var before = JSON.stringify(calData().rooms); _cal = { k:k, rooms:j.rooms, now:j.now }; _calSent = sig; _calErr = ''; try{ localStorage.setItem(calStore(), JSON.stringify({ rooms:j.rooms, now:j.now })); }catch(e){}
    if(before !== JSON.stringify(j.rooms)) calFresh(); return true;
  }catch(e){ _calErr = String(e && e.message || 'failed'); return false; }finally{ _calBusy = false; }
}
function calFresh(){ try{ if(!document.querySelector('.overlay') && State.tab === 'home') render(); }catch(e){} }
/* a device that has not caught up with the others yet must not send its old list of bookings */
function calReady(){ if(!State.session || !State.ready || !State.ready.settings) return false; try{ var s = Sync.status().state; return s === 'off' || s === 'cloud' || (s === 'ok' && Sync.lastOk() > 0); }catch(e){ return true; } }
function calTick(){ if(document.hidden || !calReady() || !calRooms().length) return; var age = Date.now() - (Date.parse(calData().now) || 0); if(age > 10 * 60e3 || JSON.stringify(calPayload()) !== _calSent && Date.now() - _calTry > 12000){ _calTry = Date.now(); calSync(); } }
var _calTry = 0; setTimeout(function(){ calTick(); setInterval(calTick, 15000); }, 12000);

/* ---- what reception must see ---- */
function calAlerts(){
  if(!calKey()) return ''; var out = [], t = todayKey(), all = [], lost = [], bad = [], row = function(id, title, sub){ return '<button class="row" type="button" data-calgo="' + esc(id) + '" style="width:100%;text-align:left;border-color:#F2C25A;"><div class="main"><div class="title">' + title + '</div><div class="sub">' + esc(sub) + '</div></div><div class="trail">' + tr('Open') + '</div></button>'; };
  calRooms().forEach(function(r){
    var ev = calEvents(r), d = calData().rooms[r.id] || {}; all = all.concat(ev);
    vList('hosBookings').forEach(function(b){ if(!b.ext || b.ext.r !== r.id || b.status !== 'reserved' || b.checkIn <= t) return; var f = d[b.ext.s]; if(!f || !f.at || f.err) return; var e = ev.find(function(x){ return x.own && x.own.id === b.id; }); if(e ? (e.a !== b.ext.a || e.c !== b.ext.c) && (e.a !== b.checkIn || e.c !== b.checkOut) : !ev.some(function(x){ return x.site === b.ext.s && x.a <= b.checkIn && x.c >= b.checkOut; })) lost.push(b); });
    calSitesOf(r).forEach(function(s){ var f = d[s]; if(f && f.err && r['cu_' + s] && !(Date.now() - (Date.parse(f.at) || 0) < 6 * 3600e3)) bad.push(r); });
  });
  var clash = all.filter(function(e){ return !e.echo && !e.own && vList('hosBookings').some(function(b){ return b.roomId === e.room.id && lgLive(b) && b.checkIn < e.c && b.checkOut > e.a; }); }), fresh = all.filter(function(e){ return !e.echo && !e.own && !e.ign && e.kind !== 'block' && clash.indexOf(e) < 0; }), names = function(l){ return l.slice(0, 3).map(function(e){ return calName(e.site) + ', ' + e.room.name + ', ' + vDayLabel(e.a); }).join('; '); };
  if(clash.length) out.push(row(clash[0].id, '<span style="color:#ff9d8a;">' + clash.length + ' ' + tr('double bookings with a booking site. Move a guest or call them') + '</span>', names(clash)));
  if(fresh.length) out.push(row(fresh[0].id, fresh.length + ' ' + tr('stays from booking sites still need the guest'), names(fresh)));
  if(lost.length) out.push(row('bk:' + lost[0].id, lost.length + ' ' + tr('stays were changed or cancelled on the booking site'), lost.slice(0, 3).map(function(b){ return b.guestName; }).join(', ')));
  if(bad.length) out.push(row('room:' + bad[0].id, tr('A booking site calendar cannot be read'), bad.slice(0, 3).map(function(r){ return r.name; }).join(', ')));
  return out.join('');
}
function calOpen(id){
  if(id.indexOf('bk:') === 0){ var b = lgBk(id.slice(3)); if(b) openStayView(b); return; } if(id.indexOf('room:') === 0) return isManagerOrOwner() ? openCalRoom(id.slice(5)) : openBookingsSheet();
  var e = null; vList('hosRooms').forEach(function(r){ calEvents(r).forEach(function(x){ if(x.id === id) e = x; }); }); if(e) openCalStay(e); else openBookingsSheet();
}
document.addEventListener('click', function(ev){ var el = ev.target && ev.target.closest ? ev.target.closest('[data-calgo]') : null; if(!el) return; ev.preventDefault(); if(!vJobMay('v-bookings')) return; closeModal(); setTimeout(function(){ calOpen(el.getAttribute('data-calgo')); }, 80); });
function openCalStay(e){
  var free = vRooms().filter(function(r){ return r.id !== e.room.id && r.status !== 'maintenance' && vRoomFree(r.id, e.a, e.c); }), clash = vList('hosBookings').filter(function(b){ return b.roomId === e.room.id && lgLive(b) && b.checkIn < e.c && b.checkOut > e.a; }), n = calName(e.site);
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Taken on') + ' ' + esc(n) + '</h2></div>' + rsList(rsRow(e.room.name, vDayLabel(e.a) + ' ' + tr('to') + ' ' + vDayLabel(e.c), nightsTxt(vNights(e.a, e.c)))) +
    (clash.length ? lgWarn('<b>' + tr('This room is booked twice.') + '</b> ' + esc(clash.map(function(b){ return b.guestName + ', ' + vDayLabel(b.checkIn) + ' ' + tr('to') + ' ' + vDayLabel(b.checkOut); }).join('; ')) + '. ' + (free.length ? tr('Free on these nights:') + ' ' + esc(free.slice(0, 6).map(function(r){ return r.name; }).join(', ')) + '.' : tr('No other room is free on these nights.')) + ' ' + tr('Move one of the two to another room, or call the guest.')) + rsBar(clash.slice(0, 2).map(function(b, i){ return rsBtn('csB' + i, b.guestName); }).join('')) : '') +
    '<div class="banner" style="display:block;">' + tr(e.kind === 'block' ? 'These nights are closed on the site. It is not a booking.' : e.kind === 'stay' ? 'This is a booking. The site does not send the name or the price here. Look them up on the site and add the guest, so you can check them in and send a bill.' : 'The site does not say if this is a booking or if the nights were only closed. Look it up on the site. If it is a guest, add them here.') + '</div>' +
    rsBar((e.kind === 'block' ? '' : rsBtn('csAdd', 'Add the guest', 'btn-primary')) + (e.kind === 'block' || e.ign ? '' : rsBtn('csNo', 'No guest, only closed')) + rsBtn('csBack', 'Back')));
  clash.slice(0, 2).forEach(function(b, i){ rsOn(ov, 'csB' + i, rsGo(function(){ openStayView(b); })); });
  rsOn(ov, 'csBack', rsGo(function(){ openBookingsSheet(); })); rsOn(ov, 'csNo', function(){ var o = {}, old = (State.settings || {}).calIgn || {}, t = todayKey(); Object.keys(old).forEach(function(k){ if(old[k] > t) o[k] = old[k]; }); o[e.id] = e.c; rsSetting({ calIgn:o }); closeModal(); toast(tr('Saved. The room stays taken on those nights.')); setTimeout(openBookingsSheet, 80); });
  rsOn(ov, 'csAdd', rsGo(function(){ var to = clash.length && free.length ? free[0].id : e.room.id; openStayForm(null, { roomId:to, checkIn:e.a, checkOut:e.c, source:e.site === 'other' ? 'Other' : CAL_SITES.find(function(c){ return c[0] === e.site; })[1], calId:e.id, ext:{ s:e.site, u:e.u, r:e.room.id, a:e.a, c:e.c } }); }));
}

/* ---- setting it up ---- */
function calAgo(iso){ if(!iso) return ''; var d = new Date(iso); return (todayKey(d) === todayKey() ? '' : vDayLabel(todayKey(d)) + ', ') + d.toLocaleTimeString(uiLocale(), { hour:'2-digit', minute:'2-digit' }); }
function openCalSync(){
  if(!isManagerOrOwner()){ toast(tr('That page is for owners and managers.')); return; }
  var ov = openSheet(rsHead('Booking site calendars') + rsNote('Tie each room to Airbnb, Booking.com and other sites. Nights booked there are closed here, and nights booked here are closed there.') +
    '<div class="rowlist">' + vRooms().map(function(r){ var l = calSitesOf(r), d = calData().rooms[r.id] || {}, bad = l.some(function(s){ return (d[s] || {}).err; }), half = l.some(function(s){ return !r['cu_' + s]; }); return '<button class="row" type="button" data-cr="' + r.id + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub"' + (bad ? ' style="color:#ff9d8a;"' : '') + '>' + (l.length ? esc(l.map(calName).join(', ')) + (bad ? ': ' + tr('needs a look') : half ? ': ' + tr('not finished') : '') : tr('Not connected')) + '</div></div><div class="trail">' + tr(l.length ? 'Open' : 'Connect') + '</div></button>'; }).join('') + '</div>' +
    '<div class="banner" style="display:block;">' + tr('Good to know: booking sites only look at the links from time to time, often a few hours apart. Until then the same night can still be sold twice, so check a last minute booking on both sides.') + '</div>' + rsBar((calRooms().length ? rsBtn('caNow', 'Check now', 'btn-primary') : '') + rsBtn('caClose', 'Close')));
  if(!vRooms().length){ closeModal(); toast(tr('Add your rooms first.')); openRoomsSheet(); return; }
  ov.querySelectorAll('[data-cr]').forEach(function(x){ x.addEventListener('click', function(){ closeModal(); openCalRoom(x.getAttribute('data-cr')); }); }); rsOn(ov, 'caClose', closeModal);
  rsOn(ov, 'caNow', async function(){ var b = ov.querySelector('#caNow'); b.disabled = true; b.textContent = tr('Checking...'); var ok = await calSync({ force:true }); toast(tr(ok ? 'The calendars are up to date' : 'Could not reach the RoyalStay server. Check the internet and try again.')); closeModal(); openCalSync(); });
}
function openCalRoom(id, open){
  var r = vList('hosRooms').find(function(x){ return x.id === id; }); if(!r || !isManagerOrOwner()) return; var l = calSitesOf(r), d = calData().rooms[id] || {}, left = CAL_SITES.filter(function(c){ return l.indexOf(c[0]) < 0; });
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(r.name) + '</h2></div>' + l.map(function(s){
    var f = d[s] || {}, u = r['cu_' + s], n = esc(calName(s)), ev = calEvents(r).filter(function(e){ return e.site === s; }), rep = ev.filter(function(e){ return e.echo && !e.own; }).length;
    return '<div class="card" style="padding:12px;margin:0 0 12px;border:1px solid rgba(255,255,255,.14);border-radius:14px;" data-site="' + s + '"><div class="section-title" style="margin-top:0;">' + n + '</div><div class="sub" style="line-height:1.5;margin-bottom:8px;">' + tr(CAL_HOW[s] || CAL_HOW.other) + '</div>' +
      vField('1. Paste the calendar link from the site', '<input id="cu-' + s + '" inputmode="url" autocomplete="off" value="' + esc(u) + '" placeholder="https://">') + '<div id="ce-' + s + '">' + (f.err ? lgWarn(esc(tr(CAL_ERR[f.err] || CAL_ERR.no_answer))) : '') + '</div>' + rsBar(rsBtn('cs-' + s, u ? 'Save the link' : 'Connect', 'btn-primary')) +
      vField('2. Give the site your RoyalStay link', '<input id="cl-' + s + '" readonly value="' + esc(f.token ? CAL_URL + '/' + f.token + '.ics' : '') + '" placeholder="' + esc(tr('Your link appears here when you are online')) + '">') + rsBar(rsBtn('cc-' + s, 'Copy link') + rsBtn('cd-' + s, 'Disconnect', 'btn-danger')) +
      '<div class="sub" style="line-height:1.6;margin-top:6px;">' + (u && f.at ? tr('We last read their calendar at') + ' ' + esc(calAgo(f.at)) + '. ' + ev.filter(function(e){ return !e.echo || e.own; }).length + ' ' + tr('stays or closed dates') + '.<br>' : '') + (f.seen ? tr('They last read your link at') + ' ' + esc(calAgo(f.seen)) + '.' : tr('They have not read your link yet.')) + (rep ? '<br>' + rep + ' ' + tr('dates are the same as your own bookings. The site may only repeat them. If you also have a booking there for those nights, it is a double booking.') : '') + '</div></div>'; }).join('') +
    (left.length ? vField(l.length ? 'Add another site' : 'Which site is this room on?', '<select id="caSite">' + vOpts(left.map(function(c){ return [c[0], calName(c[0])]; }), open || left[0][0]) + '</select>') + rsBar(rsBtn('caAdd', 'Add this site', l.length ? '' : 'btn-primary')) : '') + rsBar(rsBtn('caBack', 'Back')));
  rsOn(ov, 'caBack', rsGo(openCalSync));
  rsOn(ov, 'caAdd', async function(){ if(!uiOnce('caladd', 900)) return; var s = ov.querySelector('#caSite').value, p = {}; if(!calKey()) rsSetting({ calKey:acctHex(crypto.getRandomValues(new Uint8Array(32))) }); p['cu_' + s] = ''; vPatch('hosRooms', id, p); logAudit('update', 'room', id, r.name + ' connected to ' + calName(s)); syncNowSafe(); await calSync(); closeModal(); openCalRoom(id); });
  l.forEach(function(s){
    rsOn(ov, 'cc-' + s, function(){ var v = ov.querySelector('#cl-' + s).value; if(!v){ toast(tr('Your link appears here when you are online')); return; } copyText(v, tr('Link copied')); });
    rsOn(ov, 'cd-' + s, function(){ confirmSheet(tr('Disconnect this site?'), tr('Nights booked there will no longer be closed here, and the site can sell nights you have already booked. Also remove your RoyalStay link on the site.'), tr('Disconnect'), async function(){ var p = {}; p['cu_' + s] = null; vPatch('hosRooms', id, p); logAudit('update', 'room', id, r.name + ' disconnected from ' + calName(s)); syncNowSafe(); await calSync({ gone:[[id, s]] }); closeModal(); openCalRoom(id); }, true); });
    rsOn(ov, 'cs-' + s, async function(){
      var v = ov.querySelector('#cu-' + s).value.trim(), box = ov.querySelector('#ce-' + s), say = function(m){ box.innerHTML = lgWarn(esc(tr(m))); }, b = ov.querySelector('#cs-' + s); if(!/^(https?|webcals?):\/\/\S+\.\S+/i.test(v)) return say(CAL_ERR.bad_link);
      var dup = vList('hosRooms').find(function(x){ return CAL_SITES.some(function(c){ return x['cu_' + c[0]] === v && (x.id !== id || c[0] !== s); }); }); if(dup) return box.innerHTML = lgWarn(tr('That link is already used for') + ' ' + esc(dup.name) + '. ' + tr('Each room needs its own link.'));
      if(!uiOnce('calsave', 900)) return; b.disabled = true; b.textContent = tr('Checking...'); var old = r['cu_' + s], p = {}; p['cu_' + s] = v; vPatch('hosRooms', id, p); var ok = await calSync({ force:true }), f = (calData().rooms[id] || {})[s] || {};
      if(ok && ['bad_link', 'own_link', 'other_site', 'unknown_site', 'not_calendar_link'].indexOf(f.err) >= 0){ p['cu_' + s] = old; vPatch('hosRooms', id, p); say(CAL_ERR[f.err]); b.disabled = false; b.textContent = tr('Connect'); calSync(); return; }
      logAudit('update', 'room', id, r.name + ' calendar link of ' + calName(s) + ' saved'); syncNowSafe(); toast(tr(ok ? (f.err ? 'Saved, but the calendar could not be read yet' : 'Connected') : 'Saved. It connects when you are online.')); closeModal(); openCalRoom(id);
    });
  });
}
/* what the assistant says about it */
function calAnswer(q){
  q = String(q || '').toLowerCase(); if(!/(airbnb|booking\.?com|vrbo|lekkeslaap|ical|channel manager|booking sites?|besprekingswebwerf|buchungsportal)/.test(q) || !/(connect|sync|link|calendar|double|import|export|koppel|kalender|dubbel|verbind|synchron|doppel)/.test(q)) return null;
  var n = calRooms().length; return Object.assign({ text:n ? 'Your rooms are tied to booking sites. Open the page to see each room.' : 'Yes. You can tie each room to Airbnb, Booking.com and other sites, so a night booked on one side is closed on the other.', lines:['Open Booking site calendars, choose a room and add the site.', 'Paste the calendar link from the site, then give the site your RoyalStay link.', 'The sites only look from time to time, so check a last minute booking on both sides.'] }, isManagerOrOwner() ? { go:'calsync', label:'Booking site calendars' } : {});
}
(function(){ try{
  // opened from Room bookings and Online booking, so the menu stays short
  var base = vertDrawerAction; vertDrawerAction = function(key){ if(key !== 'v-cal') return base(key); openCalSync(); return true; };
}catch(e){ console.error(e); } })();

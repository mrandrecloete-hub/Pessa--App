/* ============================== BANK DETAILS, LOCKED ==============================
   The account of Mula Pride Technologies is never in this code. The owner of the business asks on the Pay page, Mula Pride releases it on
   tools/licence_admin.html, and only this device then gets it from the server, for a limited time. It is kept in memory only.
   Server: supabase/functions/bank, next to the access function. ACCESS_SERVER, ACCESS_APP and ACCESS_NAME stand above the access block. */
var BL_KEY = 'pesa_bank_v1_' + ACCESS_APP, _bl = { state:'', until:'', msg:'', bad:false, draft:null };
function blRef(){ return (typeof licRefShow === 'function' ? licRefShow() : licRef()) || ''; }
function blOn(){ return !!ACCESS_SERVER; }
function blGet(){ var r = null; try{ r = JSON.parse(localStorage.getItem(BL_KEY) || 'null'); }catch(e){} return r && r.ref === blRef() ? r : null; }
function blPut(o){ try{ if(o) localStorage.setItem(BL_KEY, JSON.stringify(o)); else localStorage.removeItem(BL_KEY); }catch(e){} }
function blCall(action, body){
  return fetch(ACCESS_SERVER.replace(/access$/, 'bank') + '?a=' + action, { method:'POST', headers:{ 'content-type':'text/plain' }, body:JSON.stringify(body) })
    .then(function(r){ return r.json().then(function(j){ j.http = r.status; return j; }); }).catch(function(){ return { http:0, error:'network' }; });
}
function blForget(){ Object.keys(PAY_DETAILS).forEach(function(k){ PAY_DETAILS[k] = ''; }); _bl.state = ''; _bl.until = ''; }
/** Asks the server every time the page opens, so a lock works at once. */
function blCheck(){
  var r = blGet(); if(!blOn() || !isOwner() || !r) return Promise.resolve();
  return blCall('see', { id:r.id, secret:r.secret }).then(function(j){
    if((blGet() || {}).id !== r.id) return;
    if(!j.http || j.http >= 500){ _bl.msg = 'Could not reach the server. Check your internet connection and try again.'; _bl.bad = true; return; }
    blForget(); _bl.msg = '';
    if(j.http === 404){ blPut(null); return; }
    _bl.state = j.status || '';
    if(j.status === 'released' && j.details){ Object.keys(j.details).forEach(function(k){ if(k in PAY_DETAILS) PAY_DETAILS[k] = String(j.details[k] || ''); }); _bl.until = j.until; }
  });
}
function blWaUrl(r){
  return 'https://wa.me/' + ACC_WA + '?text=' + encodeURIComponent('Hello Mula Pride, please send me your bank confirmation, so I can pay for ' + ACCESS_NAME + '.\n\nBusiness: ' + r.business + '\nName: ' + r.person + '\nReference: ' + r.ref + '\nRequest: ' + r.id + '\n\nFor Mula Pride to decide: https://app.pesanamibia.com/tools/licence_admin.html#bank-' + r.id);
}
function blWarnHtml(){
  return '<div class="banner" id="blWarn" role="note" style="display:flex;border-color:#D98E2B;margin-bottom:8px;">' + ICONS.warn + '<span><b>' + esc(tr('Beware of fake bank details')) + '</b><br>' + esc(tr('Our account is only released after you ask here and we approve. If a message, email or call gives you other or new bank details, do not pay. Phone us first on +264 83 676 8512.')) + '</span></div>';
}
function blHtml(){
  var T = function(s){ return esc(tr(s)); }, r = blGet(), note = _bl.msg ? '<div class="banner" id="blMsg" role="alert" style="margin-top:8px;">' + (_bl.bad ? ICONS.warn : ICONS.info) + '<span>' + T(_bl.msg) + '</span></div>' : '';
  if(payHasDetails()) return '<div class="small" id="blUntil" style="margin:8px 0;font-size:12px;color:var(--text-muted);">' + T('Unlocked for you until {0}. Please do not share these details.').replace('{0}', esc(fmtDateNice(String(_bl.until).slice(0, 10)))) + '</div>';
  var h = '<div id="blBox"><div class="banner" style="display:flex;">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/></svg>' + '<span><b>' + T('Bank details are locked') + '</b><br>';
  if(!isOwner()) return h + T('Only the owner can ask for the bank details.') + '</span></div></div>';
  if(r && ['', 'pending'].indexOf(_bl.state) >= 0)
    return h + T('We have your request {0}. The account shows here as soon as we approve it.').replace('{0}', '<b style="font-family:monospace;">' + esc(r.id) + '</b>') + '</span></div>' + note +
      '<div class="actions" style="flex-direction:column;"><a class="btn btn-primary btn-block" id="blWa" style="text-decoration:none;justify-content:center;" target="_blank" rel="noopener" href="' + esc(blWaUrl(r)) + '">' + T('Tell us on WhatsApp') + '</a><button class="btn btn-ghost btn-block" id="blCheck" type="button">' + T('Check now') + '</button></div></div>';
  var d = _bl.draft || blPrefill();
  return h + T(_bl.state === 'refused' ? 'This request was not approved. Message us on WhatsApp if you think this is a mistake, or ask again.' : _bl.state === 'expired' || _bl.state === 'locked' ? 'Your time to see the bank details is over. You can ask again.' : 'Ask for our bank confirmation. We look at each request ourselves, and then the account shows here, only for you.') + '</span></div>' +
    '<div class="field"><label for="blName">' + T('Your name') + '</label><input id="blName" maxlength="80" autocomplete="name" value="' + esc(d.person) + '"></div>' +
    '<div class="field-row"><div class="field"><label for="blPhone">' + T('WhatsApp number') + '</label><input id="blPhone" type="tel" autocomplete="tel" placeholder="081 234 5678" value="' + esc(d.phone) + '"></div>' +
    '<div class="field"><label for="blMail">' + T('Email') + '</label><input id="blMail" type="email" autocomplete="email" placeholder="name@example.com" value="' + esc(d.email) + '"></div></div>' + note +
    '<div class="actions"><button class="btn btn-primary btn-block" id="blAsk" type="button">' + T('Ask for bank confirmation') + '</button></div></div>';
}
function blPrefill(){
  var me = {}; try{ me = (State.users || []).find(function(x){ return x.id === (State.session || {}).userId; }) || {}; }catch(e){}
  return { person:me.name || '', phone:me.phone || '', email:licOwnerEmail() };
}
var BL_WHY = { bad_email:'Check the email address.', bad_phone:'Check the phone number.', no_name:'Fill in your business name and your name.', too_many:'Too many requests today. Please message us on WhatsApp.' };
/** Connects the locked panel. redraw draws the Pay page again. */
function blWire(root, redraw){
  var $ = function(id){ return root.querySelector('#' + id); };
  ['blName', 'blPhone', 'blMail'].forEach(function(id){ if($(id)) $(id).addEventListener('input', function(){ _bl.draft = { person:$('blName').value, phone:$('blPhone').value, email:$('blMail').value }; }); });
  if($('blCheck')) $('blCheck').addEventListener('click', function(){ this.disabled = true; blCheck().then(function(){ if(_bl.state === 'pending') toast(tr('Not approved yet.')); redraw(); }); });
  if($('blAsk')) $('blAsk').addEventListener('click', function(){
    var b = this, v = function(i){ return $(i).value.trim(); }, fail = function(m){ _bl.msg = m; _bl.bad = true; _bl.draft = { person:v('blName'), phone:v('blPhone'), email:v('blMail') }; redraw(); };
    var r = { person:v('blName'), phone:v('blPhone'), email:v('blMail'), ref:blRef(), business:(State.settings && State.settings.shopName) || (State.company && (State.company.tradingName || State.company.companyName)) || '' };
    if(!r.person || !r.phone && !r.email) return fail('Fill in your name and a WhatsApp number or email address.');
    if(r.phone && r.phone.replace(/\D/g, '').length < 9) return fail('Check the phone number.');
    if(r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return fail('Check the email address.');
    var u = new Uint8Array(40), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; crypto.getRandomValues(u);
    r.id = Array.prototype.map.call(u.slice(0, 8), function(x){ return A.charAt(x % 32); }).join(''); r.secret = Array.prototype.map.call(u.slice(8), function(x){ return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    b.disabled = true;
    blCall('ask', { id:r.id, secret:r.secret, app:ACCESS_APP, business:r.business, person:r.person, phone:r.phone, email:r.email, ref:r.ref }).then(function(j){
      if(j.http !== 200) return fail(BL_WHY[j.error] || 'Could not reach the server. Check your internet connection and try again.');
      blPut({ id:r.id, secret:r.secret, ref:r.ref, business:r.business, person:r.person }); _bl = { state:'pending', until:'', msg:'', bad:false, draft:null }; redraw();
    });
  });
}

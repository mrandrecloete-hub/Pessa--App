/* ============================== ASKING FOR ACCESS ==============================
   A new business asks Mula Pride Technologies for access, on WhatsApp or by email, and accepts the user agreement.
   The owner approves on tools/approve.html, and the app opens here by itself with a signed pass (same key and format as a licence).
   The pass carries the end of the free trial, or no end. Businesses that are already registered are not asked.
   Server: supabase/functions/access. ACCESS_SERVER, ACCESS_APP and ACCESS_NAME stand just above this block. */
var ACC_WA = '264836768512', ACC_ADMIN = 'https://app.pesanamibia.com/tools/approve.html', ACC_KEY = 'pesa_access_v1_' + ACCESS_APP;
var _accPass = null, _accInfo = null, _accTimer = 0, _accNet = true, _accLast = '';
function accOn(){ return !!(ACCESS_SERVER && LIC_PUBLIC_KEY); }
function accGet(){ try{ return JSON.parse(localStorage.getItem(ACC_KEY) || 'null') || {}; }catch(e){ return {}; } }
function accPut(o){ try{ if(o) localStorage.setItem(ACC_KEY, JSON.stringify(o)); else localStorage.removeItem(ACC_KEY); }catch(e){} }
/** Checks a pass on this device: resolves its details, or null. */
function accVerify(raw){
  var p = String(raw || '').split('.'), d, sig, o;
  if(p.length !== 3 || p[0] !== 'PESA1' || !LIC_PUBLIC_KEY || !pwSubtle()) return Promise.resolve(null);
  try{ d = licUnb64(p[1]); sig = licUnb64(p[2]); o = JSON.parse(new TextDecoder().decode(d)); }catch(e){ return Promise.resolve(null); }
  return crypto.subtle.importKey('jwk', LIC_PUBLIC_KEY, { name:'ECDSA', namedCurve:'P-256' }, false, ['verify'])
    .then(function(k){ return crypto.subtle.verify({ name:'ECDSA', hash:'SHA-256' }, k, sig, d); })
    .then(function(ok){ return ok && o && o.v === 1 && o.plan === 'access' && o.app === ACCESS_APP && /^(\d{4}-\d{2}-\d{2})?$/.test(o.exp || '') ? o : null; }, function(){ return null; });
}
function accEnd(o){ return o.exp ? new Date(o.exp + 'T23:59:59').getTime() : 0; }
/** The pass that is waiting to be used for a new business, or null. */
function accReady(){ return _accPass && (!_accPass.exp || accEnd(_accPass) >= licNow()) ? _accPass : null; }
/** Keeps the checked pass of the business that is open, next to its licence (see licRefresh and licStatus). */
function accRefresh(){
  var raw = String((State.settings && State.settings.accessPass) || '');
  if(!raw){ _accInfo = null; return Promise.resolve(); }
  if(_accInfo && _accInfo.raw === raw) return Promise.resolve();
  return accVerify(raw).then(function(o){ _accInfo = { raw:raw, payload:o }; });
}
/** What the pass says for licStatus: null when there is none, so the older rule counts. */
function accTrial(now){
  var raw = String((State.settings && State.settings.accessPass) || ''); if(!raw) return null;
  if(!_accInfo || _accInfo.raw !== raw) return { state:'checking' };
  var o = _accInfo.payload; if(!o) return null;
  if(!o.exp) return { state:'off' };   // access without an end date
  var end = accEnd(o); return now <= end ? { state:'trial', daysLeft:Math.max(1, Math.floor((end - now) / 86400000)), exp:o.exp } : { state:'expired', reason:'trial', exp:o.exp };
}
function accCall(action, body){
  return fetch(ACCESS_SERVER + '?a=' + action, { method:'POST', keepalive:true, headers:{ 'content-type':'text/plain' }, body:JSON.stringify(body) })
    .then(function(r){ return r.json().then(function(j){ j.http = r.status; return j; }); }).catch(function(){ return { http:0, error:'network' }; });
}
function accShown(){ var a = document.getElementById('authScreen'); return !State.company && a && a.querySelector('.regpage') && a.style.display !== 'none'; }
function accRedraw(){ if(accShown()) showAuthScreen('register'); }
/** Takes in a pass from the server. Resolves true when it is good. */
function accTake(pass, business){
  return accVerify(pass).then(function(o){
    if(!o) return false;
    var r = accGet(); r.pass = pass; r.status = 'approved'; r.business = business || r.business || ''; accPut(r); _accPass = o; clearTimeout(_accTimer);
    accRedraw(); toast(tr('You are approved. Welcome!')); return true;
  });
}
function accWaUrl(r){
  return 'https://wa.me/' + ACC_WA + '?text=' + encodeURIComponent('Hello Mula Pride, I would like access to ' + ACCESS_NAME + '.\n\nBusiness: ' + r.business + (typeof coNewName === 'function' ? '\nCountry: ' + coNewName() : '') + '\nName: ' + r.person + '\nRequest: ' + r.id + '\nI have read and accept the user agreement.\n\nFor Mula Pride to approve: ' + ACC_ADMIN + '#' + r.id);
}
function accSend(r){ return accCall('request', { id:r.id, secret:r.secret, app:ACCESS_APP, business:r.business, person:r.person, phone:r.phone, email:r.email, channel:r.channel, terms:'terms and privacy ' + PRIVACY_VERSION, lang:(State.settings && State.settings.language) || 'en' }); }
var ACC_WHY = { bad_email:'Check the email address.', bad_phone:'Check the phone number.', no_name:'Fill in your business name and your name.', too_many:'Too many requests today. Please message us on WhatsApp.' };
/** Asks the server whether the request is approved. While the page is open it asks again by itself. */
function accPoll(){
  clearTimeout(_accTimer); var r = accGet(); if(!accOn() || !r.id || r.status !== 'pending' || accReady()) return Promise.resolve();
  return (r.sent ? accCall('check', { id:r.id, secret:r.secret }) : accSend(r)).then(function(j){
    var c = accGet(); if(c.id !== r.id || c.status !== 'pending') return;
    _accNet = j.http !== 0; var n = document.getElementById('accNet'); if(n) n.hidden = _accNet;
    if(j.status === 'approved' && j.pass) return accTake(j.pass, j.business);
    if(!c.sent && j.http === 200){ c.sent = 1; accPut(c); }
    else if(!c.sent && ACC_WHY[j.error]){ c.status = 'draft'; accPut(c); _accLast = ACC_WHY[j.error]; accRedraw(); return; }
    else if(!c.sent && j.http === 409){ c.status = 'draft'; accPut(c); accRedraw(); return; }
    if(j.status === 'refused'){ c.status = 'refused'; accPut(c); accRedraw(); return; }
    if(c.sent && j.http === 404){ c.sent = 0; accPut(c); }   // the server does not know it any more: ask again
    clearTimeout(_accTimer); if(accShown() && !document.hidden) _accTimer = setTimeout(accPoll, Date.now() - (c.at || 0) < 900000 ? 6000 : 30000);
  });
}
/** The part of the sign up page that new visitors see until they are approved. */
function accHtml(){
  var r = accGet(), T = function(s){ return esc(tr(s)); }, h = '<div id="accBox">' + (typeof moveRegHtml === 'function' ? moveRegHtml() : '') + regSecHtml('shield', T(r.status === 'pending' ? 'Your request is with us' : 'Ask for access'));
  if(r.status === 'pending'){
    var wa = r.channel !== 'email';
    return h + '<div class="banner" style="display:block;" role="status"><b>' + esc(r.business) + '</b><div style="margin-top:4px;">' + T(wa ? 'Send us the WhatsApp message, so we can talk about the user agreement and your free trial.' : 'We have your request and will reply to your email about the user agreement and your free trial.') + '</div></div>' +
      '<div style="text-align:center;margin:14px 0;"><div style="font-size:12px;">' + T('Request number') + '</div><div style="font-family:monospace;font-size:24px;font-weight:800;letter-spacing:.12em;">' + esc(r.id) + '</div></div>' +
      '<div class="banner" id="accNet"' + (_accNet ? ' hidden' : '') + '>' + ICONS.warn + '<span>' + T('No internet. We check again when you are online.') + '</span></div>' +
      '<p style="text-align:center;font-size:14px;">' + T('As soon as we approve you, this page opens by itself. You can close it and come back later on this device.') + '</p>' +
      '<div class="actions" style="flex-direction:column;"><a class="btn ' + (wa ? 'btn-primary' : 'btn-ghost') + ' btn-block" id="accWaAgain" style="text-decoration:none;justify-content:center;" target="_blank" rel="noopener" href="' + esc(accWaUrl(r)) + '">' + T('Open WhatsApp') + '</a>' +
      '<button class="btn btn-ghost btn-block" id="accCheck" type="button">' + T('Check now') + '</button><button class="btn btn-ghost btn-block" id="accNew" type="button">' + T('Change my details') + '</button></div></div>';
  }
  if(r.status === 'refused') h += '<div class="banner">' + ICONS.warn + '<span>' + T('This request was not approved. Message us on WhatsApp if you think this is a mistake, or ask again.') + '</span></div>';
  h += '<div class="banner"><span class="bi">' + regIc('bulb') + '</span><span>' + T('Tell us about your business. We talk to you about the user agreement and the free trial, and then switch on your access.') + '</span></div>' +
    (typeof coSignupHtml === 'function' ? coSignupHtml() : '') +
    regF(T('Business name'), 'building', '<input id="accBiz" maxlength="80" autocomplete="organization" value="' + esc(r.business || '') + '">', false, true) +
    regF(T('Your name'), 'user', '<input id="accName" maxlength="80" autocomplete="name" value="' + esc(r.person || '') + '">', false, true) +
    '<div class="field-row">' + regF(T('WhatsApp number'), 'phone', '<input id="accPhone" type="tel" autocomplete="tel" placeholder="081 234 5678" value="' + esc(r.phone || '') + '">') +
      regF(T('Email'), 'mail', '<input id="accMail" type="email" autocomplete="email" placeholder="name@example.com" value="' + esc(r.email || '') + '">') + '</div>' +
    '<label for="accAgree" style="display:flex;gap:10px;align-items:center;margin:10px 0;cursor:pointer;"><input type="checkbox" id="accAgree" style="width:22px;height:22px;flex:none;"><span>' + T('I have read and accept the user agreement.') + '</span></label>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="accTerms" type="button">' + T('Read the user agreement') + '</button></div>' +
    '<div id="accErr" role="alert">' + (_accLast ? '<div class="banner">' + ICONS.warn + '<span>' + T(_accLast) + '</span></div>' : '') + '</div>' +
    '<div class="actions" style="flex-direction:column;"><button class="btn btn-primary btn-block" id="accWa" type="button">' + T('Ask on WhatsApp') + '</button><button class="btn btn-ghost btn-block" id="accEm" type="button">' + T('Ask by email') + '</button></div>' +
    '<p style="font-size:12px;text-align:center;">' + T('We keep these details to answer your request and look after your account. We do not sell or share them.') + '</p></div>';
  _accLast = ''; return h;
}
/** Connects the buttons. Returns true while the visitor still has to ask, so the sign up form is not there. */
function accWire(root){
  var box = root.querySelector('#accBox'); if(!box) return false;
  var $ = function(id){ return box.querySelector('#' + id); };
  if($('accCheck')){
    $('accCheck').addEventListener('click', function(){ var b = this; b.disabled = true; accPoll().then(function(){ if(document.body.contains(b)){ b.disabled = false; toast(tr(_accNet ? 'Not approved yet.' : 'No internet. We check again when you are online.')); } }); });
    $('accNew').addEventListener('click', function(){ var r = accGet(); accPut({ status:'draft', business:r.business, person:r.person, phone:r.phone, email:r.email }); clearTimeout(_accTimer); showAuthScreen('register'); });
    accPoll(); return true;
  }
  $('accTerms').addEventListener('click', function(){ openLegalDoc('terms'); });
  function ask(channel){
    var v = function(i){ return $(i).value.trim(); }, fail = function(m, f){ $('accErr').innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(tr(m)) + '</span></div>'; if(f) $(f).focus(); };
    var r = { business:v('accBiz'), person:v('accName'), phone:v('accPhone'), email:v('accMail') };
    if(!r.business || !r.person) return fail('Fill in your business name and your name.', r.business ? 'accName' : 'accBiz');
    if((channel === 'whatsapp' || r.phone) && r.phone.replace(/\D/g, '').length < 9) return fail(r.phone ? 'Check the phone number.' : 'Fill in your WhatsApp number.', 'accPhone');
    if((channel === 'email' || r.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return fail(r.email ? 'Check the email address.' : 'Fill in your email address.', 'accMail');
    if(!$('accAgree').checked) return fail('Read the user agreement and tick the box first.', 'accAgree');
    var u = new Uint8Array(40), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; crypto.getRandomValues(u);
    r.id = Array.prototype.map.call(u.slice(0, 8), function(x){ return A.charAt(x % 32); }).join(''); r.secret = Array.prototype.map.call(u.slice(8), function(x){ return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    r.channel = channel; r.status = 'pending'; r.at = Date.now(); accPut(r); _accNet = true;
    showAuthScreen('register');   // sends the request at once
    if(channel === 'whatsapp') openExternalUrl(accWaUrl(r));   // still inside the tap, so the browser does not block it
  }
  $('accWa').addEventListener('click', function(){ ask('whatsapp'); }); $('accEm').addEventListener('click', function(){ ask('email'); });
  return true;
}
/** When the business is registered its pass goes with its settings, and a next business has to ask again. */
function accUse(){ if(accOn() && _accPass) State.settings.accessPass = accGet().pass; }
function accDone(){ if(!accOn()) return; accPut(null); _accPass = null; }
/** At the start: a saved pass, an approval link (#open=...), and coming back from WhatsApp. */
function accInit(){
  if(!accOn()) return;
  var r = accGet(); if(r.pass) accVerify(r.pass).then(function(o){ _accPass = o; if(o) accRedraw(); });
  function link(){
    var m = /^#open=([a-f0-9]{64})$/.exec(location.hash); if(!m) return;
    try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
    if(accReady()) return;
    accCall('open', { token:m[1] }).then(function(j){
      if(j.pass) return accTake(j.pass, j.business);
      if(!accReady()) toast(tr(j.http ? 'This approval link was already used or has expired. Ask us for a new one.' : 'No internet. Open the approval link again when you are online.'));
    });
  }
  link(); window.addEventListener('hashchange', link);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden && accShown()) accPoll(); }); window.addEventListener('online', function(){ if(accShown()) accPoll(); });
}

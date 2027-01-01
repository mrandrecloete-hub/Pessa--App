/* ---- temporary logins sent by email ----
   The employee gets a username and a one time password (a PIN for cashiers). An approved business needs no setup: the mail
   service knows it by its access pass and writes the short email itself (see 'staff' in supabase/functions/_shared/mailhandler.mjs).
   Without a pass it goes through the email that is connected on this device.
   Only the hash is stored, it lasts 7 days, and it must be changed at the first sign in before anything opens. */
var TEMP_DAYS = 7, TEMP_TITLE = 'Your login for RoyalStay, by Mula Pride Technologies';   // the product first, then the maker (owner, 2027-01-01)
function randPick(set, n){ var a = new Uint32Array(n), o = ''; crypto.getRandomValues(a); for(var i = 0; i < n; i++) o += set.charAt(a[i] % set.length); return o; }
function tempSecret(role){
  if(role === 'cashier'){ var p; do{ p = randPick('0123456789', 4); }while(/^(\d)\1+$/.test(p) || p === '1234' || p === '4321'); return p; }
  return randPick('ABCDEFGHJKLMNPQRSTUVWXYZ', 3) + randPick('abcdefghijkmnpqrstuvwxyz', 4) + randPick('23456789', 3) + randPick('!#@%', 1);
}
function newUsername(name){
  var base = String(name || '').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'staff', u;
  do{ u = base + randPick('0123456789', 3); }while(State.users.some(function(x){ return x.username === u; }));
  return u;
}
function tempExpired(u){ return !!(u && u.mustChange && u.tempExpires && new Date(u.tempExpires) < new Date()); }
function tempShop(){ var co = State.company || {}; return co.tradingName || co.companyName || 'our lodge'; }
function tempLoginMessage(u, secret){   // kept short on purpose (owner, 2026-12-31). The same words as the mail service uses
  var what = u.role === 'cashier' ? 'PIN' : 'password';
  return 'Hi ' + u.name + ',\n\n' + TEMP_TITLE + ':\n\nBusiness: ' + tempShop() + '\nUsername: ' + u.username + '\nTemporary ' + what + ': ' + secret +
    '\n\n1. Open RoyalStay on the lodge\'s device.\n2. Tap "Sign in with a username".\n3. Choose your own ' + what + '.\n\nPlease do this within ' + TEMP_DAYS + ' days. After that the temporary ' + what + ' stops working and you must ask for a new one. Keep it private.';
}
function tempCanMail(){ return !!((State.settings && State.settings.accessPass) || emailSendCfg()); }
/** Sends the login. The access pass goes first; the connected email is only tried when the pass is not taken, never when the email may already have gone. */
async function tempMailSend(u, secret){
  var pass = String((State.settings && State.settings.accessPass) || ''), r = { ok:false, reason:'not_configured' };
  if(pass){
    r = await pmCall('staff', { pass:pass, to:u.email, name:u.name, username:u.username, secret:secret, pin:u.role === 'cashier' });
    if(r.ok || r.reason === 'network' || r.reason === 'unsure' || r.reason === 'bad_email') return r;
  }
  return emailSendCfg() ? emailSendNow(u.email, TEMP_TITLE, tempLoginMessage(u, secret)) : r;
}
async function sendTempLogin(u, secret){
  var r; try{ r = await tempMailSend(u, secret); }catch(e){ r = { ok:false, reason:'failed' }; }
  logAudit('other', 'security', u.id, (r.ok ? 'Temporary login emailed to ' : 'Temporary login email failed for ') + u.name + (r.ok ? '' : ' (' + r.reason + ')'));
  openTempResult(u, secret, r);
}
function openTempResult(u, secret, r){
  var why = { not_configured:'Email is not connected on this device.', bad_pass:'RoyalStay could not confirm this lodge for email.', daily_limit:'This device has reached its limit of emails for today.',
    shop_limit:'Your lodge has sent its logins for today.', service_full:'RoyalStay email has reached its limit for everyone for now.', network:'There is no internet connection.', bad_email:'Enter a valid email address', failed:'The email service did not accept the message.',
    unsure:'RoyalStay got no answer in time. The email may or may not have gone, so check before you send it again.' }[r.reason] || 'The email service did not accept the message.';
  var msg = tempLoginMessage(u, secret), row = function(l, v, id){ return '<div class="tillrow"><span class="l">' + tr(l) + '</span><span class="v" id="' + id + '" style="user-select:all;">' + esc(v) + '</span></div>'; };
  var html = '<div class="sheet-head"><h2>' + tr(r.ok ? 'Login sent' : 'Login not sent') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + (r.ok ? esc(tr('The username and temporary login were sent to') + ' ' + u.email + '. ' + tr('Ask them to check their spam folder too.'))
      : esc(tr(why)) + ' ' + tr('The account is saved. Send the login another way below, or try again.')) + '</div>' +
    '<div class="tillcard">' + row('Username', u.username, 'tlUser') + (r.ok ? '' : row(u.role === 'cashier' ? 'Temporary PIN' : 'Temporary password', secret, 'tlPass')) + '</div>' +
    (r.ok ? '' : '<div class="actions"><button class="btn btn-primary btn-block" id="tlRetry" type="button">' + tr('Try sending again') + '</button></div>' +
      '<div class="actions"><button class="btn btn-accent btn-block" id="tlWa" type="button">' + tr('Send on WhatsApp') + '</button><a class="btn btn-ghost btn-block" id="tlApp" style="text-decoration:none;justify-content:center;" href="mailto:' + encodeURIComponent(u.email).replace('%40', '@') + '?subject=' + encodeURIComponent(TEMP_TITLE) + '&body=' + encodeURIComponent(msg) + '">' + tr('Open my email app') + '</a></div>' +
      '<div class="actions"><button class="btn btn-ghost btn-block" id="tlCopy" type="button">' + tr('Copy message') + '</button></div>') +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="tlDone" type="button">' + tr('Done') + '</button></div>';
  closeModal(); var ov = openSheet(html, { center:true });
  ov.querySelector('#tlDone').addEventListener('click', function(){ closeModal(); openTeamSheet(); });
  var rt = ov.querySelector('#tlRetry'); if(rt) rt.addEventListener('click', function(){ rt.disabled = true; rt.textContent = tr('Sending…'); sendTempLogin(u, secret); });
  var wa = ov.querySelector('#tlWa'); if(wa) wa.addEventListener('click', function(){ openExternalUrl('https://wa.me/?text=' + encodeURIComponent(msg)); });
  var cp = ov.querySelector('#tlCopy'); if(cp) cp.addEventListener('click', function(){ try{ navigator.clipboard.writeText(msg).then(function(){ toast(tr('Message copied')); }); }catch(e){ toast(tr('Could not copy')); } });
}
function showTempChange(u){
  var authEl = document.getElementById('authScreen'); document.getElementById('app').style.display = 'none'; authEl.style.display = 'flex';
  if(authEl.querySelector('[data-temp="' + u.id + '"]')) return;   // already showing: keep what is being typed
  try{ closeModal(); }catch(e){}
  var isCash = u.role === 'cashier', co = State.company || {};
  var inp = function(id){ return '<input id="' + id + '" type="password" autocomplete="new-password"' + (isCash ? ' inputmode="numeric" maxlength="4"' : '') + '>'; };
  authEl.innerHTML = '<div class="authcard" data-temp="' + u.id + '"><div class="authbrand"><div class="brandmark"></div><h1>' + esc(co.tradingName || co.companyName || 'RoyalStay') + '</h1><p>' + tr(isCash ? 'Choose your own PIN' : 'Choose your own password') + '</p></div><div class="authbox">' +
    '<div class="banner" style="display:block;">' + tr('You signed in with a temporary login. Choose your own before you carry on.') + '</div>' +
    '<div class="field"><label>' + tr(isCash ? 'Choose a 4-digit PIN' : 'Choose a password') + '</label>' + inp('tcNew') + '</div>' +
    '<div class="field"><label>' + tr(isCash ? 'Confirm PIN' : 'Confirm password') + '</label>' + inp('tcNew2') + '</div><div id="tcErr"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="tcSave" type="button">' + tr('Save and continue') + '</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="tcOut" type="button">' + tr('Sign out') + '</button></div></div></div>';
  authEl.querySelector('#tcOut').addEventListener('click', function(){ State.session = null; clearSessionLocal(); showAuthScreen('login'); });
  authEl.querySelector('#tcSave').addEventListener('click', async function(){
    function fail(m){ authEl.querySelector('#tcErr').innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(m) + '</span></div>'; }
    var a = authEl.querySelector('#tcNew').value, b = authEl.querySelector('#tcNew2').value;
    if(isCash && !/^\d{4}$/.test(a)) return fail(tr('PIN must be exactly 4 digits.'));
    if(!isCash && pwProblem(a)) return fail(pwProblem(a));
    if(a !== b) return fail(tr('The two entries do not match.'));
    if(await pwCheck(a, u.passHash)) return fail(tr('Choose something different from the temporary one.'));
    var patch = { passHash:await pwHash(a), mustChange:false, tempExpires:'', joinedAt:new Date().toISOString() };
    refs.users.doc(u.id).update(patch); Object.assign(u, patch);
    logAudit('update', 'security', u.id, u.name + ' replaced their temporary login');
    authEl.innerHTML = ''; checkAuthAndRoute();
  });
}
/* ---- signing in with the username from the email ---- */
function loginByNameHtml(){
  return State.users.some(function(u){ return u.username && u.active !== false; }) ? '<div class="actions"><button class="btn btn-ghost btn-block" id="loginByName" type="button">' + tr('Sign in with a username') + '</button></div><div id="loginNameBox" style="margin-top:12px;"></div>' : '';
}
function wireLoginByName(root){
  var bn = root.querySelector('#loginByName'); if(bn) bn.addEventListener('click', function(){
    var box = root.querySelector('#loginNameBox'); root.querySelector('#loginUnlockBox').innerHTML = '';
    box.innerHTML = '<div class="field"><label>' + tr('Username') + '</label><input id="lnUser" autocapitalize="none" autocomplete="username"></div><div class="field"><label>' + tr('Password or PIN') + '</label><input id="lnPass" type="password" autocomplete="current-password"></div><div id="lnErr"></div><div class="actions"><button class="btn btn-primary btn-block" id="lnGo" type="button">' + tr('Sign in') + '</button></div>';
    box.querySelector('#lnUser').focus();
    function fail(m){ box.querySelector('#lnErr').innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(m) + '</span></div>'; }
    function go(){
      var name = box.querySelector('#lnUser').value.trim().toLowerCase(), val = box.querySelector('#lnPass').value; if(!name || !val) return;
      var u = State.users.find(function(x){ return x.username === name && x.active !== false && !x.pending; }), key = u ? u.id : 'username';
      var lock = authLockText(key); if(lock) return fail(lock);
      (u ? pwCheck(val, u.passHash) : Promise.resolve(false)).then(function(ok){
        if(!ok){ authFailed(key, u ? u.name : 'username sign in'); box.querySelector('#lnPass').value = ''; return fail(authLockText(key) || tr('The username or password is not right.')); }
        if(tempExpired(u)) return fail(tr('That temporary login has expired. Ask your employer for a new one.'));
        authOk(u.id); acctSeen(u, val); State.session = { userId:u.id, name:u.name, role:u.role }; _bioLockPending = false; saveSessionLocal(u.id); checkAuthAndRoute();
      });
    }
    box.querySelector('#lnGo').addEventListener('click', go);
    box.querySelector('#lnPass').addEventListener('keydown', function(e){ if(e.key === 'Enter') go(); });
  });
}
/* a person with a temporary login chooses their own before anything opens. true: the sign in screen is handled here */
function tempGate(){
  var u = State.users.find(function(x){ return x.id === State.session.userId; }); if(!u || !u.mustChange) return false;
  if(tempExpired(u)){ State.session = null; clearSessionLocal(); showAuthScreen('login'); toast(tr('That temporary login has expired. Ask your employer for a new one.')); }
  else showTempChange(u);
  return true;
}

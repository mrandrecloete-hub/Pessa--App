/* RoyalStay's copy of Pesa's log in from other devices. The service keeps the two apart: every call says app:'royalstay'. */
/* ============================== log in to the lodge from any device ==============================
   The owner turns it on once (email, emailed code, the RoyalStay password). After that the owner logs in on any device with email and password, and staff with the lodge email,
   their name and their own password. The password never leaves the device: PBKDF2 gives one half that proves who it is and one half that locks the lodge's connection
   (cloud address, key and sync code). The records themselves travel end to end encrypted through Sync as before. */
var ACCT_URL = 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/account';
var ACCT_DB_URL = 'https://trinqddnhirohnqotbax.supabase.co', ACCT_DB_KEY = 'sb_publishable_z5lV6ghhcgso7OiQAo0w8g_lPsYzbvA';   // public by design: the table only answers for the lodge whose hidden name the caller already knows
var ACCT_ITERS = 310000;
var ACCT_SAY = { bad_email:'Check the email address.', bad_code:'That code is not right, or it is too old. Ask for a new one.', code_limit:'Too many codes were asked for today. Try again tomorrow.', mail_failed:'The email could not be sent. Try again in a few minutes.', wrong:'The email, name or password is not right.', locked:'Too many wrong tries. Wait 15 minutes and try again.', too_many:'Too many tries today. Try again later.', in_use:'This email is already used by another lodge.', same_name:'Another person in the lodge already logs in with that name. Change one of the names first.', not_this_shop:'This device is not connected to the lodge that owns that log in.', not_ready:'Log in from other devices is not ready yet. Try again later.', bad_link:'This reset link is used or too old. Ask for a new one.', bad_key:'That recovery key is not the one for this lodge.' };
function acctSay(e){ return tr(ACCT_SAY[e] || (navigator.onLine === false ? 'There is no internet connection.' : 'Could not reach the RoyalStay server. Check the internet and try again.')); }
async function acctCall(action, body){
  var r, j = {};
  try{ r = await fetch(ACCT_URL + '?a=' + action, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ app:'royalstay' }, body)) }); }
  catch(e){ var n = new Error('network'); n.code = 'network'; throw n; }
  try{ j = await r.json(); }catch(e){}
  if(!r.ok){ var x = new Error(j.error || 'failed'); x.code = j.error || 'failed'; throw x; }
  return j;
}
function acctHex(u){ return Array.prototype.map.call(new Uint8Array(u), function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }
async function acctSha(t){ return acctHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))); }
function acctProof(code){ return acctSha('pesa-account-proof|' + code); }
function acctNameKey(v){ return String(v || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
async function acctKeys(password, salt, iters){
  var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  var bits = new Uint8Array(await crypto.subtle.deriveBits({ name:'PBKDF2', salt:salt, iterations:iters, hash:'SHA-256' }, base, 512));
  return { auth:acctHex(bits.slice(0, 32)), wrap:await crypto.subtle.importKey('raw', bits.slice(32), { name:'AES-GCM' }, false, ['encrypt', 'decrypt']) };
}
async function acctCred(password){
  var salt = crypto.getRandomValues(new Uint8Array(16)), k = await acctKeys(password, salt, ACCT_ITERS), iv = crypto.getRandomValues(new Uint8Array(12)), c = Sync.cfg();
  var ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv:iv }, k.wrap, new TextEncoder().encode(JSON.stringify({ url:c.url, key:c.key, code:c.code })));
  return { salt:pwB64(salt), iters:ACCT_ITERS, authKey:k.auth, vault:{ iv:pwB64(iv), c:pwB64(new Uint8Array(ct)) } };
}
async function acctOpen(k, vault){
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:pwUnB64(vault.iv) }, k.wrap, pwUnB64(vault.c))));
}
function acctOn(){ var a = State.settings.accountLogin; return a && a.on && a.email ? a : null; }
function acctSaveSettings(v){ State.settings.accountLogin = v; return refs.settings.set(State.settings); }

/* make sure the lodge's records travel to RoyalStay's server, locked. A lodge that already uses its own cloud project keeps it. */
async function acctEnsureSync(){
  if(!Sync.usable()) await Sync.enable(ACCT_DB_URL, ACCT_DB_KEY, Sync.cfg().code || Sync.genCode());
  for(var i = 0; i < 400; i++){ await Sync.syncNow(); if(!Sync.pendingCount()) return; if(Sync.lastError()) break; await new Promise(function(r){ setTimeout(r, 300); }); }
  var e = new Error('upload'); e.code = 'upload'; throw e;
}
async function acctTurnOn(owner, email, code, password, replace){
  await acctEnsureSync();
  var cred = await acctCred(password);
  await acctCall('create', Object.assign({ email:email, code:code, userId:owner.id, replace:!!replace, proof:await acctProof(Sync.cfg().code) }, cred));
  await acctSaveSettings({ on:true, email:email, mark:String(owner.passHash || '').slice(-16) });
  try{ localStorage.removeItem('pesa_acct_kept_' + WS.id); }catch(e){}
  Sync.syncNow();
}
async function acctSetStaff(u, password){
  var a = acctOn(); if(!a || !Sync.usable()){ var e = new Error('not_this_shop'); e.code = 'not_this_shop'; throw e; }
  var cred = await acctCred(password);
  await acctCall('staff', Object.assign({ email:a.email, name:u.name, userId:u.id, proof:await acctProof(Sync.cfg().code) }, cred));
}
/* after a right password on a connected device: staff get their log in by themselves; the owner is told when theirs is out of date */
function acctSeen(u, password){
  try{
    var a = acctOn(); if(!a || !u || !Sync.usable() || pwProblem(password)) return;
    if(u.role === 'owner'){ if(a.mark && a.mark !== String(u.passHash || '').slice(-16)) toast(tr('Your password changed. Turn on log in from other devices again in Settings, so the new one works everywhere.')); return; }
    if(u.mustChange) return;
    var mk = 'pesa_acct_me_' + WS.id + '_' + u.id;
    acctSha(a.email + '|' + acctNameKey(u.name) + '|' + password + '|' + Sync.cfg().code).then(function(h){
      var mark = h.slice(0, 24); if(localStorage.getItem(mk) === mark) return;
      return acctSetStaff(u, password).then(function(){ localStorage.setItem(mk, mark); });
    }).catch(function(){});
  }catch(e){}
}
/* people who were removed lose their log in from other devices */
async function acctPrune(){
  var a = acctOn(); if(!a || !Sync.usable() || !State.session || State.session.role !== 'owner' || !(State.ready && State.ready.users)) return;
  if(!State.users.some(function(u){ return u.role === 'owner' && u.active !== false; })) return;
  var ids = State.users.filter(function(u){ return u.active !== false && !u.pending; }).map(function(u){ return u.id; }).sort(), k = 'pesa_acct_kept_' + WS.id, now = ids.join(',');
  if(localStorage.getItem(k) === now) return;
  try{ await acctCall('keep', { email:a.email, userIds:ids, proof:await acctProof(Sync.cfg().code) }); localStorage.setItem(k, now); }catch(e){}
}
setInterval(function(){ if(!document.hidden && navigator.onLine !== false) acctPrune(); }, 20000);

/* ---- the new device ---- */
function acctWait(test, ms){
  return new Promise(function(res, rej){ var t0 = Date.now(); (function look(){ var v = test(); if(v) return res(v); if(Date.now() - t0 > ms) return rej(new Error('nothing')); setTimeout(look, 300); })(); });
}
function acctOtherWs(code){
  var all = {}; try{ all = JSON.parse(localStorage.getItem('pesa_sync_cfg_v1') || '{}') || {}; }catch(e){}
  return WS.list().filter(function(w){ return w.id !== WS.id && w.name && all[w.id] && all[w.id].on && all[w.id].code === code; })[0] || null;
}
async function acctConnect(c, userId, secret){
  var there = acctOtherWs(c.code);
  if(there){ try{ sessionStorage.setItem('pesa_autologin', JSON.stringify({ ws:there.id, userId:userId, secret:secret })); }catch(e){} switchBusiness(there.id); return null; }
  suppressAuthRoute = true;
  try{
    await Sync.join(c.url, c.key, c.code);
    await acctWait(function(){ if(!Sync.lastError() && State.company && State.users.length) return true; Sync.syncNow(); return false; }, 120000);
    return await acctWait(function(){ return State.users.find(function(x){ return x.active !== false && (userId ? x.id === userId : x.role === 'owner'); }); }, 30000);
  }catch(e){ Sync.disable(); suppressAuthRoute = false; throw e; }
}
function acctEnter(u){
  suppressAuthRoute = false;
  if(u){ State.session = { userId:u.id, name:u.name, role:u.role }; saveSessionLocal(u.id); logAudit('other', 'staff', u.id, 'Logged in on a new device'); }
  closeModal(); checkAuthAndRoute();
}
function acctBox(ov, ok, text){ var m = ov.querySelector('#alMsg'); if(m) m.innerHTML = '<div class="banner">' + (ok ? ICONS.check : ICONS.warn) + '<span>' + esc(text) + '</span></div>'; }
function openAccountLoginSheet(who){
  who = who === 'staff' ? 'staff' : 'owner';
  var tab = function(k, t){ return '<button type="button" class="btn ' + (who === k ? 'btn-primary' : 'btn-ghost') + '" data-alwho="' + k + '">' + tr(t) + '</button>'; };
  var html = '<div class="sheet-head"><h2>' + tr('Log in to my lodge') + '</h2></div>' +
    '<div class="actions">' + tab('owner', 'I am the owner') + tab('staff', 'I work there') + '</div><div style="height:10px;"></div>' +
    '<div class="field"><label for="alEmail">' + tr(who === 'owner' ? 'Your email' : 'Lodge owner email') + '</label><input id="alEmail" type="email" autocapitalize="none" autocomplete="username"></div>' +
    (who === 'staff' ? '<div class="field"><label for="alName">' + tr('Your name, as it is in the lodge') + '</label><input id="alName" autocomplete="name"></div>' : '') +
    '<div class="field"><label for="alPass">' + tr('Password') + '</label><input id="alPass" type="password" autocomplete="current-password"></div>' +
    '<div id="alMsg"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="alGo" type="button">' + tr('Log in') + '</button></div>' +
    (who === 'owner' ? '<div style="text-align:center;margin-top:12px;"><button class="btn btn-ghost" id="alLost" type="button">' + tr('I forgot my password') + '</button></div>' : '<div style="font-size:12.5px;color:var(--text-muted);text-align:center;margin-top:12px;">' + tr('Forgot it? Ask the owner to set a new one.') + '</div>');
  var ov = openSheet(html);
  ov.querySelectorAll('[data-alwho]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openAccountLoginSheet(b.getAttribute('data-alwho')); }); });
  var lost = ov.querySelector('#alLost'); if(lost) lost.addEventListener('click', function(){ closeModal(); openForgotSheet(ov.querySelector('#alEmail').value); });
  var go = ov.querySelector('#alGo');
  async function attempt(){
    var email = ov.querySelector('#alEmail').value.trim().toLowerCase(), n = ov.querySelector('#alName'), name = n ? acctNameKey(n.value) : '', pass = ov.querySelector('#alPass').value;
    if(!email || !pass || (who === 'staff' && !name)) return acctBox(ov, false, tr('Fill in every box.'));
    go.disabled = true; acctBox(ov, true, tr('Checking…'));
    try{
      var pre = await acctCall('prelogin', { email:email, name:name }), k = await acctKeys(pass, pwUnB64(pre.salt), pre.iters);
      var got = await acctCall('login', { email:email, name:name, authKey:k.auth }), c = await acctOpen(k, got.vault);
      acctBox(ov, true, tr('Fetching your lodge. Keep this page open, a big lodge can take a minute.'));
      var u = await acctConnect(c, got.userId, pass);
      if(u) acctEnter(u);
    }catch(e){ suppressAuthRoute = false; go.disabled = false; acctBox(ov, false, e.message === 'nothing' ? tr('Your log in is right, but the lodge could not be fetched. Check the internet and try again.') : acctSay(e.code)); }
  }
  go.addEventListener('click', attempt);
  ov.querySelector('#alPass').addEventListener('keydown', function(e){ if(e.key === 'Enter') attempt(); });
}
function openRecoveryKeySheet(){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Use your recovery key') + '</h2></div>' +
    '<div class="banner">' + tr('Type the recovery key you wrote down when you turned on log in from other devices. Then choose a new password.') + '</div>' +
    '<div class="field"><label for="alKey">' + tr('Recovery key') + '</label><input id="alKey" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" style="font-family:monospace;"></div>' +
    '<div class="field"><label for="alNew">' + tr('New password') + '</label><input id="alNew" type="password" autocomplete="new-password"></div>' +
    '<div id="alMsg"></div><div class="actions"><button class="btn btn-primary btn-block" id="alKeyGo" type="button">' + tr('Fetch my lodge') + '</button></div>');
  var go = ov.querySelector('#alKeyGo');
  go.addEventListener('click', async function(){
    var code = Sync.normCode(ov.querySelector('#alKey').value), pass = ov.querySelector('#alNew').value;
    if(code.length < 24) return acctBox(ov, false, tr('Type the whole recovery key.'));
    if(pwProblem(pass)) return acctBox(ov, false, pwProblem(pass));
    go.disabled = true; acctBox(ov, true, tr('Fetching your lodge. Keep this page open, a big lodge can take a minute.'));
    try{
      var u = await acctConnect({ url:ACCT_DB_URL, key:ACCT_DB_KEY, code:code }, '', pass);
      if(u){ var hash = await pwHash(pass); await refs.users.doc(u.id).update({ passHash:hash }); acctEnter(u); toast(tr('New password saved. Turn on log in from other devices again in Settings, so it works everywhere.')); }
    }catch(e){ go.disabled = false; acctBox(ov, false, tr('No lodge was found for that key, or the internet is off.')); }
  });
}

/* ---- forgot password: a link by email, then the recovery key and a new password ---- */
function openForgotSheet(email){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Forgot your password') + '</h2></div>' +
    '<div class="banner">' + tr('RoyalStay emails you a link. On that page you type your recovery key and choose a new password.') + '</div>' +
    '<div class="field"><label for="alEmail">' + tr('Your email') + '</label><input id="alEmail" type="email" autocapitalize="none" value="' + esc(String(email || '').trim()) + '"></div>' +
    '<div id="alMsg"></div><div class="actions"><button class="btn btn-primary btn-block" id="alLink" type="button">' + tr('Email me a reset link') + '</button></div>' +
    '<div style="text-align:center;"><button class="btn btn-ghost" id="alNoMail" type="button">' + tr('I cannot open my email') + '</button></div>');
  ov.querySelector('#alNoMail').addEventListener('click', function(){ closeModal(); openRecoveryKeySheet(); });
  ov.querySelector('#alLink').addEventListener('click', function(){
    var em = ov.querySelector('#alEmail').value.trim().toLowerCase(), btn = this; if(!em) return acctBox(ov, false, tr('Fill in every box.'));
    btn.disabled = true;
    acctCall('forgot', { email:em }).then(function(){ btn.disabled = false; acctBox(ov, true, tr('If this email has log in turned on, a link is on its way. Check the spam folder too.')); }, function(e){ btn.disabled = false; acctBox(ov, false, acctSay(e.code)); });
  });
}
async function acctNewPass(userId, hash){
  var u = State.users.find(function(x){ return x.id === userId; }) || State.users.find(function(x){ return x.role === 'owner' && x.active !== false; });
  if(!u) return null;
  await refs.users.doc(u.id).update({ passHash:hash, mustChange:false });
  var a = acctOn(); if(a) await acctSaveSettings({ on:true, email:a.email, mark:String(hash).slice(-16) });
  return u;
}
function openResetSheet(t){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Choose a new password') + '</h2></div>' +
    '<div class="banner">' + esc(tr('For') + ' ' + t.email + '. ' + tr('Type your recovery key and a new password.')) + '</div>' +
    '<div class="field"><label for="alKey">' + tr('Recovery key') + '</label><input id="alKey" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" style="font-family:monospace;"></div>' +
    '<div class="field"><label for="alNew">' + tr('New password') + '</label><input id="alNew" type="password" autocomplete="new-password"></div>' +
    '<div class="field"><label for="alNew2">' + tr('New password again') + '</label><input id="alNew2" type="password" autocomplete="new-password"></div>' +
    '<div id="alMsg"></div><div class="actions"><button class="btn btn-primary btn-block" id="alReset" type="button">' + tr('Save new password') + '</button></div>');
  var go = ov.querySelector('#alReset');
  go.addEventListener('click', async function(){
    var code = Sync.normCode(ov.querySelector('#alKey').value), pass = ov.querySelector('#alNew').value;
    if(code.length < 24) return acctBox(ov, false, tr('Type the whole recovery key.'));
    if(pwProblem(pass)) return acctBox(ov, false, pwProblem(pass));
    if(pass !== ov.querySelector('#alNew2').value) return acctBox(ov, false, tr('The two passwords are not the same.'));
    go.disabled = true; acctBox(ov, true, tr('Checking…'));
    try{
      var conn = { url:ACCT_DB_URL, key:ACCT_DB_KEY, code:code }, here = Sync.usable() && Sync.cfg().code === code;
      if(here) conn = { url:Sync.cfg().url, key:Sync.cfg().key, code:code };
      var salt = crypto.getRandomValues(new Uint8Array(16)), k = await acctKeys(pass, salt, ACCT_ITERS), iv = crypto.getRandomValues(new Uint8Array(12));
      var ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv:iv }, k.wrap, new TextEncoder().encode(JSON.stringify(conn)));
      var got = await acctCall('reset', { email:t.email, exp:t.exp, sig:t.sig, proof:await acctProof(code), salt:pwB64(salt), iters:ACCT_ITERS, authKey:k.auth, vault:{ iv:pwB64(iv), c:pwB64(new Uint8Array(ct)) } });
      try{ sessionStorage.removeItem('pesa_acct_reset'); }catch(e){}
      var hash = await pwHash(pass);
      if(here){ await acctNewPass(got.userId, hash); Sync.syncNow(); closeModal(); toast(tr('New password saved.')); return; }
      acctBox(ov, true, tr('Fetching your lodge. Keep this page open, a big lodge can take a minute.'));
      try{ sessionStorage.setItem('pesa_acct_newpass', JSON.stringify({ code:code, userId:got.userId, hash:hash })); }catch(e){}
      var u = await acctConnect(conn, got.userId, pass);
      if(u){ await acctNewPass(u.id, hash); try{ sessionStorage.removeItem('pesa_acct_newpass'); }catch(e){} acctEnter(u); toast(tr('New password saved.')); }
    }catch(e){ suppressAuthRoute = false; go.disabled = false; acctBox(ov, false, e.message === 'nothing' ? tr('Your new password is saved, but the lodge could not be fetched. Check the internet and log in.') : acctSay(e.code)); }
  });
}
function acctReadLink(){
  try{
    var m = /^#reset=(\d{10,16})\.([a-f0-9]{64})\.(.+)$/.exec(String(location.hash)); if(!m) return false;
    sessionStorage.setItem('pesa_acct_reset', JSON.stringify({ exp:Number(m[1]), sig:m[2], email:decodeURIComponent(m[3]).toLowerCase() }));
    history.replaceState(null, '', location.pathname + location.search); return true;
  }catch(e){ return false; }
}
/* opens the reset page once the records on this device are loaded, in its own place if another lodge is here */
function acctShowReset(){
  var t = null; try{ t = JSON.parse(sessionStorage.getItem('pesa_acct_reset') || 'null'); }catch(e){}
  if(!t) return;
  if(!(State.ready && State.ready.users)) return void setTimeout(acctShowReset, 300);
  var a = acctOn();
  if(State.company && !(a && a.email === t.email)) return startNewBusiness();
  openResetSheet(t);
}
acctReadLink();
setTimeout(acctShowReset, 900);
window.addEventListener('hashchange', function(){ if(acctReadLink()) acctShowReset(); });
/* a password reset that moved to this lodge's own place on the device */
setTimeout(function again(){
  var p = null; try{ p = JSON.parse(sessionStorage.getItem('pesa_acct_newpass') || 'null'); }catch(e){}
  if(!p || !Sync.usable() || Sync.cfg().code !== p.code) return;
  if(!(State.ready && State.ready.users)) return void setTimeout(again, 300);
  sessionStorage.removeItem('pesa_acct_newpass'); acctNewPass(p.userId, p.hash).then(function(){ Sync.syncNow(); });
}, 1200);

/* ---- the recovery key as a paper, or by email when the owner asks ---- */
async function acctKeyPdf(email){
  var Ctor = getJsPDF(); if(!Ctor) return toast(tr('The PDF tool is still loading. Try again in a moment.'));
  var doc = newPdfDoc(Ctor, { unit:'mm', format:'a4' }), y = 30;
  function line(t, size, bold, gap){ doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); var rows = doc.splitTextToSize(t, 170); doc.text(rows, 20, y); y += rows.length * size * 0.45 + gap; }
  line(tr('RoyalStay recovery key'), 20, true, 6);
  line((State.company && State.company.companyName) || '', 13, true, 3);
  line(email ? tr('Email') + ': ' + email : '', 12, false, 10);
  line(Sync.cfg().code, 18, true, 10);
  line(tr('You need this key if you forget your password. Keep this page somewhere safe. Anyone who has the key can open your lodge.'), 11, false, 0);
  if(await docPreview(doc, tr('Recovery key'))) doc.save('RoyalStay recovery key.pdf');
}

setTimeout(function(){ try{ if(sessionStorage.getItem('pesa_acct_login')){ sessionStorage.removeItem('pesa_acct_login'); if(!State.company) openAccountLoginSheet('owner'); } }catch(e){} }, 600);

/* ---- the owner's page ---- */
function acctSettingsHtml(){
  if(Store.mode() !== 'local' || !isOwner()) return '';
  var a = acctOn();
  return '<div class="section-title">' + tr('Log in from other devices') + '</div>' +
    '<div class="banner" style="display:block;">' + (a ? esc(tr('On. Log in on any device with') + ' ' + a.email) : tr('Off. Turn it on to open your lodge on another phone, tablet or computer with your email and password.')) + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" type="button" data-acct="open">' + tr(a ? 'Manage log ins' : 'Turn on') + '</button></div>' +
    (a ? '' : '<div class="actions"><button class="btn btn-ghost btn-block" type="button" data-reckey="1">' + tr('Show my recovery key') + '</button></div>');
}
async function openAccountOwnerSheet(replace){
  var me = State.users.find(function(x){ return State.session && x.id === State.session.userId; });
  if(!me || me.role !== 'owner') return toast(tr('Only the owner can do this.'));
  var a = acctOn(), email = (a && a.email) || me.email || (State.company && State.company.email) || '';
  var staff = State.users.filter(function(u){ return u.role !== 'owner' && u.active !== false && !u.pending; });
  var html = '<div class="sheet-head"><h2>' + tr('Log in from other devices') + '</h2></div>';
  if(a) html += '<div class="banner" style="display:block;">' + esc(tr('On. You log in on any device with') + ' ' + a.email + ' ' + tr('and your RoyalStay password.')) + '</div>' +
    '<div class="section-title">' + tr('Recovery key') + '</div><div class="banner" style="display:block;font-family:monospace;font-size:15px;">' + esc(Sync.cfg().code) + '</div>' +
    '<div style="font-size:12.5px;color:var(--text-muted);margin:-6px 0 12px;">' + tr('Write it down and keep it safe. It opens your lodge if you forget your password. Never give it to anyone.') + '</div>' +
    '<div class="actions"><button class="btn btn-primary" type="button" id="alPdf">' + tr('Save as PDF') + '</button><button class="btn btn-ghost" type="button" id="alKeyMail">' + tr('Email me the key') + '</button></div>' +
    '<div style="font-size:12.5px;color:var(--text-muted);margin:-4px 0 6px;">' + tr('An emailed key can be read by anyone who gets into your email, and the email service may keep a record of it. RoyalStay does not keep it.') + '</div><div id="alMsg"></div>' +
    '<div class="section-title">' + tr('Staff log ins') + '</div>' +
    (staff.length ? staff.map(function(u){ return '<div class="field" data-alrow="' + esc(u.id) + '" style="display:flex;align-items:center;gap:8px;justify-content:space-between;"><span><b>' + esc(u.name) + '</b><br><small data-alstate>' + tr('Checking…') + '</small></span><button type="button" class="btn btn-ghost" data-alset="' + esc(u.id) + '">' + tr('Set password') + '</button></div><div data-albox="' + esc(u.id) + '"></div>'; }).join('') : '<div class="banner">' + tr('No staff yet. Add them under Team first.') + '</div>') +
    '<div style="font-size:12.5px;color:var(--text-muted);margin:6px 0 14px;">' + tr('Staff log in with your email, their name and this password. Cashiers still use their PIN on the lodge’s own devices. A removed person loses their log in.') + '</div>' +
    '<details style="margin-bottom:10px;"><summary style="cursor:pointer;font-weight:700;">' + tr('Change the email or password, or turn it off') + '</summary><div class="actions"><button class="btn btn-ghost" type="button" id="alAgain">' + tr('Set up again') + '</button><button class="btn btn-ghost" type="button" id="alOff">' + tr('Turn off') + '</button></div></details>';
  if(!a || replace) html = '<div class="sheet-head"><h2>' + tr('Log in from other devices') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Your records are locked on this device and then kept on the RoyalStay server, so your other devices can fetch them. Bookings and sales still work without internet.') + '</div>' +
    '<div class="field"><label for="alEmail">' + tr('Your email') + '</label><input id="alEmail" type="email" autocapitalize="none" value="' + esc(email) + '"></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="alSend" type="button">' + tr('Email me a code') + '</button></div><div style="height:10px;"></div>' +
    '<div class="field"><label for="alCode">' + tr('Code from the email') + '</label><input id="alCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>' +
    '<div class="field"><label for="alPass">' + tr('Your RoyalStay password') + '</label><input id="alPass" type="password" autocomplete="current-password"></div>' +
    '<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0 6px;font-size:13.5px;"><input type="checkbox" id="alMailKey" checked style="width:auto;margin-top:3px;"><span>' + tr('Email me my recovery key to keep. Anyone who gets into this email could use it.') + '</span></label>' +
    '<div id="alMsg"></div><div class="actions"><button class="btn btn-primary btn-block" id="alOnGo" type="button">' + tr('Turn on') + '</button></div>';
  var ov = openSheet(html), q = function(s){ return ov.querySelector(s); };
  if(q('#alSend')){
    var useOther = false;
    q('#alSend').addEventListener('click', function(){
      var em = q('#alEmail').value.trim().toLowerCase(); this.disabled = true; var btn = this;
      acctCall('start', { email:em }).then(function(){ acctBox(ov, true, tr('Code sent. Check your email, also the spam folder.')); btn.disabled = false; }, function(e){ acctBox(ov, false, acctSay(e.code)); btn.disabled = false; });
    });
    q('#alOnGo').addEventListener('click', async function(){
      var btn = this, em = q('#alEmail').value.trim().toLowerCase(), code = q('#alCode').value.trim(), pass = q('#alPass').value;
      if(!em || !code || !pass) return acctBox(ov, false, tr('Fill in every box.'));
      btn.disabled = true;
      if(!(await pwCheck(pass, me.passHash))){ btn.disabled = false; return acctBox(ov, false, tr('Incorrect password.')); }
      if(pwProblem(pass)){ btn.disabled = false; return acctBox(ov, false, pwProblem(pass) + ' ' + tr('Change your password in your profile first.')); }
      acctBox(ov, true, tr('Copying your lodge. Keep this page open.'));
      var wantKey = q('#alMailKey').checked;
      try{
        await acctTurnOn(me, em, code, pass, useOther);
        var mailed = false;   // the log in is on either way; a failed email only means the owner saves the key by hand
        if(wantKey) try{ await acctCall('keymail', { email:em, key:Sync.cfg().code, proof:await acctProof(Sync.cfg().code) }); mailed = true; }catch(x){}
        closeModal(); openAccountOwnerSheet();
        toast(tr(mailed ? 'Log in from other devices is on. Your recovery key was emailed to you.' : wantKey ? 'Log in is on, but the key email was not sent. Save your recovery key now.' : 'Log in from other devices is on. Write down your recovery key.'));
      }
      catch(e){
        btn.disabled = false;
        if(e.code === 'in_use'){ useOther = true; return acctBox(ov, false, tr('This email already opens another lodge. Press Turn on again to use it for this lodge instead.')); }
        acctBox(ov, false, e.code === 'upload' ? tr('The lodge could not be copied') + ': ' + String(Sync.lastError() || '').slice(0, 140) : acctSay(e.code));
      }
    });
    return;
  }
  q('#alPdf').addEventListener('click', function(){ acctKeyPdf(a.email); });
  q('#alKeyMail').addEventListener('click', async function(){
    var btn = this; btn.disabled = true;
    try{ await acctCall('keymail', { email:a.email, key:Sync.cfg().code, proof:await acctProof(Sync.cfg().code) }); acctBox(ov, true, tr('Sent to') + ' ' + a.email); }
    catch(e){ btn.disabled = false; acctBox(ov, false, acctSay(e.code)); }
  });
  q('#alAgain').addEventListener('click', function(){ closeModal(); openAccountOwnerSheet(true); });
  q('#alOff').addEventListener('click', async function(){
    try{ await acctCall('off', { email:a.email, proof:await acctProof(Sync.cfg().code) }); await acctSaveSettings({ on:false, email:'' }); closeModal(); toast(tr('Log in from other devices is off.')); }
    catch(e){ toast(acctSay(e.code)); }
  });
  var have = {};
  function paint(){ ov.querySelectorAll('[data-alrow]').forEach(function(r){ r.querySelector('[data-alstate]').textContent = tr(have[r.getAttribute('data-alrow')] ? 'Can log in' : 'Not yet'); }); }
  acctProof(Sync.cfg().code).then(function(p){ return acctCall('list', { email:a.email, proof:p }); }).then(function(r){ r.userIds.forEach(function(i){ have[i] = 1; }); paint(); }, function(e){ ov.querySelectorAll('[data-alstate]').forEach(function(s){ s.textContent = acctSay(e.code); }); });
  ov.querySelectorAll('[data-alset]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.getAttribute('data-alset'), u = State.users.find(function(x){ return x.id === id; }), box = ov.querySelector('[data-albox="' + id + '"]');
    box.innerHTML = '<div class="field"><label>' + esc(tr('New password for') + ' ' + u.name) + '</label><input type="text" autocomplete="off" data-alpw></div><div data-alerr></div><div class="actions"><button type="button" class="btn btn-primary btn-block" data-alsave>' + tr('Save') + '</button></div>';
    var input = box.querySelector('[data-alpw]'), err = box.querySelector('[data-alerr]'); input.focus();
    function no(t){ err.innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(t) + '</span></div>'; }
    box.querySelector('[data-alsave]').addEventListener('click', async function(){
      var pass = input.value, btn = this; if(pwProblem(pass)) return no(pwProblem(pass));
      btn.disabled = true;
      try{
        await acctSetStaff(u, pass);
        if(u.role !== 'cashier') await refs.users.doc(u.id).update({ passHash:await pwHash(pass), mustChange:false });   // one password for that person, everywhere
        have[id] = 1; paint(); box.innerHTML = ''; toast(tr('Saved. Tell them the password yourself.')); Sync.syncNow();
      }catch(e){ btn.disabled = false; no(acctSay(e.code)); }
    });
  }); });
}
document.addEventListener('click', function(e){
  var t = e.target && e.target.closest ? e.target.closest('[data-acct="open"],[data-acctlogin]') : null; if(!t) return;
  if(t.hasAttribute('data-acctlogin')){
    if(State.company){ try{ sessionStorage.setItem('pesa_acct_login', '1'); }catch(x){} startNewBusiness(); }   // another lodge is on this device: this one gets its own place
    else openAccountLoginSheet('owner');
    return;
  }
  closeModal(); openAccountOwnerSheet();
});

/* ---- what the assistant says about using the lodge on another device ---- */
function acctAnswer(q){
  q = String(q || '').toLowerCase().replace(/[‘’´`]/g, "'");
  var dev = '(phones?|cell ?phones?|tablets?|computers?|laptops?|pcs?|devices?|foon|fone|selfoon|selfone|rekenaars?|skootrekenaar|toestel|toestelle|handys?|telefon|ger[aä]te?s?|rechner)';
  var key = /(recovery key|herstelsleutel|wiederherstellungsschl)/.test(q);
  var lost = new RegExp('(lost|stolen|stole|broken?|died|verloor|gesteel|gebreek|verloren|gestohlen|kaputt)').test(q) && new RegExp('\\b' + dev + '\\b').test(q);
  var other = new RegExp('\\b(another|other|second|two|2|new|different|own|more than one|ander|tweede|nuwe|twee|eie|ander\\w*|zweite\\w*|neue\\w*|eigene\\w*|zwei)\\b[ a-zäöü]{0,18}\\b' + dev + '\\b').test(q);
  var use = /\b(log|login|logs|logging|sign|use|using|open|work|works|get|move|connect|teken|aanteken|inteken|meld|gebruik|werk|oopmaak|kry|melde|anmelden|einloggen|nutzen|benutzen|[öo]ffnen|verwenden)\b/.test(q);
  if(/\b(price|sell|sold|stock|cost|buy|prys|verkoop|voorraad|preis|verkauf\w*|lager)\b/.test(q) || !(key || lost || other && use)) return null;
  var a = acctOn(), own = isOwner(), go = own ? { go:'devlogin', label:'Log in from other devices' } : {}, R = function(t, l){ return Object.assign({ text:t, lines:l }, go); };
  if(key) return R('The recovery key opens your lodge if you forget your password.', ['The owner finds it in Settings, under Log in from other devices, once that is on.', 'Save it as a PDF or write it down, and keep it somewhere safe.', 'Never give it to anyone. Whoever has it can open your lodge.']);
  if(lost) return R('It depends on whether log in from other devices was on before the phone was lost.', ['If it was on: open RoyalStay on the new device, tap Log in to my lodge and use the email and password of the lodge.', 'If the password is forgotten too, reset it on that page. You need your recovery key for that.', 'If it was off: your records were only on that phone. If you kept a backup file, restore it on the new device. Without one, the records cannot be brought back.']);
  if(!own) return R('The owner can give you your own log in.', ['Ask the owner to open Settings, then Log in from other devices, and to set a password for you.', 'On your own device, open RoyalStay, tap Log in to my lodge and use the email of the lodge, your name and that password.']);
  var staff = 'For staff, tap Set password next to their name on that same page. They log in with your email, their name and that password.';
  if(a) return R('Yes, and it is already on for this lodge.', ['On the other device, open RoyalStay, tap Log in to my lodge and use your email and your password.', staff, 'Both devices need internet to share changes. Without internet each one keeps working and catches up later.']);
  return R('Yes. You can open your lodge on another phone, tablet or computer. Turn it on once first.', ['1. On this device, open Settings, then Log in from other devices.', '2. Ask for a code by email, type it in with your password and tap Turn on. Keep the recovery key somewhere safe.', '3. On the other device, open RoyalStay, tap Log in to my lodge and use the same email and password.', staff]);
}

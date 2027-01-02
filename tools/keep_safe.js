/* ============================== keep the shop's records safe ==============================
   1. a message that stays on screen while the device cannot save, and no selling until it can (Persist calls saveGuardPaint)
   2. a page that says the records could not be opened, in place of the sign up page (Persist calls saveGuardBlocked)
   3. the owner's recovery key: one key for a forgotten password on this device, for log in from other devices and for erasing
   4. the dashboard card that stays until there is a recovery key and a second copy
   5. erasing a business needs the owner's password or recovery key, or 24 hours in which the owner can stop it
   Spec: keepsafe_t */
var _sgTrimmed = false;
function saveGuardPaint(kind){
  var bar = document.getElementById('saveGuard');
  window[kind ? 'addEventListener' : 'removeEventListener']('beforeunload', saveGuardLeave);
  if(!kind){ _sgTrimmed = false; if(bar){ bar.remove(); toast(tr('Everything is saved. You can sell again.'), 4000); var h0 = document.querySelector('[data-salehead]'); if(h0) h0.textContent = tr('Sale recorded'); } return; }
  if(kind === 'full' && !_sgTrimmed){ _sgTrimmed = true; saveGuardMakeRoom().then(function(){ Persist.flush(); }); }
  var head = document.querySelector('[data-salehead]'); if(head) head.textContent = tr('Sale not saved yet');
  if(bar && bar.getAttribute('data-kind') === kind) return;
  if(bar) bar.remove();
  bar = document.createElement('div'); bar.id = 'saveGuard'; bar.setAttribute('role', 'alert'); bar.setAttribute('data-kind', kind);
  bar.setAttribute('style', 'position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:2147482000;max-width:560px;margin:0 auto;background:#7A1712;color:#fff;border:1px solid #F2B8B5;border-radius:16px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.45);font:500 14px/1.45 var(--font-sans),system-ui,sans-serif;');
  var btn = 'flex:1;min-height:44px;border-radius:12px;border:1px solid #fff;font:700 14px/1.2 inherit;cursor:pointer;padding:8px 10px;';
  bar.innerHTML = '<div style="font-weight:800;font-size:15.5px;">' + esc(tr(kind === 'full' ? 'This device is full. New records are not saved yet.' : 'Pesa cannot save on this device right now.')) + '</div>' +
    '<div style="margin:4px 0 10px;">' + esc(tr('Do not close Pesa.')) + ' ' + esc(tr(kind === 'full' ? 'Delete photos, videos or apps you do not need, then tap Try again.' : 'Tap Try again. If it stays like this, save a copy first and then restart the device.')) + ' ' + esc(tr('Selling waits until saving works again.')) + '</div>' +
    '<div style="display:flex;gap:8px;"><button type="button" id="sgRetry" style="' + btn + 'background:#fff;color:#7A1712;">' + esc(tr('Try again')) + '</button>' +
    '<button type="button" id="sgCopy" style="' + btn + 'background:transparent;color:#fff;">' + esc(tr('Save a copy now')) + '</button></div>';
  document.body.appendChild(bar);
  bar.querySelector('#sgRetry').addEventListener('click', function(){
    var b = this; b.disabled = true;
    Persist.flush().then(function(){ b.disabled = false; if(Persist.stuck()) toast(tr('Still not saved. Free some space and try again.'), 4000); });
  });
  bar.querySelector('#sgCopy').addEventListener('click', function(){ if(!State.session || !isManagerOrOwner()){ toast(tr('Ask the owner or manager to do this.')); return; } btShareBackup(); });
}
/** True (and the message moves into view) when nothing may be sold because the device cannot save. */
function saveGuardStop(){
  if(!Persist.stuck()) return false;
  saveGuardPaint(Persist.stuck()); toast(tr('This sale was not made. Pesa cannot save on this device right now.'), 4000);
  return true;
}
/* Old automatic backups are Pesa's own copies: when the device is full the newest two of each business stay and the rest make room. */
function saveGuardMakeRoom(){
  return new Promise(function(res){
    var t = setTimeout(res, 4000), end = function(){ clearTimeout(t); res(); };
    try{
      var r = indexedDB.open('pesa_backups_v1', 1);
      r.onupgradeneeded = function(){ r.transaction.abort(); }; r.onerror = function(e){ e.preventDefault(); end(); };
      r.onsuccess = function(){
        var d = r.result, tx = d.transaction('snaps', 'readwrite'), st = tx.objectStore('snaps'), q = st.getAllKeys();
        q.onsuccess = function(){
          var by = {}; q.result.forEach(function(k){ var w = String(k).split('|'); (by[w[0]] = by[w[0]] || []).push({ k:k, at:Number(w[1]) || 0 }); });
          Object.keys(by).forEach(function(w){ by[w].sort(function(a, b){ return b.at - a.at; }).slice(2).forEach(function(x){ st.delete(x.k); }); });
        };
        tx.oncomplete = tx.onerror = tx.onabort = function(){ d.close(); end(); };
      };
    }catch(e){ end(); }
  });
}
/* asked when someone closes the app with unsaved records. Only attached while the device cannot save: a page that always has it can hang when it is reloaded */
function saveGuardLeave(e){ if(Persist.stuck() && Persist.pending()){ e.preventDefault(); e.returnValue = ''; } }

/* ---- the records are there but the browser will not open them ---- */
function saveGuardBlocked(){
  if(document.getElementById('dbBlocked')) return;
  var c = document.createElement('div'); c.id = 'dbBlocked'; c.setAttribute('role', 'alert');
  c.setAttribute('style', 'position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:24px;background:#063B2D;color:#fff;font:500 16px/1.5 var(--font-sans),system-ui,sans-serif;text-align:center;overflow:auto;');
  var btn = 'display:block;width:100%;border-radius:14px;padding:14px 22px;font:700 16px/1.2 inherit;cursor:pointer;margin-top:10px;';
  c.innerHTML = '<div style="max-width:400px;"><div style="font:700 24px/1.3 var(--font-sans),system-ui,sans-serif;margin-bottom:10px;">' + esc(tr('Your records could not be opened')) + '</div>' +
    '<div>' + esc(tr('Pesa did not delete anything, but the browser does not let Pesa read your records right now. This usually passes.')) + '</div>' +
    '<ol style="text-align:left;margin:14px 0 6px;padding-left:22px;"><li>' + esc(tr('Close Pesa completely and open it again.')) + '</li><li>' + esc(tr('If that does not help, restart the device and make sure it has free space.')) + '</li><li>' + esc(tr('Do not clear the browser data and do not remove the app. That would delete your records.')) + '</li></ol>' +
    '<button type="button" id="dbRetry" style="border:0;background:#E9C46A;color:#063B2D;' + btn + '">' + esc(tr('Try again')) + '</button>' +
    (hasDevWa() ? '<a target="_blank" rel="noopener" style="box-sizing:border-box;text-decoration:none;border:1px solid #fff;color:#fff;' + btn + '" href="' + esc(buildWhatsAppUrl(DEV_WHATSAPP, 'Hello, Pesa says my records could not be opened. Please help.')) + '">' + esc(tr('Ask for help on WhatsApp')) + '</a>' : '') + '</div>';
  document.body.appendChild(c);
  c.querySelector('#dbRetry').addEventListener('click', function(){ location.reload(); });
}

/* ---- protected storage: asked once by itself, so the browser does not clear Pesa to free space ---- */
var _ksAsked = false;
function keepStorage(){
  if(_ksAsked || !State.session) return; _ksAsked = true;
  try{
    if(!navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted().then(function(p){
      if(p) return;
      if(/Firefox/i.test(navigator.userAgent)){ if(!isOwner() || localStorage.getItem('pesa_persist_asked')) return; localStorage.setItem('pesa_persist_asked', '1'); }   // Firefox shows a question: the owner sees it once
      return navigator.storage.persist();
    }).catch(function(){});
  }catch(e){}
}

/* ---- the recovery key ----
   The same key as log in from other devices uses, so an owner only ever keeps one. It is made on this device and not sent anywhere. */
function recKey(){ var c = Sync.cfg().code; if(!c){ c = Sync.genCode(); Sync.saveCfg({ code:c }); } return c; }
function recMark(code){ return sha256Pure('pesa-key-kept|' + code).slice(0, 16); }
function recKept(){ var c = Sync.cfg().code; if(!c) return false; if(acctOn()) return true; try{ return localStorage.getItem('pesa_key_kept_' + WS.id) === recMark(c); }catch(e){ return false; } }
function recSetKept(){ try{ localStorage.setItem('pesa_key_kept_' + WS.id, recMark(recKey())); }catch(e){} }
function recFits(rid, typed){
  var n = Sync.normCode(typed), all = {}; if(n.length < 24) return false;
  try{ all = JSON.parse(localStorage.getItem('pesa_sync_cfg_v1') || '{}') || {}; }catch(e){}
  return !!(all[rid] && all[rid].code) && Sync.normCode(all[rid].code) === n;
}
function recOwners(rid){
  var us = rid === WS.id ? State.users : (function(){ var m = (Persist.data() || {})[(rid === 'default' ? '' : 'ws_' + rid + '__') + 'users'] || {}; return Object.keys(m).map(function(k){ return Object.assign({ id:k }, m[k]); }); })();
  return us.filter(function(u){ return u && u.role === 'owner' && u.active !== false; });
}
function openRecKeySheet(then){
  if(!isOwner()) return toast(tr('Only the owner can do this.'));
  var key = recKey(), done = function(){ closeModal(); if(typeof then === 'function') then(); else { try{ render(); }catch(e){} } };
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Your recovery key') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('If you forget your password, only this key lets you back in. Pesa does not keep it, so nobody can look it up for you.') + '</div>' +
    '<div class="banner" id="rkKey" style="display:block;font-family:monospace;font-size:17px;font-weight:700;text-align:center;letter-spacing:.03em;">' + esc(key) + '</div>' +
    '<div class="actions"><button class="btn btn-primary" type="button" id="rkPdf">' + tr('Save as PDF') + '</button><button class="btn btn-ghost" type="button" id="rkCopy">' + tr('Copy') + '</button></div>' +
    '<div style="font-size:12.5px;color:var(--text-muted);margin:0 0 8px;">' + tr('Keep it away from this device, for example on paper at home. Never give it to staff.') + '</div>' +
    '<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0 6px;font-size:14px;"><input type="checkbox" id="rkOk" style="width:auto;margin-top:3px;"><span>' + tr('I wrote it down or saved it somewhere safe') + '</span></label>' +
    '<div class="actions"><button class="btn btn-primary btn-block" type="button" id="rkDone" disabled>' + tr('Done') + '</button></div>' +
    '<div style="text-align:center;"><button class="btn btn-ghost" type="button" id="rkLater">' + tr('Later') + '</button></div>');
  ov.querySelector('#rkPdf').addEventListener('click', function(){ acctKeyPdf((State.company && State.company.email) || ''); });
  ov.querySelector('#rkCopy').addEventListener('click', function(){ var ok = function(){ toast(tr('Copied')); }, no = function(){ toast(tr('Could not copy. Write it down.')); }; try{ navigator.clipboard.writeText(key).then(ok, no); }catch(e){ no(); } });
  ov.querySelector('#rkOk').addEventListener('change', function(){ ov.querySelector('#rkDone').disabled = !this.checked; });
  ov.querySelector('#rkDone').addEventListener('click', function(){ if(!ov.querySelector('#rkOk').checked) return; recSetKept(); logAudit('other', 'staff', State.session.userId, 'Recovery key saved by the owner'); done(); });
  ov.querySelector('#rkLater').addEventListener('click', done);
}
/* a new shop: the key comes up once by itself, before the setup guide */
var _rkPrompted = false;
function recKeyPrompt(){
  try{
    if(_rkPrompted || !State.session || State.session.role !== 'owner' || Store.mode() !== 'local' || recKept()) return false;
    var mk = 'pesa_key_shown_' + WS.id; if(State.settings.setupHidden || localStorage.getItem(mk) || State.sales.length) return false;
    if(document.getElementById('modalRoot').innerHTML.trim() || (typeof POS !== 'undefined' && POS.open)) return false;
    _rkPrompted = true; localStorage.setItem(mk, '1'); openRecKeySheet(function(){ btMaybeSetupPrompt(); try{ render(); }catch(e){} });
    return true;
  }catch(e){ return false; }
}
/* the sign in page: forgotten password, with the key, on a device that holds the shop */
function openLocalKeySheet(){
  var own = recOwners(WS.id), lk = 'reckey:' + WS.id;
  if(!own.length) return toast(tr('No owner account was found on this device.'));
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Use your recovery key') + '</h2></div>' +
    '<div class="banner">' + tr('For the owner. Type the recovery key you saved, then choose a new password. Staff ask the owner.') + '</div>' +
    (own.length > 1 ? '<div class="field"><label for="lkWho">' + tr('Which account?') + '</label><select id="lkWho">' + own.map(function(u){ return '<option value="' + esc(u.id) + '">' + esc(u.name) + '</option>'; }).join('') + '</select></div>' : '') +
    '<div class="field"><label for="alKey">' + tr('Recovery key') + '</label><input id="alKey" autocapitalize="characters" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" style="font-family:monospace;"></div>' +
    '<div class="field"><label for="alNew">' + tr('New password') + '</label><input id="alNew" type="password" autocomplete="new-password"></div>' +
    '<div class="field"><label for="alNew2">' + tr('New password again') + '</label><input id="alNew2" type="password" autocomplete="new-password"></div>' +
    '<div id="alMsg"></div><div class="actions"><button class="btn btn-primary btn-block" id="lkGo" type="button">' + tr('Save new password') + '</button></div>');
  ov.querySelector('#lkGo').addEventListener('click', async function(){
    var btn = this, pass = ov.querySelector('#alNew').value, lt = authLockText(lk); if(lt) return acctBox(ov, false, lt);
    if(Sync.normCode(ov.querySelector('#alKey').value).length < 24) return acctBox(ov, false, tr('Type the whole recovery key.'));
    if(pwProblem(pass)) return acctBox(ov, false, pwProblem(pass));
    if(pass !== ov.querySelector('#alNew2').value) return acctBox(ov, false, tr('The two passwords are not the same.'));
    if(!recFits(WS.id, ov.querySelector('#alKey').value)){ authFailed(lk, 'recovery key'); return acctBox(ov, false, authLockText(lk) || tr('That recovery key is not right.')); }
    btn.disabled = true; authOk(lk);
    var sel = ov.querySelector('#lkWho'), id = sel ? sel.value : own[0].id;
    await refs.users.doc(id).update({ passHash:await pwHash(pass), mustChange:false }); authOk(id);
    logAudit('other', 'staff', id, 'Password reset with the recovery key'); await Persist.saved();
    closeModal(); showAuthScreen('login');
    toast(tr(acctOn() ? 'New password saved. Turn on log in from other devices again in Settings, so it works everywhere.' : 'Password changed, sign in with your new password.'), 5000);
  });
}

/* ---- the dashboard card: it stays until both are done, or comes back 3 days after Later ---- */
function keepSafeTodo(){
  if(Store.mode() !== 'local' || !State.session || !isOwner()) return null;
  var key = recKept(), copy = Sync.usable() || bkOutsideSafe().safe;
  return key && copy ? null : { key:key, copy:copy };
}
function bkBannerHtml(){
  var t = null; try{ t = keepSafeTodo(); }catch(e){} if(!t) return '';
  try{ if(Date.now() - (parseInt(localStorage.getItem('pesa_bk_later_' + WS.id) || '0', 10) || 0) < 3 * 86400000) return ''; }catch(e){}
  var row = function(ok, text, act, label){ return '<div style="display:flex;align-items:center;gap:10px;justify-content:space-between;margin-top:8px;"><span style="flex:1;min-width:0;">' + (ok ? '✓ ' : '') + tr(text) + '</span>' + (ok ? '' : '<button class="btn btn-primary" type="button" data-bksafe="' + act + '">' + tr(label) + '</button>') + '</div>'; };
  return '<div class="banner" id="bkSafeBanner" style="display:block;border-color:#D98E2B;"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;"><b>' + tr('Keep your shop safe') + '</b><button class="btn btn-ghost" type="button" data-bksafe="later">' + tr('Later') + '</button></div>' +
    (t.copy ? '' : '<div style="margin-top:4px;">' + tr('Your records are only on this device. If it is lost, broken or cleared, they are gone.') + '</div>') +
    row(t.copy, 'A second copy', 'copy', 'Set up') + row(t.key, 'Your recovery key', 'key', 'Save it') + '</div>';
}
function openSecondCopySheet(){
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Keep a second copy') + '</h2></div>' +
    '<div class="banner" style="display:block;"><b>' + tr('Log in from other devices') + '</b><br>' + tr('Best choice. A locked copy is kept on the Pesa server all the time, and you can open your shop on a new device with your email and password.') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" type="button" data-acct="open">' + tr('Turn on') + '</button></div>' +
    '<div class="banner" style="display:block;">' + tr('Or save a copy yourself: to a folder on a computer, or by WhatsApp, email or Drive. Pesa reminds you when it gets old.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" type="button" id="scSelf">' + tr('Save a copy myself') + '</button></div>');
  ov.querySelector('#scSelf').addEventListener('click', function(){ closeModal(); openBackupsSheet(); });
}

/* ---- erasing: the owner's password or recovery key, or 24 hours ---- */
var ERASE_WAIT_MS = 86400000, ERASE_WAIT_KEY = 'pesa_erase_wait_v1';
function eraseWaits(){ try{ return JSON.parse(localStorage.getItem(ERASE_WAIT_KEY) || '{}') || {}; }catch(e){ return {}; } }
function eraseWaitSet(rid, at){ var o = eraseWaits(); if(at) o[rid] = at; else delete o[rid]; try{ if(Object.keys(o).length) localStorage.setItem(ERASE_WAIT_KEY, JSON.stringify(o)); else localStorage.removeItem(ERASE_WAIT_KEY); }catch(e){} }
function eraseWaitDone(rid){ var at = Number(eraseWaits()[rid]) || 0; return !!at && Date.now() - at >= ERASE_WAIT_MS; }
/* rid '*' is the whole device: every business on it that has an owner */
function eraseRids(rid){ return (rid === '*' ? WS.list().map(function(w){ return w.id; }) : [rid]).filter(function(r){ return recOwners(r).length; }); }
async function eraseAllowed(rid, secret){
  var ids = eraseRids(rid); if(!ids.length || eraseWaitDone(rid)) return '';
  var lk = 'erase:' + rid, lt = authLockText(lk); if(lt) return lt;
  if(!secret) return tr('Type the owner password or the recovery key.');
  for(var i = 0; i < ids.length; i++){
    var ok = recFits(ids[i], secret), own = recOwners(ids[i]);
    for(var j = 0; j < own.length && !ok; j++) ok = !!own[j].passHash && await pwCheck(secret, own[j].passHash);
    if(!ok){
      if(i > 0) return tr('That opens only some of the businesses. Erase them one at a time.');
      authFailed(lk, 'erase'); return authLockText(lk) || tr('That is not the owner password or the recovery key.');
    }
  }
  authOk(lk); return '';
}
function eraseGateHtml(rid){
  if(!eraseRids(rid).length) return '';
  if(eraseWaitDone(rid)) return '<div class="banner" style="display:block;margin-top:10px;">' + tr('The 24 hours are over. You can erase now without the password.') + '</div>';
  var at = Number(eraseWaits()[rid]) || 0;
  return '<div class="field" style="margin-top:12px;"><label>' + tr('Owner password or recovery key') + '</label><input id="egPass" type="password" autocomplete="off"></div>' +
    (at ? '<div class="banner" style="display:block;">' + esc(tr('Without them you can erase from {0}. The owner can stop it by signing in.').replace('{0}', fmtDateTime(new Date(at + ERASE_WAIT_MS).toISOString()))) + '</div>'
        : '<div style="text-align:center;"><button class="btn btn-ghost" type="button" id="egWait">' + tr('I have neither. Let me erase after 24 hours') + '</button></div>');
}
/* wires the two erase sheets: word, password, waiting time. go(run) is called once everything is right */
function eraseGateWire(ov, rid, word, btn, run){
  var box = document.createElement('div'); btn.parentNode.parentNode.insertBefore(box, btn.parentNode);
  function say(t){ box.innerHTML = t ? '<div class="banner">' + ICONS.warn + '<span>' + esc(t) + '</span></div>' : ''; }
  var w = ov.querySelector('#egWait'), pass = ov.querySelector('#egPass');
  if(w) w.addEventListener('click', function(){ eraseWaitSet(rid, Date.now()); w.remove(); logAudit('other', 'security', rid, 'Erase without a password asked for, possible after 24 hours'); say(tr('Noted. Come back after 24 hours. If the owner signs in before then, it is stopped.')); });
  word.addEventListener('input', function(){ btn.disabled = String(word.value).trim().toUpperCase() !== 'ERASE'; });
  btn.addEventListener('click', async function(){
    if(String(word.value).trim().toUpperCase() !== 'ERASE') return;
    btn.disabled = true; say('');
    var no = await eraseAllowed(rid, pass ? pass.value : ''); if(no){ btn.disabled = false; return say(no); }
    btn.textContent = tr('Erasing…'); run();
  });
}
function eraseWaitHtml(){
  var o = eraseWaits(), at = Number(o[WS.id] || o['*']) || 0; if(!at || !recOwners(WS.id).length) return '';
  return '<div class="banner" id="eraseNote" style="display:block;border-color:#D98E2B;">' + ICONS.warn + ' ' + esc(tr('Someone asked to erase this business from this device. It is possible from {0}. Owner: sign in to stop it.').replace('{0}', fmtDateTime(new Date(at + ERASE_WAIT_MS).toISOString()))) + '</div>';
}
/* an owner who signs in stops it */
function eraseWaitStop(){
  if(!State.session || State.session.role !== 'owner') return;
  var o = eraseWaits(); if(!o[WS.id] && !o['*']) return;
  eraseWaitSet(WS.id, 0); eraseWaitSet('*', 0);
  logAudit('other', 'security', WS.id, 'The owner signed in and stopped an erase'); setTimeout(function(){ toast(tr('Someone asked to erase this business. You signed in, so it is stopped.'), 6000); }, 1200);
}
document.addEventListener('click', function(e){ if(e.target && e.target.closest && e.target.closest('[data-reckey]')) secReauth(tr('Show my recovery key'), function(){ closeModal(); openRecKeySheet(); }); });

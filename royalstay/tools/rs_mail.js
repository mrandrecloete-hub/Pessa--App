/* ---- RoyalStay email: documents go from the pesanamibia.com address, in the lodge's name, through the mail service (supabase/functions/mail).
   The lodge confirms its own email address once on each device that sends. The private token stays on that device; replies go to the lodge. ---- */
var PESA_MAIL_URL = 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/mail', _pmPending = '';
function pmKey(){ return 'royalstay_mail_v1_' + WS.id; }
function pmCfg(){ try{ var c = JSON.parse(localStorage.getItem(pmKey()) || 'null'); return c && /^[a-f0-9]{64}$/.test(c.token || '') && isEmail(c.email) ? c : null; }catch(e){ return null; } }
async function pmCall(action, body){
  var c = pmCfg(), h = { 'Content-Type':'application/json' }, ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function(){ ctl.abort(); }, 45000) : 0; if(c) h['x-pesa-token'] = c.token;
  try{
    var o = body ? { method:'POST', headers:h, body:JSON.stringify(Object.assign({ app:'royalstay' }, body)) } : {}; if(ctl) o.signal = ctl.signal;
    var r = await fetch(PESA_MAIL_URL + '?a=' + action, o), j = {}; try{ j = await r.json(); }catch(e){}
    if(r.ok) return Object.assign({ ok:true }, j);
    if(j.error === 'bad_token') try{ localStorage.removeItem(pmKey()); }catch(e){}
    return { ok:false, reason:j.error || 'mail_failed' };
  }catch(e){ return { ok:false, reason:ctl && ctl.signal.aborted ? 'unsure' : 'network' }; }
  finally{ clearTimeout(t); }
}
var _pmOn = { at:0, ready:false };
async function pmAvailable(){ if(Date.now() - _pmOn.at < 600000) return _pmOn.ready; var r = await pmCall('status'); if(r.ok) _pmOn = { at:Date.now(), ready:!!r.ready }; return !!(r.ok && r.ready); }
async function pmSend(to, subject, message, file, plain){
  var uri = file ? await fileToDataUrl(file) : '', b64 = uri.indexOf('base64,') > 0 ? uri.slice(uri.indexOf('base64,') + 7) : '';
  var r = await pmCall('send', { to:to, subject:subject, text:file && !b64 && plain ? plain : message, shop:(State.settings && State.settings.shopName) || '', pdf:b64, filename:file ? file.name : '' });
  return r.ok ? { ok:true, attached:!!r.attached, wanted:!!file, links:r.linksRemoved || 0 } : { ok:false, reason:r.reason };
}
function pmWhy(why){
  return ({
    shop_limit:'Your lodge has used its 20 emails for today, so it was not sent. Use Email with PDF or WhatsApp instead.', service_full:'RoyalStay email has reached its limit for everyone for now, so it was not sent. Use Email with PDF or WhatsApp instead.',
    code_limit:'Too many codes were asked for today. Try again tomorrow.', bad_email:'Enter a valid email address', bad_code:'That code is wrong or too old. Check it, or ask for a new one.',
    bad_token:'This device is no longer connected to RoyalStay email. Connect it again in Settings, Notifications and email.', blocked:'RoyalStay email is switched off for this address. Contact RoyalStay support.',
    pdf_too_big:'The PDF is too big to send.', bad_pdf:'The PDF could not be read, so nothing was sent.', not_ready:'RoyalStay email is not available yet.', network:'Could not reach RoyalStay email. Check your internet connection.',
    unsure:'RoyalStay got no answer in time. The email may or may not have gone, so check before you send it again.'
  })[why] || 'The email service did not take the email, so it was not sent. Try again later, or use Email with PDF.';
}
function pmSettingsHtml(){
  var c = pmCfg();
  return '<div id="pmBox"'+(c ? '' : ' style="display:none;"')+'><div class="section-title">'+tr('RoyalStay email')+'</div>' +
    '<div class="banner">'+(c ? ICONS.check : ICONS.info)+'<span>'+(c ? tr('This device sends documents in your lodge’s name from RoyalStay’s address. Replies go to')+' <b>'+esc(c.email)+'</b>.' : tr('Send booking confirmations, bills and receipts with the PDF attached, in your lodge’s name, from RoyalStay’s address. Replies come to you. No other account is needed.'))+' '+tr('Up to 20 emails a day for your lodge. The email passes through RoyalStay’s mail service, which does not keep a copy of it, and through Resend, the company that delivers it and keeps it for a time.')+'</span></div>' +
    (c ? '<div class="actions"><button class="btn btn-ghost" id="pmTest" type="button">'+tr('Send me a test')+'</button><button class="btn btn-ghost" id="pmOff" type="button">'+tr('Disconnect this device')+'</button></div>' :
      '<div class="field"><label>'+tr('Your lodge’s email address')+'</label><input id="pmEmail" type="email" autocomplete="email" placeholder="you@example.com" value="'+esc(_pmPending || (isEmail((State.settings||{}).email) ? State.settings.email : ''))+'"></div>' +
      '<div class="actions"><button class="btn btn-primary" id="pmStart" type="button">'+tr('Send me a code')+'</button></div>' +
      '<div id="pmStep2"'+(_pmPending ? '' : ' style="display:none;"')+'><div class="field"><label>'+tr('6-digit code from the email')+'</label><input id="pmCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="123456"></div>' +
      '<div class="actions"><button class="btn btn-primary" id="pmConfirm" type="button">'+tr('Confirm')+'</button></div></div>') +
    '<div id="pmMsg"></div></div>';
}
function wirePmSettings(ov, onDone){
  var box = ov.querySelector('#pmBox'); if(!box) return;
  var $ = function(s){ return box.querySelector(s); }, say = function(t, ok){ var m = $('#pmMsg'); if(m) m.innerHTML = '<div class="banner">'+(ok?ICONS.check:ICONS.warn)+'<span>'+esc(t)+'</span></div>'; };
  function again(t, ok){ var d = document.createElement('div'); d.innerHTML = pmSettingsHtml(); var n = d.firstChild; n.style.display = ''; box.replaceWith(n); wirePmSettings(ov); box = n; say(t, ok); }
  async function run(b, f){ b.disabled = true; say(tr('Sending…'), true); try{ await f(); }finally{ b.disabled = false; } }
  if(!pmCfg()) pmCall('status').then(function(r){ if(r.ok && r.ready) box.style.display = ''; });   // the option only shows once the service is switched on
  var st = $('#pmStart'), cf = $('#pmConfirm'), ts = $('#pmTest'), of = $('#pmOff');
  if(st) st.addEventListener('click', function(){ var e = $('#pmEmail').value.trim().toLowerCase(); if(!isEmail(e)) return say(tr('Enter a valid email address'), false);
    run(st, async function(){ var r = await pmCall('start', { email:e }); if(!r.ok) return say(tr(pmWhy(r.reason)), false); _pmPending = e; $('#pmStep2').style.display = ''; say(tr('A code is on its way to') + ' ' + e + '. ' + tr('Check spam too.'), true); $('#pmCode').focus(); }); });
  if(cf) cf.addEventListener('click', function(){ var c = $('#pmCode').value.trim(); if(!/^\d{6}$/.test(c)) return say(tr('Enter the 6-digit code from the email.'), false);
    run(cf, async function(){ var r = await pmCall('confirm', { email:_pmPending, code:c, shop:(State.settings && State.settings.shopName) || '' }); if(!r.ok) return say(tr(pmWhy(r.reason)), false);
      try{ localStorage.setItem(pmKey(), JSON.stringify({ token:r.token, email:r.email })); }catch(e){ return say(tr('This browser could not save the connection.'), false); }
      _pmPending = ''; logAudit('other', 'settings', null, 'RoyalStay email connected on this device, replies to ' + r.email); if(onDone) return onDone(); again(tr('Connected. Send now by email is ready to use.'), true); }); });
  if(ts) ts.addEventListener('click', function(){ run(ts, async function(){ var to = pmCfg(); if(!to) return; var r = await pmSend(to.email, tr('RoyalStay email is working'), tr('This is a test from RoyalStay. Your confirmations, bills and receipts will arrive like this, with the PDF attached.')); say(r.ok ? tr('Test email sent to') + ' ' + to.email + '.' : tr(pmWhy(r.reason)), r.ok); }); });
  if(of) of.addEventListener('click', function(){ run(of, async function(){ await pmCall('forget', {}); try{ localStorage.removeItem(pmKey()); }catch(e){} logAudit('other', 'settings', null, 'RoyalStay email disconnected on this device'); again(tr('Disconnected.'), true); }); });
}
function emailSendCfg(){ if(pmCfg()) return { pesa:true }; var c = emailAlertCfg(); return (c.service && c.key && c.template) ? c : null; }
function emailAttachOn(){ if(pmCfg()) return true; try{ return !!(JSON.parse(localStorage.getItem(EMAIL_ALERT_KEY) || '{}') || {}).attach; }catch(e){ return false; } }

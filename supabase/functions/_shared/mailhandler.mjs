// Pesa email: pure logic (no Deno, no network of its own) so it can be tested in Node. Used by supabase/functions/mail.
// A shop confirms its own email address with a code, gets a private token for that device, and can then send its documents from the Pesa address.
// Built so it can never be an open door for spam: a confirmed address first, one receiver per email, PDF only, no foreign web links, and limits counted in the database.
// Two apps use it. The app sends app:'royalstay' for RoyalStay; anything else is Pesa. Only these two names can ever appear.
// 'staff' sends a new employee their first login. The words are fixed here, and only a business that Mula Pride approved can use it (its access pass is compared with the saved one), so it needs no code first.
// deps: { ready, db, mail, sha256, pepper, ipHash, now, code, token, support }
export const LIMITS = { sendsPerShop:20, staffPerShop:20, codesPerEmail:4, codesPerIp:6, sendsPerIp:40, dayAll:90, daySends:80, monthAll:2900, pdf:3000000, text:6000, codeMinutes:15 };
const out = (status, body) => ({ status, body });
const err = (status, e) => out(status, { error:e });
export function cleanEmail(v){ const s = String(v || '').trim().toLowerCase(); return s.length <= 200 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : ''; }
export const oneLine = (v, n) => String(v || '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** The name the customer sees. No characters that could end the name and start another address. */
export const fromName = v => oneLine(v, 60).replace(/[<>"@,;:\\()[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'A shop';
/** Web links are taken out, except to Pesa's own address, so nobody can send a trap in Pesa's name. */
export function stripLinks(text){
  let n = 0;
  const t = String(text || '').replace(/\b(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s<>"']+/gi, m => { let h = ''; try{ const u = new URL(/^www\./i.test(m) ? 'https://' + m : m); if(u.protocol === 'https:' && !u.username && !u.password) h = u.hostname; }catch(e){} if(/^([a-z0-9-]+\.)?pesanamibia\.com$/.test(h)) return m; n++; return '[link left out]'; });
  return { text:t, removed:n };
}
function pdfOk(b64){
  if(typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return 'bad_pdf';
  if(b64.length * 3 / 4 > LIMITS.pdf) return 'pdf_too_big';
  return b64.slice(0, 6) === 'JVBERi' ? '' : 'bad_pdf';   // %PDF
}
export const safeName = raw => { const s = String(raw || 'document.pdf').replace(/[^\w.\- ]+/g, '_').replace(/\s+/g, ' ').trim().replace(/\.pdf$/i, '').slice(0, 76) || 'document'; return s + '.pdf'; };

/** The request number inside an access pass. It is only used to find the saved pass, which must then be exactly the same. */
export function passRef(raw){
  const p = String(raw || '').split('.'); if(p.length !== 3 || p[0] !== 'PESA1') return '';
  try{ const s = p[1].replace(/-/g, '+').replace(/_/g, '/'), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)))); return o.plan === 'access' && /^[A-HJ-NP-Z2-9]{8}$/.test(o.ref || '') ? o.ref : ''; }catch(e){ return ''; }
}

export async function handleMail(req, deps){
  const b = req.body && typeof req.body === 'object' ? req.body : {}, a = req.action, app = b.app === 'royalstay' ? 'RoyalStay' : 'Pesa';
  if(a === 'status') return out(200, { ready:!!deps.ready });
  if(req.method !== 'POST') return err(405, 'post_only');
  if(!deps.ready) return err(503, 'not_ready');
  const { db } = deps, codeHash = (email, code) => deps.sha256('pesa-mail-code:' + deps.pepper + ':' + email + ':' + code), whoOf = e => deps.sha256('pesa-mail-who:' + e);

  if(a === 'start'){
    const email = cleanEmail(b.email); if(!email) return err(400, 'bad_email');
    const s = await db.shop(email); if(s && s.blocked) return err(403, 'blocked');
    const t = await db.take(await whoOf(email), deps.ipHash || '', 'code', LIMITS.codesPerEmail, LIMITS.codesPerIp, LIMITS.dayAll, LIMITS.monthAll);
    if(t !== 'ok') return err(429, t === 'shop_limit' ? 'code_limit' : t);
    const code = deps.code();
    await db.putCode({ email, code_hash:await codeHash(email, code), exp:new Date(deps.now() + LIMITS.codeMinutes * 60000).toISOString(), tries:0 });
    try{ await deps.mail({ app, name:app, to:email, subject:'Your ' + app + ' email code: ' + code, text:'Your code is ' + code + '.\n\nType it in ' + app + ' to confirm that this email address belongs to your ' + (app === 'Pesa' ? 'shop' : 'lodge') + '. It works for ' + LIMITS.codeMinutes + ' minutes.\n\nIf you did not ask for this, ignore this email. Never give the code to anyone else.' }); }
    catch(e){ return err(502, 'mail_failed'); }
    return out(200, { ok:true });
  }
  if(a === 'confirm'){
    const email = cleanEmail(b.email), code = String(b.code || '').trim(); if(!email || !/^\d{6}$/.test(code)) return err(400, 'bad_code');
    const want = await db.tryCode(email); if(!want || want !== await codeHash(email, code)) return err(403, 'bad_code');
    const s = await db.shop(email); if(s && s.blocked) return err(403, 'blocked');
    await db.dropCode(email); await db.putShop(email, fromName(b.shop));
    const token = deps.token(); await db.putToken(await deps.sha256(token), email);
    return out(200, { ok:true, token, email });
  }
  if(a === 'staff'){
    const raw = String(b.pass || ''), ref = raw.length < 2000 ? passRef(raw) : '', row = ref ? await db.access(ref) : null;
    if(!row || row.status !== 'approved' || !row.pass || await deps.sha256(row.pass) !== await deps.sha256(raw)) return err(403, 'bad_pass');
    const to = cleanEmail(b.to); if(!to) return err(400, 'bad_email');
    const user = String(b.username || ''), secret = String(b.secret || ''), pin = b.pin === true; if(!/^[a-z0-9]{3,20}$/.test(user) || !(pin ? /^\d{4}$/ : /^[A-Za-z0-9!#@%]{8,20}$/).test(secret)) return err(400, 'empty');
    const label = row.app === 'royalstay' ? 'RoyalStay' : 'Pesa', shop = fromName(stripLinks(row.business).text), hello = fromName(stripLinks(oneLine(b.name, 60)).text.replace(/[^\p{L}\p{M}\s.'’-]/gu, ' ')).split(' ').slice(0, 4).join(' ');
    const t = await db.take(await whoOf('pass:' + ref), deps.ipHash || '', 'staff', LIMITS.staffPerShop, LIMITS.sendsPerIp, LIMITS.daySends, LIMITS.monthAll); if(t !== 'ok') return err(429, t);
    const what = pin ? 'PIN' : 'password', title = 'Your login for ' + label + ', by Mula Pride Technologies';
    try{ await deps.mail({ app:label, name:label + ' by Mula Pride Technologies', to, replyTo:cleanEmail(row.email) || deps.support, subject:title, attachments:[],
      text:'Hi ' + hello + ',\n\n' + title + ':\n\nBusiness: ' + shop + '\nUsername: ' + user + '\nTemporary ' + what + ': ' + secret + '\n\n1. Open ' + label + ' on the ' + (label === 'Pesa' ? 'shop' : 'lodge') + '\'s device.\n2. Tap "Sign in with a username".\n3. Choose your own ' + what + '.\n\nPlease do this within 7 days. After that the temporary ' + what + ' stops working and you must ask for a new one. Keep it private.\n\nNot expecting this email? Tell us: ' + deps.support }); }
    catch(e){ return err(502, 'mail_failed'); }
    return out(200, { ok:true });
  }
  // from here on the private token of the device is needed
  const tok = String((req.headers || {})['x-pesa-token'] || ''); if(!/^[a-f0-9]{64}$/.test(tok)) return err(401, 'bad_token');
  const th = await deps.sha256(tok), shop = await db.byToken(th); if(!shop) return err(401, 'bad_token');
  if(a === 'forget'){ await db.dropToken(th); return out(200, { ok:true }); }
  if(a !== 'send') return err(404, 'unknown');
  if(shop.blocked) return err(403, 'blocked');
  const to = cleanEmail(b.to), subject = stripLinks(oneLine(b.subject, 150)).text; if(!to) return err(400, 'bad_email');
  const body = stripLinks(String(b.text || '').replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, LIMITS.text)); if(!subject || !body.text.trim()) return err(400, 'empty');
  if(b.pdf){ const p = pdfOk(b.pdf); if(p) return err(p === 'pdf_too_big' ? 413 : 400, p); }
  const t = await db.take(await whoOf(shop.email), deps.ipHash || '', 'send', LIMITS.sendsPerShop, LIMITS.sendsPerIp, LIMITS.daySends, LIMITS.monthAll); if(t !== 'ok') return err(429, t);
  const name = fromName(b.shop || shop.shop);
  try{
    // Mail to the shop's own address comes from Pesa to the shop (owner, 2026-12-28); mail to anyone else carries the shop's name
    const own = to === shop.email;
    await deps.mail({ app, name:own ? app : name + ' via ' + app, to, replyTo:shop.email, subject, attachments:b.pdf ? [{ filename:safeName(b.filename), base64:b.pdf }] : [],
      text:body.text.trim() + '\n\n--\n' + (own ? 'Sent by ' + app + ' to ' + name + ' (' + shop.email + ').' : 'Sent by ' + name + ' (' + shop.email + ') with ' + app + '. Your reply goes to them.') + '\nNot expecting this email? Tell us: ' + deps.support });
  }catch(e){ return err(502, 'mail_failed'); }
  return out(200, { ok:true, attached:!!b.pdf, linksRemoved:body.removed });
}

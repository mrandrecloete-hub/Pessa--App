// Pesa log in from any device: pure logic (no Deno, no network of its own) so it can be tested in Node. Used by supabase/functions/account.
// The device turns the password into two keys. One proves who is logging in, the other locks the shop's connection and never leaves the device.
// Two apps use it. The app sends app:'royalstay' for RoyalStay; anything else is Pesa. Their log ins are kept apart, so one email address can have a shop in Pesa and a lodge in RoyalStay.
// deps: { ready, db, mail, sha256, pepper, ipHash, now, code }
const cleanEmail = v => { const s = String(v || '').trim().toLowerCase(); return s.length <= 200 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : ''; };
export const LIMITS = { codesPerEmail:4, codesPerIp:8, codesDay:40, loginsPerWho:40, loginsPerIp:80, loginsDay:5000, staff:60, codeMinutes:15, resetMinutes:30, resetsPerEmail:4, keyMails:2, iters:310000 };
const APPS = { Pesa:'https://app.pesanamibia.com/index.html', RoyalStay:'https://app.pesanamibia.com/royalstay/index.html' };
const out = (status, body) => ({ status, body });
const err = (status, e) => out(status, { error:e });
export const nameKey = v => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
const hex64 = v => /^[a-f0-9]{64}$/.test(String(v || ''));
function cred(b){
  const v = b.vault, iters = Number(b.iters);
  if(!/^[A-Za-z0-9+/]{22,44}={0,2}$/.test(String(b.salt || '')) || !(iters >= 100000 && iters <= 2000000) || !hex64(b.authKey)) return null;
  if(!v || typeof v.iv !== 'string' || typeof v.c !== 'string' || v.iv.length > 40 || v.c.length > 4000) return null;
  return { salt:b.salt, iters, vault:{ iv:v.iv, c:v.c } };
}

export async function handleAccount(req, deps){
  const b = req.body && typeof req.body === 'object' ? req.body : {}, a = req.action;
  if(a === 'status') return out(200, { ready:!!deps.ready });
  if(req.method !== 'POST') return err(405, 'post_only');
  if(!deps.ready) return err(503, 'not_ready');
  const { db } = deps, email = cleanEmail(b.email); if(!email) return err(400, 'bad_email');
  const app = b.app === 'royalstay' ? 'RoyalStay' : 'Pesa', place = app === 'Pesa' ? 'shop' : 'lodge';
  const acc = app === 'Pesa' ? email : 'royalstay:' + email;   // the name the log in is stored under; an email address never holds a colon
  const who = v => deps.sha256('pesa-account-who:' + v), authHash = k => deps.sha256('pesa-account-auth:' + deps.pepper + ':' + k);
  const codeHash = c => deps.sha256('pesa-account-code:' + deps.pepper + ':' + acc + ':' + c), proofHash = p => deps.sha256('pesa-account-proof:' + p);

  if(a === 'start'){
    if(!await db.take(await who(email), deps.ipHash || '', 'code', LIMITS.codesPerEmail, LIMITS.codesPerIp, LIMITS.codesDay)) return err(429, 'code_limit');
    const code = deps.code();
    await db.putCode({ email:acc, code_hash:await codeHash(code), exp:new Date(deps.now() + LIMITS.codeMinutes * 60000).toISOString(), tries:0 });
    try{ await deps.mail({ app, to:email, subject:'Your ' + app + ' log in code: ' + code, text:'Your code is ' + code + '.\n\nType it in ' + app + ' to turn on log in from other devices. It works for ' + LIMITS.codeMinutes + ' minutes.\n\nIf you did not ask for this, ignore this email. Never give the code to anyone else.' }); }
    catch(e){ return err(502, 'mail_failed'); }
    return out(200, { ok:true });
  }
  // the reset link is signed, short lived and dies by itself once the password changes. It does not open the shop: that still needs the recovery key.
  const resetSig = (exp, row) => deps.sha256('pesa-account-reset:' + deps.pepper + ':' + acc + ':' + exp + ':' + row.auth_hash);
  if(a === 'forgot'){
    if(!await db.take(await who(email), deps.ipHash || '', 'reset', LIMITS.resetsPerEmail, LIMITS.codesPerIp, LIMITS.codesDay)) return err(429, 'code_limit');
    const row = await db.get(acc, '');
    if(row){
      const exp = deps.now() + LIMITS.resetMinutes * 60000, link = APPS[app] + '#reset=' + exp + '.' + await resetSig(exp, row) + '.' + encodeURIComponent(email);
      try{ await deps.mail({ app, to:email, subject:'Reset your ' + app + ' password', text:'Open this link to choose a new password:\n\n' + link + '\n\nYou will need your recovery key. The link works for ' + LIMITS.resetMinutes + ' minutes.\n\nIf you did not ask for this, ignore this email. Your password stays as it is.' }); }
      catch(e){ return err(502, 'mail_failed'); }
    }
    return out(200, { ok:true });   // the same answer for an address that is not known
  }
  const name = nameKey(b.name);
  if(a === 'prelogin'){
    const r = await db.get(acc, name);
    if(r) return out(200, { salt:r.salt, iters:r.iters });
    // an unknown log in gets a steady made up answer, so nobody can find out who uses the app
    const h = await deps.sha256('pesa-account-fake:' + deps.pepper + ':' + acc + ':' + name);
    return out(200, { salt:btoa(String.fromCharCode(...h.slice(0, 32).match(/../g).map(x => parseInt(x, 16)))), iters:LIMITS.iters });
  }
  if(a === 'login'){
    if(!hex64(b.authKey)) return err(403, 'wrong');
    if(!await db.take(await who(acc + '|' + name), deps.ipHash || '', 'login', LIMITS.loginsPerWho, LIMITS.loginsPerIp, LIMITS.loginsDay)) return err(429, 'too_many');
    const r = await db.tryLogin(acc, name);
    if(!r){ return (await db.get(acc, name)) ? err(429, 'locked') : err(403, 'wrong'); }
    if(r.auth_hash !== await authHash(b.authKey)) return err(403, 'wrong');
    await db.clearFails(acc, name);
    return out(200, { ok:true, vault:r.vault, userId:r.user_id });
  }
  // from here on the caller must show it holds the shop's connection
  if(!hex64(b.proof)) return err(403, 'not_this_shop');
  const proof = await proofHash(b.proof), owner = await db.get(acc, '');
  if(a === 'reset'){
    const c = cred(b), exp = Number(b.exp); if(!c) return err(400, 'bad_request');
    if(!owner || !(exp > deps.now()) || String(b.sig || '') !== await resetSig(exp, owner)) return err(403, 'bad_link');
    if(owner.proof_hash !== proof) return err(403, 'bad_key');
    await db.put({ email:acc, name_key:'', salt:c.salt, iters:c.iters, auth_hash:await authHash(b.authKey), vault:c.vault, proof_hash:proof, user_id:owner.user_id, fails:0, locked_until:null });
    return out(200, { ok:true, userId:owner.user_id });
  }
  if(a === 'create'){
    const c = cred(b), code = String(b.code || '').trim(); if(!c) return err(400, 'bad_request');
    if(!/^\d{6}$/.test(code)) return err(403, 'bad_code');
    const want = await db.tryCode(acc); if(!want || want !== await codeHash(code)) return err(403, 'bad_code');
    if(owner && owner.proof_hash !== proof && !b.replace) return err(409, 'in_use');
    await db.dropCode(acc);
    if(owner && owner.proof_hash !== proof) await db.dropShop(acc);
    await db.put({ email:acc, name_key:'', salt:c.salt, iters:c.iters, auth_hash:await authHash(b.authKey), vault:c.vault, proof_hash:proof, user_id:String(b.userId || '').slice(0, 80), fails:0, locked_until:null });
    return out(200, { ok:true });
  }
  if(!owner || owner.proof_hash !== proof) return err(403, 'not_this_shop');
  if(a === 'keymail'){   // only when the owner asks: the key is emailed and not kept
    const key = String(b.key || '');
    if(!/^[A-Z0-9-]{20,40}$/.test(key) || await deps.sha256('pesa-account-proof|' + key) !== b.proof) return err(400, 'bad_request');
    if(!await db.take(await who(email), deps.ipHash || '', 'key', LIMITS.keyMails, LIMITS.codesPerIp, LIMITS.codesDay)) return err(429, 'too_many');
    try{ await deps.mail({ app, to:email, subject:'Your ' + app + ' recovery key', text:'Your recovery key is ' + key + '\n\nYou need it if you forget your password. Anyone who has this key can open your ' + place + ', so keep this email private. Never forward it.' }); }
    catch(e){ return err(502, 'mail_failed'); }
    return out(200, { ok:true });
  }
  if(a === 'staff'){
    const c = cred(b), userId = String(b.userId || '').slice(0, 80); if(!c || !name || !userId) return err(400, 'bad_request');
    const rows = await db.staff(acc);
    if(rows.some(r => r.name_key === name && r.user_id !== userId)) return err(409, 'same_name');
    if(!rows.some(r => r.user_id === userId) && rows.length >= LIMITS.staff) return err(429, 'too_many');
    for(const r of rows) if(r.user_id === userId && r.name_key !== name) await db.drop(acc, r.name_key);
    await db.put({ email:acc, name_key:name, salt:c.salt, iters:c.iters, auth_hash:await authHash(b.authKey), vault:c.vault, proof_hash:proof, user_id:userId, fails:0, locked_until:null });
    return out(200, { ok:true });
  }
  if(a === 'keep'){
    if(!Array.isArray(b.userIds)) return err(400, 'bad_request');
    const keep = new Set(b.userIds.map(String));
    for(const r of await db.staff(acc)) if(!keep.has(r.user_id)) await db.drop(acc, r.name_key);
    return out(200, { ok:true });
  }
  if(a === 'list') return out(200, { ok:true, userIds:(await db.staff(acc)).map(r => r.user_id) });
  if(a === 'off'){ await db.dropShop(acc); return out(200, { ok:true }); }
  return err(404, 'unknown');
}

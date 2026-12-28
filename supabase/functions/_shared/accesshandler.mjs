// Access requests: pure logic (no Deno, no network of its own) so it can be tested in Node. Used by supabase/functions/access.
// A new business asks for access in the app. Only the signed in owner of the product can approve. The app then collects a signed pass and opens by itself.
// deps: { db, sign, mail, sha256, ipHash, now, token, verifyAdmin, adminEmail, notify, admin }
export const LIMITS = { ipDay:6, allDay:80, waiting:300, mailsDay:40, openUses:3, openDays:14 };
export const APPS = { pesa:{ name:'Pesa Retail', url:'https://app.pesanamibia.com/index.html' }, royalstay:{ name:'RoyalStay', url:'https://app.pesanamibia.com/royalstay/index.html' }, hospitality:{ name:'Pesa Hospitality', url:'https://app.pesanamibia.com/hospitality/index.html' } };
const out = (status, body) => ({ status, body }), err = (s, e) => out(s, { error:e });
export const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export function cleanEmail(v){ const s = String(v || '').trim().toLowerCase(); return s.length <= 200 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : ''; }
/** Namibian numbers become 264..., others stay as typed with their country code. Empty when it is not a phone number. */
export function cleanPhone(v){ let d = String(v || '').replace(/[^\d+]/g, '').replace(/^\+|^00/, ''); if(/^0\d{8,9}$/.test(d)) d = '264' + d.slice(1); return /^[1-9]\d{8,14}$/.test(d) ? d : ''; }
const day = ms => new Date(ms + 2 * 3600e3).toISOString().slice(0, 10);   // Namibia's day
const view = r => { const o = Object.assign({}, r); ['secret_hash', 'ip_hash', 'pass', 'open_hash'].forEach(k => delete o[k]); return o; };

export async function handleAccess(req, deps){
  const a = req.action, b = req.body && typeof req.body === 'object' ? req.body : {}, { db } = deps;
  if(a === 'status') return out(200, { ready:true });
  if(req.method !== 'POST') return err(405, 'post_only');
  const secretOk = s => /^[a-f0-9]{64}$/.test(String(s || '')), idOk = s => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || ''));
  const hashOf = s => deps.sha256('pesa-access:' + s);

  if(a === 'request'){
    if(!idOk(b.id) || !secretOk(b.secret) || !APPS[b.app]) return err(400, 'bad_request');
    const h = await hashOf(b.secret), old = await db.get(b.id);
    if(old) return old.secret_hash === h ? out(200, { ok:true, status:old.status }) : err(409, 'taken');
    const row = { id:b.id, app:b.app, business:line(b.business, 80), person:line(b.person, 80), phone:cleanPhone(b.phone), email:cleanEmail(b.email), channel:b.channel === 'email' ? 'email' : 'whatsapp', terms:line(b.terms, 40), lang:/^(af|de)$/.test(b.lang) ? b.lang : 'en', secret_hash:h, ip_hash:deps.ipHash || '' };
    if(!row.business || !row.person) return err(400, 'no_name');
    if(!row.terms) return err(400, 'no_agreement');
    if(b.email && !row.email || row.channel === 'email' && !row.email) return err(400, 'bad_email');
    if(b.phone && !row.phone || row.channel === 'whatsapp' && !row.phone) return err(400, 'bad_phone');
    const t = await db.add(row, LIMITS); if(t !== 'ok') return err(t === 'exists' ? 409 : 429, t === 'exists' ? 'taken' : 'too_many');
    let mailed = false;
    if(row.channel === 'email' && deps.mail && deps.notify && await db.mailsToday() <= LIMITS.mailsDay) try{
      await deps.mail({ to:deps.notify, name:'Pesa access', replyTo:row.email, subject:'Access request: ' + row.business + ' (' + APPS[row.app].name + ')',
        text:row.person + ' asks for access to ' + APPS[row.app].name + '.\n\nBusiness: ' + row.business + '\nPhone: ' + (row.phone ? '+' + row.phone : 'not given') + '\nEmail: ' + row.email + '\nRequest: ' + row.id + '\nUser agreement: accepted (' + row.terms + ')\n\nReply to this email to talk to them first.\n\nWhen you agree, approve here (you must be signed in):\n' + deps.admin + '#' + row.id }); mailed = true;
    }catch(e){ console.error('notice failed'); }
    return out(200, { ok:true, status:'pending', mailed });
  }
  if(a === 'check'){
    if(!idOk(b.id) || !secretOk(b.secret)) return err(400, 'bad_request');
    const r = await db.get(b.id); if(!r || r.secret_hash !== await hashOf(b.secret)) return err(404, 'not_found');
    return out(200, r.status === 'approved' ? { status:r.status, pass:r.pass, business:r.business } : { status:r.status });
  }
  if(a === 'open'){
    if(!secretOk(b.token)) return err(400, 'bad_request');
    const r = await db.open(await hashOf(b.token), LIMITS.openUses); if(!r) return err(404, 'link_used');
    return out(200, { status:'approved', pass:r.pass, business:r.business, app:r.app });
  }

  if(['me', 'list', 'approve', 'refuse', 'link'].indexOf(a) < 0) return err(404, 'unknown');
  let who = ''; try{ who = req.token ? await deps.verifyAdmin(req.token) : ''; }catch(e){}
  if(!who || !deps.adminEmail || who.toLowerCase() !== deps.adminEmail.toLowerCase()) return err(401, 'not_allowed');
  if(a === 'me') return out(200, { ok:true });
  if(a === 'list') return out(200, { requests:(await db.list()).map(view) });
  const r = idOk(b.id) ? await db.get(b.id) : null; if(!r) return err(404, 'not_found');
  if(a === 'refuse'){ if(r.status === 'approved') return err(409, 'already_approved'); await db.update(r.id, { status:'refused', note:line(b.note, 300), decided_at:new Date(deps.now()).toISOString() }); return out(200, { ok:true }); }
  if(a === 'link' && r.status !== 'approved') return err(409, 'not_approved');
  if(a === 'approve' && r.status === 'approved') return err(409, 'already_approved');
  const token = deps.token(), patch = { open_hash:await hashOf(token), open_uses:0, open_until:new Date(deps.now() + LIMITS.openDays * 864e5).toISOString() }, link = APPS[r.app].url + '#open=' + token;
  let days = r.days, exp = r.exp || '';
  if(a === 'approve'){
    days = Number(b.days); if(!Number.isInteger(days) || days < 0 || days > 365) return err(400, 'bad_days');
    exp = days ? day(deps.now() + days * 864e5) : '';   // 0: no end date
    patch.pass = await deps.sign({ v:1, app:r.app, plan:'access', ref:r.id, exp, iat:day(deps.now()), shop:r.business.slice(0, 60) });
    Object.assign(patch, { status:'approved', days, exp, note:line(b.note, 300), decided_at:new Date(deps.now()).toISOString() });
  }
  await db.update(r.id, patch);
  let mailed = false;
  if(r.email && deps.mail) try{
    await deps.mail({ to:r.email, name:'Mula Pride Technologies', replyTo:deps.notify, subject:'Your access to ' + APPS[r.app].name + ' is approved',
      text:'Hello ' + r.person + ',\n\n' + r.business + ' can now use ' + APPS[r.app].name + '.' + (exp ? ' Your free trial runs until ' + exp + '.' : '') + '\n\nOpen this link on the device you will use:\n' + link + '\n\nIf the app is already waiting on your screen, it opens by itself. The link is for you only and works for ' + LIMITS.openDays + ' days.\n\nMula Pride Technologies CC\nWhatsApp +264 83 676 8512' }); mailed = true;
  }catch(e){ console.error('approval mail failed'); }
  return out(200, { ok:true, link, exp, days, mailed });
}

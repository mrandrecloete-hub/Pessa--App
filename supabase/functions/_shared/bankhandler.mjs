// Bank details on request: pure logic (no Deno, no network of its own) so it can be tested in Node. Used by supabase/functions/bank.
// The account is an encrypted secret on the server. A customer asks, the signed in owner of the product releases it, and only the device that asked can see it, for a limited time.
// deps: { db, details, mail, sha256, ipHash, now, verifyAdmin, adminEmail, notify, admin }
// the same three helpers as in accesshandler.mjs, so this function stands on its own
const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
function cleanEmail(v){ const s = String(v || '').trim().toLowerCase(); return s.length <= 200 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : ''; }
function cleanPhone(v){ let d = String(v || '').replace(/[^\d+]/g, '').replace(/^\+|^00/, ''); if(/^0\d{8,9}$/.test(d)) d = '264' + d.slice(1); return /^[1-9]\d{8,14}$/.test(d) ? d : ''; }
export const LIMITS = { ipDay:6, allDay:60, waiting:200, days:14 };
export const FROM = { pesa:'Pesa', royalstay:'RoyalStay', mula:'Mula Pride website' };
const out = (status, body) => ({ status, body }), err = (s, e) => out(s, { error:e });
const FIELDS = ['accountName', 'bankName', 'accountNumber', 'branchCode', 'accountType'];

export async function handleBank(req, deps){
  const a = req.action, b = req.body && typeof req.body === 'object' ? req.body : {}, { db } = deps;
  if(req.method !== 'POST') return err(405, 'post_only');
  const secretOk = s => /^[a-f0-9]{64}$/.test(String(s || '')), idOk = s => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || '')), hashOf = s => deps.sha256('mula-bank:' + s);

  if(a === 'ask'){
    if(!idOk(b.id) || !secretOk(b.secret) || !Object.hasOwn(FROM, String(b.app))) return err(400, 'bad_request');
    const h = await hashOf(b.secret), old = await db.get(b.id);
    if(old) return old.secret_hash === h ? out(200, { ok:true, status:old.status }) : err(409, 'taken');
    const row = { id:b.id, app:b.app, business:line(b.business, 80), person:line(b.person, 80), phone:cleanPhone(b.phone), email:cleanEmail(b.email), ref:line(b.ref, 24), secret_hash:h, ip_hash:deps.ipHash || '' };
    if(!row.business || !row.person) return err(400, 'no_name');
    if(b.email && !row.email) return err(400, 'bad_email');
    if(b.phone && !row.phone || !row.phone && !row.email) return err(400, 'bad_phone');
    const t = await db.add(row, LIMITS); if(t !== 'ok') return err(t === 'exists' ? 409 : 429, t === 'exists' ? 'taken' : 'too_many');
    if(deps.mail && deps.notify) try{
      await deps.mail({ to:deps.notify, name:'Mula Pride bank requests', replyTo:row.email, subject:'Bank details asked for: ' + row.business,
        text:row.person + ' asks for the bank details, from ' + FROM[row.app] + '.\n\nBusiness: ' + row.business + '\nPhone: ' + (row.phone ? '+' + row.phone : 'not given') + '\nEmail: ' + (row.email || 'not given') + '\nPayment reference: ' + (row.ref || 'none') + '\nRequest: ' + row.id + '\n\nOnly release them when you know this customer. Decide here (you must be signed in):\n' + deps.admin + '#bank-' + row.id });
    }catch(e){ console.error('notice failed'); }
    return out(200, { ok:true, status:'pending' });
  }
  if(a === 'see'){
    if(!idOk(b.id) || !secretOk(b.secret)) return err(400, 'bad_request');
    const r = await db.get(b.id); if(!r || r.secret_hash !== await hashOf(b.secret)) return err(404, 'not_found');
    if(r.status !== 'released') return out(200, { status:r.status });
    if(!(Date.parse(r.until) > deps.now())) return out(200, { status:'expired' });
    const d = await deps.details(), details = {}; FIELDS.forEach(k => { details[k] = line(d && d[k], 80); });
    if(!details.accountNumber) return err(503, 'not_ready');
    await db.update(r.id, { seen:(r.seen || 0) + 1, seen_at:new Date(deps.now()).toISOString() });
    return out(200, { status:'released', until:r.until, business:r.business, details });
  }

  if(['list', 'release', 'refuse', 'lock'].indexOf(a) < 0) return err(404, 'unknown');
  let who = ''; try{ who = req.token ? await deps.verifyAdmin(req.token) : ''; }catch(e){}
  if(!who || !deps.adminEmail || who.toLowerCase() !== deps.adminEmail.toLowerCase()) return err(401, 'not_allowed');
  if(a === 'list') return out(200, { requests:(await db.list()).map(r => { const o = Object.assign({}, r); delete o.secret_hash; delete o.ip_hash; return o; }) });
  const r = idOk(b.id) ? await db.get(b.id) : null; if(!r) return err(404, 'not_found');
  const at = new Date(deps.now()).toISOString();
  if(a === 'refuse'){ if(r.status !== 'pending') return err(409, 'already_decided'); await db.update(r.id, { status:'refused', decided_at:at }); return out(200, { ok:true, status:'refused' }); }
  if(a === 'lock'){ if(r.status !== 'released') return err(409, 'not_released'); await db.update(r.id, { status:'locked', until:null, decided_at:at }); return out(200, { ok:true, status:'locked' }); }
  const days = b.days === undefined ? LIMITS.days : Number(b.days); if(!Number.isInteger(days) || days < 1 || days > 60) return err(400, 'bad_days');
  const until = new Date(deps.now() + days * 864e5).toISOString(); await db.update(r.id, { status:'released', until, decided_at:at });
  let mailed = false;
  if(r.email && deps.mail) try{   // the account number is never put in an email
    await deps.mail({ to:r.email, name:'Mula Pride Technologies', replyTo:deps.notify, subject:'Our bank details are unlocked for you',
      text:'Hello ' + r.person + ',\n\nThe bank details of Mula Pride Technologies CC are now unlocked for ' + r.business + ' until ' + until.slice(0, 10) + '.\n\nOpen ' + (r.app === 'mula' ? 'our bank details page' : 'the Pay page in ' + FROM[r.app]) + ' on the same device where you asked. The account shows there.\n\nBeware of fake messages: if anyone gives you bank details that are different from the ones there, do not pay. Phone us first on +264 83 676 8512.\n\nMula Pride Technologies CC' }); mailed = true;
  }catch(e){ console.error('release mail failed'); }
  return out(200, { ok:true, status:'released', until, mailed });
}

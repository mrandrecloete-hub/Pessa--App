// An in memory stand in for the access function's database, used by the Node test and the browser test. It makes its own throwaway signing key.
import { createHash, webcrypto as wc } from 'node:crypto';
import { handleAccess } from '../supabase/functions/_shared/accesshandler.mjs';
export async function mkAccess(){
  const rows = new Map(), sent = [], kp = await wc.subtle.generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign', 'verify']), J = await wc.subtle.exportKey('jwk', kp.publicKey), pub = { kty:J.kty, crv:J.crv, x:J.x, y:J.y };
  let t = Date.now(), n = 0; const L = f => [...rows.values()].filter(r => t - r.at < 864e5).filter(f).length;
  const db = { get:async id => rows.has(id) ? { ...rows.get(id) } : null, list:async () => [...rows.values()].reverse(), update:async (id, p) => { Object.assign(rows.get(id), p); }, mailsToday:async () => L(r => r.channel === 'email'),
    add:async (p, m) => { if(rows.has(p.id)) return 'exists'; if(L(r => r.ip_hash === p.ip_hash) >= m.ipDay || L(() => true) >= m.allDay) return 'limit'; rows.set(p.id, { ...p, status:'pending', at:t, created_at:new Date(t).toISOString(), open_uses:0 }); return 'ok'; },
    open:async (h, max) => { const r = [...rows.values()].find(x => x.open_hash === h && x.status === 'approved' && x.open_uses < max && Date.parse(x.open_until) > t); if(!r) return null; r.open_uses++; return { ...r }; } };
  const u = x => Buffer.from(x).toString('base64url');
  const deps = { db, sha256:async s => createHash('sha256').update(s).digest('hex'), ipHash:'ip1', now:() => t, token:() => createHash('sha256').update('tok' + n++).digest('hex'), mail:async m => { sent.push(m); }, notify:'me@mula.na', admin:'https://x/approve.html', adminEmail:'Boss@mula.na', verifyAdmin:async k => k === 'good' ? 'boss@mula.na' : k === 'other' ? 'x@y.na' : '',
    sign:async p => { const d = Buffer.from(JSON.stringify(p)); return 'PESA1.' + u(d) + '.' + u(await wc.subtle.sign({ name:'ECDSA', hash:'SHA-256' }, kp.privateKey, d)); } };
  return { rows, sent, deps, pub, tick:ms => { t += ms; }, call:(action, body = {}, token = '', method = 'POST') => handleAccess({ method, action, body, token }, deps) };
}

// An in memory stand in for the bank function's database, for the Node test and the browser tests. The account in it is made up.
import { createHash } from 'node:crypto';
import { handleBank } from '../supabase/functions/_shared/bankhandler.mjs';
export function mkBank(){
  const rows = new Map(), sent = []; let t = Date.now(); const L = f => [...rows.values()].filter(r => t - Date.parse(r.created_at) < 864e5).filter(f).length;
  const db = { get:async id => rows.has(id) ? { ...rows.get(id) } : null, list:async () => [...rows.values()].reverse(), update:async (id, p) => { Object.assign(rows.get(id), p); },
    add:async (p, m) => { if(rows.has(p.id)) return 'exists'; if(L(r => r.ip_hash === p.ip_hash) >= m.ipDay || L(() => true) >= m.allDay) return 'limit'; rows.set(p.id, { ...p, status:'pending', until:null, seen:0, created_at:new Date(t).toISOString() }); return 'ok'; } };
  const deps = { db, details:async () => ({ accountName:'Test Company CC', bankName:'Test National Bank of Namibia (TNB)', accountNumber:'1234567890', branchCode:'123456', accountType:'Test Business Account', secretNote:'x' }), sha256:async s => createHash('sha256').update(s).digest('hex'), ipHash:'ip1', now:() => t, mail:async m => { sent.push(m); }, notify:'me@mula.na', admin:'https://x/licence_admin.html', adminEmail:'Boss@mula.na', verifyAdmin:async k => k === 'good' ? 'boss@mula.na' : k === 'other' ? 'x@y.na' : '' };
  return { rows, sent, deps, tick:ms => { t += ms; }, call:(action, body = {}, token = '', method = 'POST') => handleBank({ method, action, body, token }, deps) };
}

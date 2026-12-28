// An in memory stand in for the account function's database, used by the Node test and the browser test.
import { createHash } from 'node:crypto';
import { handleAccount } from '../supabase/functions/_shared/accounthandler.mjs';
export function mkAccount(o = {}){
  const rows = new Map(), codes = new Map(), log = [], sent = []; let t = 1800000000000; const k = (e, n) => e + '|' + n;
  const db = {
    get:async (e, n) => rows.has(k(e, n)) ? { ...rows.get(k(e, n)) } : null,
    put:async r => { rows.set(k(r.email, r.name_key), { ...r }); }, drop:async (e, n) => { rows.delete(k(e, n)); },
    dropShop:async e => { for(const [key, r] of rows) if(r.email === e) rows.delete(key); },
    staff:async e => [...rows.values()].filter(r => r.email === e && r.name_key).map(r => ({ name_key:r.name_key, user_id:r.user_id })),
    tryLogin:async (e, n) => { const r = rows.get(k(e, n)); if(!r) return null; if(r.locked_until && r.locked_until < t){ r.fails = 0; r.locked_until = null; } if(r.locked_until) return null; r.fails++; if(r.fails >= 8) r.locked_until = t + 15 * 60000; return { ...r }; },
    clearFails:async (e, n) => { const r = rows.get(k(e, n)); r.fails = 0; r.locked_until = null; },
    putCode:async r => { codes.set(r.email, { ...r }); }, dropCode:async e => { codes.delete(e); },
    tryCode:async e => { const c = codes.get(e); if(!c || c.tries >= 5 || Date.parse(c.exp) <= t) return null; c.tries++; return c.code_hash; },
    take:async (who, ip, kind, mw, mi, md) => { const same = log.filter(x => x.kind === kind); if(same.length >= md || same.filter(x => x.who === who).length >= mw || (ip && same.filter(x => x.ip === ip).length >= mi)) return false; log.push({ who, ip, kind }); return true; },
  };
  const deps = { ready:o.ready !== false, db, mail:async m => { sent.push(m); }, sha256:async s => createHash('sha256').update(s).digest('hex'), pepper:'p', ipHash:'ip1', now:() => t, code:() => '123456' };
  return { rows, codes, sent, deps, tick:ms => { t += ms; }, call:(action, body = {}, method = 'POST') => handleAccount({ method, action, body }, deps) };
}

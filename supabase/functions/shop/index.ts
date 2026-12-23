// Pesa Shop host. Deploy with:  supabase functions deploy shop --no-verify-jwt
// Secrets (supabase secrets set ...):  ADMIN_TOKEN  (optional)  REQUIRE_LICENCE=1 and LICENCE_PUBLIC_JWK  (when licence keys are switched on)
// Details: docs/provisioning/SHOP.md
// @ts-nocheck
import { handleShop } from '../_shared/shophandler.mjs';
import { verifyLicence } from '../_shared/sign.mjs';
import { newVapid, sendPush, pushHostOk } from '../_shared/webpush.mjs';

const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, x-admin-token, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const URL_ = Deno.env.get('SUPABASE_URL'), SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const T = URL_ + '/rest/v1/pesa_shops', TO = URL_ + '/rest/v1/pesa_orders', TC = URL_ + '/rest/v1/pesa_customers', TP = URL_ + '/rest/v1/pesa_push', TS = URL_ + '/rest/v1/pesa_push_state';
const j = async r => { if(!r.ok) throw new Error('db ' + r.status + ' ' + (await r.text()).slice(0, 120)); const t = await r.text(); return t ? JSON.parse(t) : null; };
const db = {
  get: async slug => (await fetch(T + '?slug=eq.' + encodeURIComponent(slug), { headers:H }).then(j))[0] || null,
  put: row => fetch(T + '?on_conflict=slug', { method:'POST', headers:Object.assign({ Prefer:'resolution=merge-duplicates,return=minimal' }, H), body:JSON.stringify(row) }).then(j),
  remove: slug => fetch(T + '?slug=eq.' + encodeURIComponent(slug), { method:'DELETE', headers:H }).then(j),
  list: () => fetch(T + '?select=slug,shop,phone,rows,published,disabled,ref,updated_at&order=updated_at.desc&limit=500', { headers:H }).then(j),
  newFromIpSince: async (ip, since) => (await fetch(T + '?select=slug&ip_hash=eq.' + encodeURIComponent(ip) + '&created_at=gte.' + encodeURIComponent(since), { headers:H }).then(j)).length,
  ordGet: async (slug, ref) => (await fetch(TO + '?slug=eq.' + encodeURIComponent(slug) + '&ref=eq.' + encodeURIComponent(ref), { headers:H }).then(j))[0] || null,
  ordPut: row => fetch(TO + '?on_conflict=slug,ref', { method:'POST', headers:Object.assign({ Prefer:'resolution=merge-duplicates,return=minimal' }, H), body:JSON.stringify(row) }).then(j),
  ordList: slug => fetch(TO + '?slug=eq.' + encodeURIComponent(slug) + '&order=created_at.desc&limit=100', { headers:H }).then(j),
  ordByPhone: (slug, phone) => fetch(TO + '?slug=eq.' + encodeURIComponent(slug) + '&phone=eq.' + encodeURIComponent(phone) + '&order=created_at.desc&limit=30', { headers:H }).then(j),
  ordRecent: async (slug, phone, since) => (await fetch(TO + '?select=ref&slug=eq.' + encodeURIComponent(slug) + '&phone=eq.' + encodeURIComponent(phone) + '&created_at=gte.' + encodeURIComponent(since), { headers:H }).then(j)).length,
  custGet: async (slug, phone) => (await fetch(TC + '?slug=eq.' + encodeURIComponent(slug) + '&phone=eq.' + encodeURIComponent(phone), { headers:H }).then(j))[0] || null,
  pushList: slug => fetch(TP + '?slug=eq.' + encodeURIComponent(slug) + '&limit=40', { headers:H }).then(j),
  pushPut: row => fetch(TP + '?on_conflict=slug,endpoint', { method:'POST', headers:Object.assign({ Prefer:'resolution=merge-duplicates,return=minimal' }, H), body:JSON.stringify(row) }).then(j),
  pushDel: (slug, ep) => fetch(TP + '?slug=eq.' + encodeURIComponent(slug) + '&endpoint=eq.' + encodeURIComponent(ep), { method:'DELETE', headers:H }).then(j),
  custPut: row => fetch(TC + '?on_conflict=slug,phone', { method:'POST', headers:Object.assign({ Prefer:'resolution=merge-duplicates,return=minimal' }, H), body:JSON.stringify(row) }).then(j),
};
const sha256 = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(x => x.toString(16).padStart(2, '0')).join('');
const PUB = (() => { try{ return JSON.parse(Deno.env.get('LICENCE_PUBLIC_JWK') || 'null'); }catch(e){ return null; } })();

/* the key pair is made once and kept in the database; two first calls at the same moment still end with the same pair */
const stGet = async k => (await fetch(TS + '?k=eq.' + encodeURIComponent(k), { headers:H }).then(j))[0] || null;
let VAP = null;
const vapid = async () => {
  if(VAP) return VAP;
  let r = await stGet('vapid');
  if(!r){ await fetch(TS + '?on_conflict=k', { method:'POST', headers:Object.assign({ Prefer:'resolution=ignore-duplicates,return=minimal' }, H), body:JSON.stringify({ k:'vapid', v:await newVapid() }) }).then(j); r = await stGet('vapid'); }
  return VAP = r.v;
};
/* order, refund and till alerts go to the owner's and managers' phones only; pick chooses the phones for a chat message */
const push = async (slug, msg, pick) => {
  const subs = (await db.pushList(slug)).filter(pick || (s => s.boss !== false)); if(!subs.length) return 0; const v = await vapid();
  const done = await Promise.all(subs.map(async s => { let x = 'fail'; try{ x = await sendPush(s, msg, v, Date.now(), 'https://pesanamibia.abrdns.com', (u, o) => fetch(u, Object.assign({ signal:AbortSignal.timeout(5000) }, o))); }catch(e){} if(x === 'gone') await db.pushDel(slug, s.endpoint).catch(() => {}); return x === 'ok' ? 1 : 0; }));
  return done.reduce((a, b) => a + b, 0);
};
/* at most 30 alerts and 300 chat messages an hour for each shop */
const pushAllow = async (slug, kind) => {
  const max = kind === 'chat' ? 300 : 30, k = (kind === 'chat' ? 'c:' : 'n:') + slug, h = new Date().toISOString().slice(0, 13), r = await stGet(k), n = r && r.v.h === h ? r.v.n : 0; if(n >= max) return false;
  await fetch(TS + '?on_conflict=k', { method:'POST', headers:Object.assign({ Prefer:'resolution=merge-duplicates,return=minimal' }, H), body:JSON.stringify({ k, v:{ h, n:n + 1 }, updated_at:new Date().toISOString() }) }).then(j); return true;
};

Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  const u = new URL(request.url); const action = u.searchParams.get('a') || '';
  let body = {}; if(request.method === 'POST'){ try{ body = await request.json(); }catch(e){ body = {}; } }
  const headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  const ip = (headers['x-forwarded-for'] || headers['cf-connecting-ip'] || '').split(',')[0].trim();
  let out;
  try{
    out = await handleShop({ method:request.method, action, query:Object.fromEntries(u.searchParams), headers, body }, {
      db, now:() => Date.now(), sha256, ipHash: ip ? await sha256('pesa-shop-ip:' + ip) : '', adminToken:Deno.env.get('ADMIN_TOKEN') || '', push, pushAllow, pushHostOk, pushKey: async () => (await vapid()).pub,
      requireLicence: Deno.env.get('REQUIRE_LICENCE') === '1', verifyLicence: key => PUB ? verifyLicence(PUB, key) : Promise.resolve(null),
    });
  }catch(e){ out = { status:500, body:{ error:'server_error' }, headers:{} }; console.error(e); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json' }, CORS, out.headers || {}) });
});

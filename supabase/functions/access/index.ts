// Access requests for Pesa and RoyalStay. Deploy in the Pesa Supabase project with JWT checking off (it checks the owner's sign in itself, see _shared/accesshandler.mjs).
// Table: docs/provisioning/11_access_requests.sql. Secrets: ADMIN_EMAIL (the licence admin), RESEND_API_KEY and MAIL_SHOP_FROM (as for mail). Optional: ACCESS_NOTIFY
// @ts-nocheck
import { handleAccess } from '../_shared/accesshandler.mjs';
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const env = k => (Deno.env.get(k) || '').trim(), URL_ = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY'), REST = URL_ + '/rest/v1/', KEY = env('RESEND_API_KEY'), FROM = env('MAIL_SHOP_FROM');
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const get = p => fetch(REST + p, { headers:H }).then(j), rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j), T = 'access_requests', q = encodeURIComponent;
const db = {
  get: id => get(T + '?id=eq.' + q(id)).then(r => r[0] || null), list: () => get(T + '?order=created_at.desc&limit=500'),
  add: (p, L) => rpc('access_request_add', { p, p_ip_day:L.ipDay, p_all_day:L.allDay, p_waiting:L.waiting }), open: (p_hash, p_max) => rpc('access_open', { p_hash, p_max }).then(r => (r && r[0]) || null),
  update: (id, row) => fetch(REST + T + '?id=eq.' + q(id), { method:'PATCH', headers:H, body:JSON.stringify(row) }).then(j),
  mailsToday: () => get(T + '?select=id&channel=eq.email&created_at=gt.' + q(new Date(Date.now() - 864e5).toISOString())).then(r => r.length),
};
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join(''), enc = t => new TextEncoder().encode(t);
const b64u = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc(t))));
// the same format as a licence key: PESA1.<payload>.<signature>. The private key stays in Vault and is only read here
const sign = async payload => {
  const k = (await get('licence_keys?status=eq.active&order=created_at.desc&limit=1'))[0]; if(!k) throw new Error('no key');
  const key = await crypto.subtle.importKey('jwk', JSON.parse(await rpc('licence_vault_get', { p_name:k.vault_name })), { name:'ECDSA', namedCurve:'P-256' }, false, ['sign']), data = enc(JSON.stringify(payload));
  return 'PESA1.' + b64u(data) + '.' + b64u(new Uint8Array(await crypto.subtle.sign({ name:'ECDSA', hash:'SHA-256' }, key, data)));
};
const mail = KEY && FROM ? async m => {
  const r = await fetch('https://api.resend.com/emails', { method:'POST', signal:AbortSignal.timeout(20000), headers:{ Authorization:'Bearer ' + KEY, 'Content-Type':'application/json' }, body:JSON.stringify({ from:'"' + m.name + '" <' + FROM + '>', to:[m.to], reply_to:m.replyTo || undefined, subject:m.subject, text:m.text }) });
  if(!r.ok){ console.error('mail refused', r.status); throw new Error('mail ' + r.status); }
} : null;
const verifyAdmin = async t => { const r = await fetch(URL_ + '/auth/v1/user', { headers:{ apikey:env('SUPABASE_ANON_KEY'), Authorization:'Bearer ' + t } }); if(!r.ok) return ''; const u = await r.json(); return u && u.email && u.email_confirmed_at ? u.email : ''; };
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  let out;
  try{
    const text = request.method === 'POST' ? await request.text() : ''; if(text.length > 8000) return new Response('{"error":"bad_request"}', { status:413, headers:CORS });
    let body = {}; try{ body = JSON.parse(text || '{}'); }catch(e){}
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    out = await handleAccess({ method:request.method, action:new URL(request.url).searchParams.get('a') || '', body, token:(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') },
      { db, sign, mail, sha256, ipHash:ip ? await sha256('pesa-access-ip:' + SRK + ip) : '', now:() => Date.now(), token:() => hex(crypto.getRandomValues(new Uint8Array(32))), verifyAdmin, adminEmail:env('ADMIN_EMAIL'), notify:env('ACCESS_NOTIFY') || ['mulapride', 'pesanamibia.com'].join('@'), admin:'https://app.pesanamibia.com/tools/approve.html' });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('server error', String(e && e.message || e).slice(0, 80)); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

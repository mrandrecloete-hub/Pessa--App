// Bank details on request. Deploy in the Pesa Supabase project with JWT checking off (it checks the owner's sign in itself, see _shared/bankhandler.mjs).
// Table and the Vault secret that holds the account: docs/provisioning/13_bank_requests.sql. Never put the account number in this file. Secrets: as for the access function.
// @ts-nocheck
import { handleBank } from '../_shared/bankhandler.mjs';
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const env = k => (Deno.env.get(k) || '').trim(), URL_ = env('SUPABASE_URL'), SRK = env('SUPABASE_SERVICE_ROLE_KEY'), REST = URL_ + '/rest/v1/', KEY = env('RESEND_API_KEY'), FROM = env('MAIL_SHOP_FROM');
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const get = p => fetch(REST + p, { headers:H }).then(j), rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j), T = 'bank_requests', q = encodeURIComponent;
const db = {
  get: id => get(T + '?id=eq.' + q(id)).then(r => r[0] || null), list: () => get(T + '?order=created_at.desc&limit=500'),
  add: (p, L) => rpc('bank_request_add', { p, p_ip_day:L.ipDay, p_all_day:L.allDay, p_waiting:L.waiting }),
  update: (id, row) => fetch(REST + T + '?id=eq.' + q(id), { method:'PATCH', headers:H, body:JSON.stringify(row) }).then(j),
};
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join(''), enc = t => new TextEncoder().encode(t);
const sha256 = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc(t))));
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
    out = await handleBank({ method:request.method, action:new URL(request.url).searchParams.get('a') || '', body, token:(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') },
      { db, mail, details:async () => JSON.parse(await rpc('licence_vault_get', { p_name:'mula_bank_details' }) || '{}'), sha256, ipHash:ip ? await sha256('mula-bank-ip:' + SRK + ip) : '', now:() => Date.now(), verifyAdmin, adminEmail:env('ADMIN_EMAIL'), notify:env('ACCESS_NOTIFY') || ['mulapride', 'pesanamibia.com'].join('@'), admin:'https://app.pesanamibia.com/tools/licence_admin.html' });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('server error', String(e && e.message || e).slice(0, 80)); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

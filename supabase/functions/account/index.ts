// Pesa log in from any device. Deploy in the Pesa Supabase project with JWT checking off (the function checks for itself, see _shared/accounthandler.mjs).
// Tables: docs/provisioning/10_pesa_account.sql. Secrets: RESEND_API_KEY and MAIL_SHOP_FROM, the same two as the mail function.
// @ts-nocheck
import { handleAccount } from '../_shared/accounthandler.mjs';
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', REST = Deno.env.get('SUPABASE_URL') + '/rest/v1/';
const KEY = Deno.env.get('RESEND_API_KEY') || '', FROM = (Deno.env.get('MAIL_SHOP_FROM') || '').trim();
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const q = encodeURIComponent;
const get = p => fetch(REST + p, { headers:H }).then(j);
const up = (table, key, row) => fetch(REST + table + '?on_conflict=' + key, { method:'POST', headers:Object.assign({}, H, { Prefer:'resolution=merge-duplicates,return=minimal' }), body:JSON.stringify(row) }).then(j);
const del = p => fetch(REST + p, { method:'DELETE', headers:H }).then(j);
const rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j);
const at = (e, n) => 'email=eq.' + q(e) + '&name_key=eq.' + q(n);
const db = {
  get: (e, n) => get('pesa_accounts?' + at(e, n)).then(r => r[0] || null),
  put: row => up('pesa_accounts', 'email,name_key', Object.assign({ updated_at:new Date().toISOString() }, row)),
  drop: (e, n) => del('pesa_accounts?' + at(e, n)), dropShop: e => del('pesa_accounts?email=eq.' + q(e)),
  staff: e => get('pesa_accounts?select=name_key,user_id&name_key=neq.&email=eq.' + q(e)),
  tryLogin: (p_email, p_name) => rpc('pesa_account_try', { p_email, p_name }).then(r => (r && r[0]) || null),
  clearFails: (e, n) => fetch(REST + 'pesa_accounts?' + at(e, n), { method:'PATCH', headers:H, body:JSON.stringify({ fails:0, locked_until:null }) }).then(j),
  putCode: row => up('pesa_account_codes', 'email', row), tryCode: e => rpc('pesa_account_code_try', { p_email:e }), dropCode: e => del('pesa_account_codes?email=eq.' + q(e)),
  take: (p_who, p_ip, p_kind, p_max_who, p_max_ip, p_max_day) => rpc('pesa_account_take', { p_who, p_ip, p_kind, p_max_who, p_max_ip, p_max_day }),
};
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const mail = async m => {
  const r = await fetch('https://api.resend.com/emails', { method:'POST', signal:AbortSignal.timeout(20000), headers:{ Authorization:'Bearer ' + KEY, 'Content-Type':'application/json' },
    body:JSON.stringify({ from:'"' + (m.app === 'RoyalStay' ? 'RoyalStay' : 'Pesa') + '" <' + (m.app === 'RoyalStay' ? 'royalstay@' + FROM.split('@')[1] : FROM) + '>', to:[m.to], subject:m.subject, text:m.text }) });
  if(!r.ok){ console.error('mail refused', r.status); throw new Error('mail ' + r.status); }
};
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  const u = new URL(request.url);
  let out;
  try{
    let body = {}; if(request.method === 'POST'){ if(Number(request.headers.get('content-length') || 0) > 20000) return new Response('{"error":"bad_request"}', { status:413, headers:CORS }); try{ body = await request.json(); }catch(e){ body = {}; } }
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    out = await handleAccount({ method:request.method, action:u.searchParams.get('a') || '', body }, { ready:!!(KEY && /^[^\s<>"]+@[^\s<>"]+$/.test(FROM)), db, mail, sha256, pepper:SRK, ipHash:ip ? await sha256('pesa-account-ip:' + SRK + ip) : '', now:() => Date.now(),
      code:() => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000) });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('server error', String(e && e.message || e).slice(0, 80)); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

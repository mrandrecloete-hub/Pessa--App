// Pesa email. Deploy in the same Supabase project as the licence server:  supabase functions deploy mail --no-verify-jwt
// (the function checks the shop itself, see _shared/mailhandler.mjs). Tables: docs/provisioning/09_pesa_mail.sql. Steps: docs/provisioning/MAIL.md
// Secrets: RESEND_API_KEY (shared with the licence server) and MAIL_SHOP_FROM, the sending address, for example invoices@pesanamibia.com. Optional: MAIL_REPLY_TO
// Until both secrets are set it answers "not ready" and Pesa hides the option.
// @ts-nocheck
import { handleMail } from '../_shared/mailhandler.mjs';
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, x-pesa-token, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', REST = Deno.env.get('SUPABASE_URL') + '/rest/v1/';
const KEY = Deno.env.get('RESEND_API_KEY') || '', FROM = (Deno.env.get('MAIL_SHOP_FROM') || '').trim();
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const q = encodeURIComponent;
const get = (p) => fetch(REST + p, { headers:H }).then(j);
const up = (table, key, row) => fetch(REST + table + '?on_conflict=' + key, { method:'POST', headers:Object.assign({}, H, { Prefer:'resolution=merge-duplicates,return=minimal' }), body:JSON.stringify(row) }).then(j);
const del = (p) => fetch(REST + p, { method:'DELETE', headers:H }).then(j);
const rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j);
const db = {
  shop: e => get('pesa_mail_shops?email=eq.' + q(e)).then(r => r[0] || null), putShop: (email, shop) => up('pesa_mail_shops', 'email', { email, shop }),
  putCode: row => up('pesa_mail_codes', 'email', row), tryCode: e => rpc('pesa_mail_try', { p_email:e }), dropCode: e => del('pesa_mail_codes?email=eq.' + q(e)),
  putToken: (token_hash, email) => up('pesa_mail_tokens', 'token_hash', { token_hash, email }), dropToken: h => del('pesa_mail_tokens?token_hash=eq.' + q(h)),
  byToken: h => get('pesa_mail_tokens?select=pesa_mail_shops(email,shop,blocked)&token_hash=eq.' + q(h)).then(r => (r[0] && r[0].pesa_mail_shops) || null),
  access: id => get('access_requests?select=app,status,pass,business,email&id=eq.' + q(id)).then(r => r[0] || null),
  take: (p_who, p_ip, p_kind, p_max_who, p_max_ip, p_max_day, p_max_month) => rpc('pesa_mail_take', { p_who, p_ip, p_kind, p_max_who, p_max_ip, p_max_day, p_max_month }),
};
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const fromOf = app => app === 'RoyalStay' ? 'royalstay@' + FROM.split('@')[1] : FROM;   // same confirmed domain, so Resend takes it without another setup
const mail = async m => {
  const r = await fetch('https://api.resend.com/emails', { method:'POST', signal:AbortSignal.timeout(20000), headers:{ Authorization:'Bearer ' + KEY, 'Content-Type':'application/json' },
    body:JSON.stringify({ from:'"' + m.name + '" <' + fromOf(m.app) + '>', to:[m.to], reply_to:m.replyTo || undefined, subject:m.subject, text:m.text, attachments:(m.attachments || []).map(a => ({ filename:a.filename, content:a.base64 })) }) });
  if(!r.ok){ console.error('mail refused', r.status); throw new Error('mail ' + r.status); }
};
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  const u = new URL(request.url), headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  let out;
  try{
    let body = {}; if(request.method === 'POST'){ if(Number(headers['content-length'] || 0) > 4300000) return new Response('{"error":"pdf_too_big"}', { status:413, headers:CORS }); try{ body = await request.json(); }catch(e){ body = {}; } }
    const ip = (headers['x-forwarded-for'] || '').split(',')[0].trim();
    out = await handleMail({ method:request.method, action:u.searchParams.get('a') || '', headers, body }, { ready:!!(KEY && /^[^\s<>"]+@[^\s<>"]+$/.test(FROM)), db, mail, sha256, pepper:SRK, ipHash:ip ? await sha256('pesa-mail-ip:' + SRK + ip) : '', now:() => Date.now(),
      code:() => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000), token:() => hex(crypto.getRandomValues(new Uint8Array(32))), support:Deno.env.get('MAIL_REPLY_TO') || ['mulapride', 'pesanamibia.com'].join('@') });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('server error', String(e && e.message || e).slice(0, 80)); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

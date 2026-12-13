// Pesa and RoyalStay licence server and admin API. Deploy with:  supabase functions deploy licence --no-verify-jwt
// (the function checks the owner itself on every admin call, see _shared/licadmin.mjs)
// Secrets (supabase secrets set ...):  RESEND_API_KEY  MAIL_FROM  ADMIN_EMAIL  ADMIN_PAGE_URL
// Supabase provides SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY by itself.
// Setup, in order: docs/provisioning/LICENCE_ADMIN.md. The private signing key is in Supabase Vault, never in a secret or a file.
// @ts-nocheck
import { handle } from '../_shared/licadmin.mjs';
import { make } from '../_shared/licdocs.mjs';
import { ASSETS } from '../_shared/assets.mjs';
import { jsPDF } from 'npm:jspdf@2.5.1';

const SELLER = { name:'Mula Pride Technologies CC', email:Deno.env.get('MAIL_REPLY_TO') || Deno.env.get('ADMIN_EMAIL') || '', whatsapp:Deno.env.get('SELLER_WHATSAPP') || '081 821 1692', place:'Windhoek, Namibia' };
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization, apikey', 'access-control-allow-methods':'GET, POST, OPTIONS' };
const URL_ = Deno.env.get('SUPABASE_URL'), SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), ANON = Deno.env.get('SUPABASE_ANON_KEY');
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const REST = URL_ + '/rest/v1/';
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };   // the body is not put in the error: it could hold a secret
const rows = (table, qs) => fetch(REST + table + (qs || ''), { headers:H }).then(j);
const T = 'licence_requests';
const db = {
  byRef: ref => rows(T, '?ref=eq.' + encodeURIComponent(ref)),
  byId: id => rows(T, '?id=eq.' + encodeURIComponent(id)).then(r => r[0] || null),
  insert: row => fetch(REST + T, { method:'POST', headers:Object.assign({ Prefer:'return=minimal' }, H), body:JSON.stringify(row) }).then(j),
  update: (id, patch) => fetch(REST + T + '?id=eq.' + encodeURIComponent(id), { method:'PATCH', headers:Object.assign({ Prefer:'return=minimal' }, H), body:JSON.stringify(patch) }).then(j),
  // atomic: changes the row only if it is still in one of these statuses, so two taps can never both win
  claim: (id, from, patch) => fetch(REST + T + '?id=eq.' + encodeURIComponent(id) + '&status=in.(' + from.map(encodeURIComponent).join(',') + ')', { method:'PATCH', headers:Object.assign({ Prefer:'return=representation' }, H), body:JSON.stringify(patch) }).then(j).then(r => (r && r[0]) || null),
  all: () => rows(T, '?order=created_at.desc&limit=5000'),
  keyCurrent: () => rows('licence_keys', '?status=eq.active&order=created_at.desc&limit=1').then(r => r[0] || null),
  keyInsert: row => fetch(REST + 'licence_keys', { method:'POST', headers:Object.assign({ Prefer:'return=minimal' }, H), body:JSON.stringify(row) }).then(j),
  keyRetire: id => fetch(REST + 'licence_keys?id=eq.' + encodeURIComponent(id), { method:'PATCH', headers:Object.assign({ Prefer:'return=minimal' }, H), body:JSON.stringify({ status:'replaced', replaced_at:new Date().toISOString() }) }).then(j),
};
// Supabase Vault, through three small SQL functions that only the service role may run (docs/provisioning/05_licence_admin.sql)
const rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j);
const vault = { put:(name, secret) => rpc('licence_vault_put', { p_name:name, p_secret:secret }), get:name => rpc('licence_vault_get', { p_name:name }), del:name => rpc('licence_vault_delete', { p_name:name }) };
const RESEND = Deno.env.get('RESEND_API_KEY'), FROM = Deno.env.get('MAIL_FROM');
const mail = (RESEND && FROM) ? async m => {
  const r = await fetch('https://api.resend.com/emails', { method:'POST', headers:{ Authorization:'Bearer ' + RESEND, 'Content-Type':'application/json' },
    body:JSON.stringify({ from:FROM, to:[m.to], subject:m.subject, text:m.text, attachments:(m.attachments || []).map(a => ({ filename:a.filename, content:a.base64 })) }) });
  if(!r.ok) throw new Error('mail ' + r.status);
} : null;
// who is signed in: ask Supabase Auth about the token. Only a confirmed email is accepted.
const verifyAdmin = async token => {
  const r = await fetch(URL_ + '/auth/v1/user', { headers:{ apikey:ANON, Authorization:'Bearer ' + token } });
  if(!r.ok) return '';
  const u = await r.json(); return (u && u.email && u.email_confirmed_at) ? u.email : '';
};

Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  const u = new URL(request.url); const action = u.searchParams.get('a') || '';
  let body = {}; if(request.method === 'POST'){ try{ body = await request.json(); }catch(e){ body = {}; } }
  const headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  let out;
  try{
    out = await handle({ method:request.method, action, query:Object.fromEntries(u.searchParams), headers, body }, {
      db, vault, mail, now:() => Date.now(), genId:() => crypto.randomUUID(), makeDocs:() => make(jsPDF, ASSETS, SELLER), verifyAdmin,
      adminEmail:Deno.env.get('ADMIN_EMAIL') || '', adminUrl:Deno.env.get('ADMIN_PAGE_URL') || '', seller:SELLER,
    });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('server error', String(e && e.message || e).slice(0, 120)); }
  if(out.file) return new Response(out.file.text, { status:out.status, headers:Object.assign({ 'content-type':out.file.type + '; charset=utf-8', 'content-disposition':'attachment; filename="' + out.file.name + '"' }, CORS) });
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

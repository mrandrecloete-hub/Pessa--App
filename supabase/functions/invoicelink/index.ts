// Pesa PDF link maker. Deploy into the shop's OWN Supabase project with:  supabase functions deploy invoicelink --no-verify-jwt
// Secrets (supabase secrets set ...):
//   PESA_LINK_KEY    a long random phrase. The owner pastes the same phrase into Pesa, Settings, PDF links.
//   PDF_LINK_DAYS    optional, how many days a link works (default 30)
//   PDF_BUCKET       optional, the private bucket name (default pesa-docs)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set by Supabase itself.
// Run docs/provisioning/06_pdf_links.sql once to create the private bucket. Details: docs/provisioning/PDFLINK.md
// @ts-nocheck
import { handleLink } from '../_shared/linkhandler.mjs';

const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, x-pesa-key, authorization, apikey', 'access-control-allow-methods':'POST, OPTIONS' };
const hits = [];
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  let body = {}; if(request.method === 'POST'){ try{ body = await request.json(); }catch(e){ body = {}; } }
  const headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  let out;
  try{
    out = await handleLink({ method:request.method, headers, body }, {
      key:Deno.env.get('PESA_LINK_KEY') || '', url:Deno.env.get('SUPABASE_URL') || '', serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
      bucket:Deno.env.get('PDF_BUCKET') || 'pesa-docs', days:Number(Deno.env.get('PDF_LINK_DAYS') || 30),
      fetch:(u, o) => fetch(u, o), now:() => Date.now(), hits,
    });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error(e); }
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json' }, CORS) });
});

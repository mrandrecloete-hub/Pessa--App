// Pesa PDF link maker: pure logic (no Deno, no network of its own) so it can be tested in Node.
// The shop's app sends a PDF here; it is stored in a PRIVATE Supabase Storage bucket under a long random name
// and a signed link that stops working after a number of days is returned. The service key never leaves the server.
// deps: { key, url, serviceKey, bucket, days, fetch, now, hits, random }
const MAX_PDF_BYTES = 3000000;     // Pesa documents are far smaller; the bucket allows the same size
const MAX_PER_HOUR = 100;          // best effort cap per running copy of the function, a stop against a leaked key

function same(a, b){                // constant time comparison
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for(let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const out = (status, body) => ({ status, body });
function randomHex(n, deps){
  const bytes = new Uint8Array(n);
  if(deps.random) deps.random(bytes); else globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
export function safeName(raw){
  const s = String(raw || 'document.pdf').replace(/[^\w.\- ]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'document.pdf';
  return /\.pdf$/i.test(s) ? s : s + '.pdf';
}

export async function handleLink(req, deps){
  if(req.method !== 'POST') return out(405, { error:'post_only' });
  if(!deps.key || !deps.url || !deps.serviceKey) return out(503, { error:'not_configured' });
  const h = req.headers || {};
  if(!same(h['x-pesa-key'], deps.key)) return out(401, { error:'bad_key' });
  const b = req.body || {};
  if(b.action === 'ping') return out(200, { ok:true });
  const now = deps.now ? deps.now() : Date.now(), hits = deps.hits || (deps.hits = []);
  while(hits.length && now - hits[0] > 3600000) hits.shift();
  if(hits.length >= MAX_PER_HOUR) return out(429, { error:'hourly_limit' });

  let bytes;
  try{
    const bin = atob(String(b.pdf || '')); bytes = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  }catch(e){ return out(400, { error:'bad_pdf' }); }
  if(!bytes.length) return out(400, { error:'bad_pdf' });
  if(bytes.length > MAX_PDF_BYTES) return out(413, { error:'pdf_too_big' });
  if(!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return out(400, { error:'bad_pdf' });

  const base = String(deps.url).replace(/\/+$/, ''), bucket = deps.bucket || 'pesa-docs';
  const days = Math.max(1, Math.min(365, Number(deps.days) || 30));
  const path = randomHex(16, deps) + '/' + safeName(b.filename);
  const auth = { Authorization:'Bearer ' + deps.serviceKey, apikey:deps.serviceKey };
  try{
    const up = await deps.fetch(base + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'),
      { method:'POST', headers:Object.assign({ 'Content-Type':'application/pdf', 'x-upsert':'false' }, auth), body:bytes });
    if(!up.ok){
      let m = {}; try{ m = await up.json(); }catch(e){}
      const msg = String(m.message || m.error || '').slice(0, 160);
      return out(502, { error:/bucket/i.test(msg) && /not found/i.test(msg) ? 'bucket_missing' : 'storage_error', detail:msg });
    }
    const sg = await deps.fetch(base + '/storage/v1/object/sign/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'),
      { method:'POST', headers:Object.assign({ 'Content-Type':'application/json' }, auth), body:JSON.stringify({ expiresIn:days * 86400 }) });
    if(!sg.ok) return out(502, { error:'storage_error', detail:'could not sign the link' });
    const j = await sg.json();
    const signed = String(j.signedURL || j.signedUrl || '');
    if(!signed) return out(502, { error:'storage_error', detail:'no link returned' });
    hits.push(now);
    const link = /^https?:\/\//i.test(signed) ? signed : base + '/storage/v1' + (signed.charAt(0) === '/' ? '' : '/') + signed;
    return out(200, { ok:true, link, days });
  }catch(e){ return out(502, { error:'storage_error', detail:'network' }); }
}

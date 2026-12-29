// Room calendars for Airbnb, Booking.com and other iCal sites (RoyalStay). Deploy in the Pesa Supabase project with JWT checking off: the sites read the links without signing in.
// The long random link is the key to read one room's taken nights; the lodge's own key is needed to change anything. Table: docs/provisioning/12_room_calendars.sql.
// @ts-nocheck
import { handleCalendar, LIMITS } from '../_shared/calhandler.mjs';
const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization, apikey', 'access-control-allow-methods':'GET, HEAD, POST, OPTIONS' };
const env = k => (Deno.env.get(k) || '').trim(), REST = env('SUPABASE_URL') + '/rest/v1/', SRK = env('SUPABASE_SERVICE_ROLE_KEY');
const H = { apikey:SRK, Authorization:'Bearer ' + SRK, 'Content-Type':'application/json' };
const j = async r => { if(!r.ok) throw new Error('db ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; };
const rpc = (fn, args) => fetch(REST + 'rpc/' + fn, { method:'POST', headers:H, body:JSON.stringify(args) }).then(j), T = 'room_calendars', q = encodeURIComponent;
const db = {
  roomOf: t => rpc('cal_room_of', { p_token:t }), owned: o => fetch(REST + T + '?owner=eq.' + q(o), { headers:H }).then(j),
  patch: (t, row) => fetch(REST + T + '?token=eq.' + q(t), { method:'PATCH', headers:H, body:JSON.stringify(row) }).then(j),
  drop: (o, t) => fetch(REST + T + '?owner=eq.' + q(o) + '&token=eq.' + q(t), { method:'DELETE', headers:H }).then(j),
  save: (p_owner, p_feeds, L) => rpc('cal_save', { p_owner, p_feeds, p_ip:L.ip, p_ip_day:L.newIp, p_all_day:L.newDay }),
};
const sha256 = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');
// every step of a redirect must be a known site too, and a page that is too big is dropped while it arrives
async function fetchText(url, allowed){
  const signal = AbortSignal.timeout(9000);
  for(let i = 0; i < 4; i++){
    if(!allowed(url)) throw new Error('blocked');
    const r = await fetch(url, { redirect:'manual', signal, headers:{ accept:'text/calendar, text/plain, */*', 'user-agent':'Mozilla/5.0 (compatible; RoyalStay calendar)' } });
    if(r.status >= 300 && r.status < 400 && r.headers.get('location')){ await r.body?.cancel(); url = new URL(r.headers.get('location'), url).href; continue; }
    if(!r.ok){ await r.body?.cancel(); throw new Error(r.status === 404 || r.status === 410 ? 'gone' : 'no_answer'); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let t = '', n = 0;
    for(;;){ const x = await rd.read(); if(x.done) return t + dec.decode(); n += x.value.length; if(n > LIMITS.bytes){ await rd.cancel(); throw new Error('too_big'); } t += dec.decode(x.value, { stream:true }); }
  }
  throw new Error('blocked');
}
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  let out;
  try{
    const text = request.method === 'POST' ? await request.text() : ''; if(text.length > 900000) return new Response('{"error":"bad_request"}', { status:413, headers:CORS });
    let body = {}; try{ body = JSON.parse(text || '{}'); }catch(e){}
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    out = await handleCalendar({ method:request.method, path:new URL(request.url).pathname, body }, { db, sha256, fetchText, now:() => Date.now(), ipHash:ip ? await sha256('pesa-cal-ip:' + SRK + ip) : '' });
  }catch(e){ out = { status:503, body:{ error:'server_error' } }; console.error('calendar error', String(e && e.message || e).slice(0, 80)); }   // never an empty calendar: that would open every date
  if(out.ics) return new Response(request.method === 'HEAD' ? null : out.ics, { status:200, headers:Object.assign({ 'content-type':'text/calendar; charset=utf-8', 'cache-control':'no-store', 'content-disposition':'inline; filename="room.ics"' }, CORS) });
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json', 'cache-control':'no-store' }, CORS) });
});

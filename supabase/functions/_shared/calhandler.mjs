// Room calendars shared with Airbnb, Booking.com and other sites that read iCal links. Only dates and calendar links are kept, never a guest's name.
// GET  /calendar/<token>.ics      the site reads which nights of one room are taken: the lodge's own bookings plus those of the OTHER sites
// POST {a:'sync', key, rooms}     the app sends its taken nights and links, and gets back what every site has booked
// A site must never be told about its own bookings, or a cancelled stay would stay blocked for ever. See origin() below.
export const LIMITS = { rooms:80, sites:6, busy:500, events:1500, bytes:1500000, newDay:200, newIp:6, fresh:20 * 60e3, force:60e3 };
const DAY = /^\d{4}-\d{2}-\d{2}$/, TOK = /^[0-9a-f]{40}$/;
export const SITES = ['airbnb', 'booking', 'vrbo', 'lekke', 'other'];
const HOSTS = {
  airbnb:[/^(www\.|[a-z]{2}\.)?airbnb\.[a-z]{2,3}(\.[a-z]{2})?$/], booking:[/(^|\.)booking\.com$/],
  vrbo:[/(^|\.)(vrbo|homeaway|expedia|expediapartnercentral|stayz|bookabach)\.[a-z]{2,3}(\.[a-z]{2})?$/, /(^|\.)(abritel\.fr|fewo-direkt\.de)$/],
  lekke:[/(^|\.)(lekkeslaap\.co\.za|travelground\.com)$/],
  other:[/^calendar\.google\.com$/, /(^|\.)(agoda\.com|tripadvisor\.com|holidaylettings\.co\.uk|flipkey\.com|holidu\.com|hostelworld\.com|nightsbridge\.co\.za|nightsbridge\.com)$/],
};
// only the calendar addresses of known sites: this server must not be a way to fetch anything on the internet
export function checkLink(site, url){
  let u; try{ u = new URL(String(url || '').trim().replace(/^webcals?:/i, 'https:')); }catch(e){ return { err:'bad_link' }; }
  if(u.protocol === 'http:') u.protocol = 'https:'; if(u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || u.href.length > 600) return { err:'bad_link' };
  const h = u.hostname.toLowerCase(); if(/\/functions\/v1\/calendar\//.test(u.pathname)) return { err:'own_link' };
  if(!(HOSTS[site] || []).some(r => r.test(h))) return { err:Object.keys(HOSTS).some(k => HOSTS[k].some(r => r.test(h))) ? 'other_site' : 'unknown_site' };
  if(site === 'airbnb' && !/\/calendar\/ical\//.test(u.pathname)) return { err:'not_calendar_link' };
  return { url:u.href };
}
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// "20270108", "20270108T140000", "20270108T220000Z" (that one is moved to Namibian time)
function day(v){ const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(v).trim()); if(!m) return ''; let d = m[1] + '-' + m[2] + '-' + m[3]; const t = Date.parse(d + 'T00:00:00Z'); if(!isFinite(t) || new Date(t).toISOString().slice(0, 10) !== d) return ''; if(m[7]) d = new Date(Date.parse(d + 'T' + m[4] + ':' + m[5] + ':00Z') + 72e5).toISOString().slice(0, 10); return d; }
// null: this is not a whole calendar, so the last good one must be kept
export function parseIcs(text, site, today){
  text = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, ''); if(!/^\s*BEGIN:VCALENDAR/i.test(text) || !/END:VCALENDAR\s*$/i.test(text)) return null;
  const out = [], end = addDays(today, 1100); let e = null, deep = 0;
  for(const line of text.split('\n')){
    const m = /^([A-Za-z-]+)((?:;(?:"[^"]*"|[^":])*)?):(.*)$/.exec(line); if(!m) continue; const k = m[1].toUpperCase(), v = m[3].trim();
    if(k === 'BEGIN'){ if(v.toUpperCase() === 'VEVENT'){ e = {}; deep = 0; } else if(e) deep++; continue; }
    if(k === 'END'){ if(v.toUpperCase() !== 'VEVENT'){ if(deep) deep--; continue; } if(e && e.s && !e.off){ if(!e.e) e.e = e.dur ? addDays(e.s, e.dur) : addDays(e.s, 1); if(e.e <= e.s) e.e = addDays(e.s, 1); if(e.e > today && e.s < end) out.push({ u:(e.u || e.s + e.e).slice(0, 120), s:e.s, e:e.e < end ? e.e : end, k:site === 'airbnb' && /not available|unavailable|blocked/i.test(e.t || '') ? 'block' : site === 'airbnb' ? 'stay' : 'busy' }); } e = null; continue; }
    if(!e || deep) continue;
    if(k === 'DTSTART') e.s = day(v); else if(k === 'DTEND') e.e = day(v); else if(k === 'UID') e.u = v; else if(k === 'SUMMARY') e.t = v; else if(k === 'DURATION'){ const w = /^P(?:(\d+)W)?(?:(\d+)D)?/.exec(v); if(w) e.dur = (Number(w[1]) || 0) * 7 + (Number(w[2]) || 0); }
    else if(k === 'STATUS' && /^cancelled$/i.test(v)) e.off = 1; else if(k === 'TRANSP' && /^transparent$/i.test(v) && site === 'other') e.off = 1;
  }
  return out.length > LIMITS.events ? null : out.sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0);
}
export function merge(list){ const o = []; for(const [s, e] of list.filter(x => x[0] < x[1]).map(x => [x[0], x[1]]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)){ const l = o[o.length - 1]; if(l && s <= l[1]){ if(e > l[1]) l[1] = e; } else o.push([s, e]); } return o; }
const covered = (ev, ranges) => ranges.some(r => r[0] <= ev.s && r[1] >= ev.e);
// Sites repeat the dates they took over from us. Such a repeat is not a booking of that site. A stay that Airbnb calls reserved always is.
export function origin(feed){ const sent = merge(feed.sent || []); return (feed.ev || []).map(x => Object.assign({}, x, { echo:x.k !== 'stay' && covered(x, sent) })); }
// what one site must see: own bookings (not the ones that came from this same site) and the bookings of the other sites
export function takenFor(feed, feeds, busy, today){
  const l = (busy || []).filter(b => b[2] !== feed.site).map(b => [b[0], b[1]]);
  feeds.forEach(f => { if(f.token !== feed.token) origin(f).forEach(x => { if(!x.echo) l.push([x.s, x.e]); }); });
  return merge(l).filter(r => r[1] > today);
}
export function makeIcs(ranges, now){
  const z = d => d.replace(/-/g, ''), st = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RoyalStay//Room calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'].concat(...ranges.map(r => ['BEGIN:VEVENT', 'UID:' + z(r[0]) + '-' + z(r[1]) + '@royalstay', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + z(r[0]), 'DTEND;VALUE=DATE:' + z(r[1]), 'SUMMARY:Not available', 'END:VEVENT']), ['END:VCALENDAR', '']).join('\r\n');
}
// what the database gives back is only ever the feeds of one room, so nothing here can mix two rooms or two lodges
async function pull(d, feeds, age){
  const now = d.now(), today = new Date(now + 72e5).toISOString().slice(0, 10);
  await Promise.all(feeds.filter(f => f.url && now - (Date.parse(f.tried_at) || 0) >= age).map(async f => {
    const p = { tried_at:new Date(now).toISOString() };
    try{ const ev = parseIcs(await d.fetchText(f.url, u => !checkLink(f.site, u).err), f.site, today); if(!ev) p.err = 'not_calendar'; else { p.ev = ev; p.err = ''; p.at = p.tried_at; } }catch(e){ p.err = ['blocked', 'gone', 'too_big'].includes(e && e.message) ? e.message : 'no_answer'; }
    Object.assign(f, p); await d.db.patch(f.token, p);
  }));
}
export async function handleCalendar(r, d){
  const bad = (status, error) => ({ status, body:{ error } }), now = d.now(), today = new Date(now + 72e5).toISOString().slice(0, 10);
  if(r.method === 'GET' || r.method === 'HEAD'){
    const t = String(r.path || '').replace(/^.*\//, '').replace(/\.ics$/i, ''); if(!TOK.test(t)) return bad(404, 'not_found');
    const feeds = await d.db.roomOf(t), me = feeds.find(f => f.token === t); if(!me) return bad(404, 'not_found');
    await pull(d, feeds.filter(f => f !== me), LIMITS.fresh);
    const l = takenFor(me, feeds, me.busy, today); if(r.method === 'GET') await d.db.patch(t, { sent:l, seen_at:new Date(now).toISOString() });
    return { status:200, ics:makeIcs(l, now) };
  }
  const b = r.body || {}; if(r.method !== 'POST' || b.a !== 'sync' || !/^[0-9a-f]{64}$/.test(b.key || '') || !Array.isArray(b.rooms) || b.rooms.length > LIMITS.rooms || (b.gone && (!Array.isArray(b.gone) || b.gone.length > 600))) return bad(400, 'bad_request');
  const owner = await d.sha256('cal-owner|' + b.key), want = [], errs = {};
  for(const m of b.rooms){
    if(!m || !/^[A-Za-z0-9_-]{1,60}$/.test(m.id || '') || !Array.isArray(m.sites) || m.sites.length > LIMITS.sites || !Array.isArray(m.busy) || m.busy.length > LIMITS.busy) return bad(400, 'bad_request');
    if(m.busy.some(x => !Array.isArray(x) || !DAY.test(x[0]) || !DAY.test(x[1]) || x[0] >= x[1] || (x[2] && !SITES.includes(x[2])))) return bad(400, 'bad_request');
    const seen = {};
    for(const s of m.sites){
      if(!s || !SITES.includes(s.site) || seen[s.site]) return bad(400, 'bad_request'); seen[s.site] = 1;
      let url = ''; if(s.url){ const c = checkLink(s.site, s.url); if(c.err) errs[m.id + '|' + s.site] = c.err; else url = c.url; }
      want.push({ token:(await d.sha256('cal-feed|' + b.key + '|' + m.id + '|' + s.site)).slice(0, 40), room:(await d.sha256('cal-room|' + b.key + '|' + m.id)).slice(0, 40), site:s.site, url, busy:m.busy.map(x => x[2] ? [x[0], x[1], x[2]] : [x[0], x[1]]), id:m.id });
    }
  }
  // links only go when somebody takes them away: a new device that has not all rooms yet must not end the others
  for(const g of b.gone || []) if(Array.isArray(g) && SITES.includes(g[1])) await d.db.drop(owner, (await d.sha256('cal-feed|' + b.key + '|' + g[0] + '|' + g[1])).slice(0, 40));
  const ok = await d.db.save(owner, want.map(({ id, ...f }) => f), { ip:d.ipHash, newIp:LIMITS.newIp, newDay:LIMITS.newDay }); if(ok !== 'ok') return bad(ok === 'limit' ? 429 : 403, ok);
  const all = await d.db.owned(owner); await pull(d, all, b.force ? LIMITS.force : LIMITS.fresh);
  const out = {}; want.forEach(w => { const f = all.find(x => x.token === w.token); if(!f) return; (out[w.id] = out[w.id] || {})[w.site] = { token:f.token, ev:f.url ? origin(f).map(x => [x.u, x.s, x.e, x.k, x.echo ? 1 : 0]) : [], at:f.url ? f.at || '' : '', err:errs[w.id + '|' + w.site] || (f.url ? f.err || '' : ''), seen:f.seen_at || '' }; });
  return { status:200, body:{ ok:true, now:new Date(now).toISOString(), rooms:out } };
}

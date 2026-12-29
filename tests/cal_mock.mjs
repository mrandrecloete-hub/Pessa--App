// the calendar server in memory: the same handler, a small database and pretend booking sites
import { handleCalendar } from '../supabase/functions/_shared/calhandler.mjs'; import crypto from 'node:crypto';
export function mkCal(start){
  const h = { rows:new Map(), now:start || Date.parse('2027-01-01T08:00:00Z'), web:{}, hits:[], ip:'ip1' };
  const db = { roomOf:async t => { const me = h.rows.get(t); return me ? [...h.rows.values()].filter(x => x.room === me.room).map(x => structuredClone(x)) : []; }, owned:async o => [...h.rows.values()].filter(x => x.owner === o).map(x => structuredClone(x)),
    patch:async (t, p) => { const r = h.rows.get(t); if(r) Object.assign(r, structuredClone(p)); },
    drop:async (o, t) => { const r = h.rows.get(t); if(r && r.owner === o) h.rows.delete(t); },
    save:async (owner, feeds) => { if(feeds.some(f => h.rows.get(f.token) && h.rows.get(f.token).owner !== owner)) return 'refused';
      feeds.forEach(f => { const o = h.rows.get(f.token), same = o && o.url === f.url; h.rows.set(f.token, Object.assign({ ev:[], sent:o ? o.sent : [], at:null, tried_at:null, err:'', seen_at:o ? o.seen_at : null }, same ? o : {}, structuredClone(f), { owner })); }); return 'ok'; } };
  const fetchText = async (u, allowed) => { if(!allowed(u)) throw new Error('blocked'); h.hits.push(u); const v = h.web[u]; if(v === undefined) throw new Error('gone'); return typeof v === 'function' ? v() : v; };
  h.dep = { db, fetchText, now:() => h.now, ipHash:'ip1', sha256:async t => crypto.createHash('sha256').update(t).digest('hex') };
  h.tick = m => { h.now += m * 60e3; }; h.sync = (rooms, o) => handleCalendar({ method:'POST', path:'/calendar', body:Object.assign({ a:'sync', key:'a'.repeat(64), rooms }, o) }, h.dep); h.read = (t, m) => handleCalendar({ method:m || 'GET', path:'/calendar/' + t + '.ics' }, h.dep); return h;
}
export const ics = (l, title) => 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' + l.map((x, i) => 'BEGIN:VEVENT\r\nDTEND;VALUE=DATE:' + x[1].replace(/-/g, '') + '\r\nDTSTART;VALUE=DATE:' + x[0].replace(/-/g, '') + '\r\nUID:' + (x[3] || x[0] + '-' + x[1] + '@site') + '\r\nSUMMARY:' + (x[2] || title || 'Reserved') + '\r\nEND:VEVENT\r\n').join('') + 'END:VCALENDAR';
export const nights = r => [...(r.ics || '').matchAll(/DTSTART;VALUE=DATE:(\d+)\r\nDTEND;VALUE=DATE:(\d+)/g)].map(m => m[1].slice(4) + '-' + m[2].slice(4)).join(' ');

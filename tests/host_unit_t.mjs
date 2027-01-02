// Which page opens at the bare address of each web name (src/cloudflare-host.mjs)
import w from '../src/cloudflare-host.mjs';
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if (!c) fail++; };
const env = { ASSETS: { fetch: async r => new Response(new URL(r.url).pathname + new URL(r.url).search) } };
const go = async u => { const r = await w.fetch(new Request(u), env); return { s: r.status, l: r.headers.get('Location'), b: await r.text() }; };
let r = await go('https://pesanamibia.com/'); ck('the name opens the website', r.s === 302 && r.l === 'https://pesanamibia.com/site/', r);
r = await go('https://www.pesanamibia.com/?a=1'); ck('www opens the website too and keeps what follows', r.s === 302 && r.l === 'https://pesanamibia.com/site/?a=1', r);
for (const h of ['app.pesanamibia.com', 'pesanamibia.mrandrecloete.workers.dev']) { r = await go('https://' + h + '/?x=2'); ck(h + ' opens Pesa', r.s === 200 && r.b === '/index.html?x=2', r); }
r = await go('https://pesanamibia.com.example.org/'); ck('a look alike name is not treated as ours', r.s === 200, r);
r = await go('https://pesanamibia.com/site/'); ck('other pages are left alone', r.b === '/site/', r);
// videos in parts: an iPhone asks for bytes 0 to 1 first and gives up when it gets the whole file
const film = new Uint8Array(1000).map((_, i) => i % 251), fenv = { ASSETS: { fetch: async q => q.headers.get('If-None-Match') === '"e1"' ? new Response(null, { status: 304 }) : /missing/.test(q.url) ? new Response('no', { status: 404 }) : new Response(film, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '1000', ETag: '"e1"' } }) } };
const part = async (range, more = {}, u = 'https://pesanamibia.com/mula/media/a.mp4') => { const q = await w.fetch(new Request(u, { headers: Object.assign(range ? { Range: range } : {}, more) }), fenv), b = new Uint8Array(await q.arrayBuffer()); return { s: q.status, n: b.length, first: b[0], cr: q.headers.get('Content-Range'), ar: q.headers.get('Accept-Ranges'), ct: q.headers.get('Content-Type') }; };
for (const [range, s, n, first, cr] of [['bytes=0-1', 206, 2, 0, 'bytes 0-1/1000'], ['bytes=300-', 206, 700, 300 % 251, 'bytes 300-999/1000'], ['bytes=-100', 206, 100, 900 % 251, 'bytes 900-999/1000'], ['bytes=990-5000', 206, 10, 990 % 251, 'bytes 990-999/1000'], ['', 200, 1000, 0, null], ['bytes=0-1,5-6', 200, 1000, 0, null]]) { r = await part(range); ck('video part ' + (range || 'none asked'), r.s === s && r.n === n && r.first === first && r.cr === cr && r.ar === 'bytes' && r.ct === 'video/mp4', r); }
r = await part('bytes=2000-'); ck('a part past the end is refused', r.s === 416 && r.cr === 'bytes */1000', r); r = await part('bytes=0-1', { 'If-Range': '"old"' }); ck('a changed video is sent whole', r.s === 200 && r.n === 1000, r);
r = await part('bytes=0-1', {}, 'https://pesanamibia.com/media/missing.mp4'); ck('a missing video stays missing', r.s === 404, r); r = await part('', { 'If-None-Match': '"e1"' }); ck('an unchanged video is not sent again', r.s === 304, r);
// security headers: in _headers for the files, in the worker for its own answer (the files' headers pass through it)
import fs from 'fs'; const H = fs.readFileSync(new URL('../_headers', import.meta.url), 'utf8');
ck('every file gets the security headers', /^\/\*$/m.test(H) && ['X-Content-Type-Options: nosniff', 'Strict-Transport-Security: max-age=', "frame-ancestors 'self' https://pesanamibia.com"].every(x => H.includes(x)));
ck('the owner pages cannot be framed', /^\/tools\/\*\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors 'none'\n  X-Frame-Options: DENY/m.test(H));
const q0 = await w.fetch(new Request('https://pesanamibia.com/'), env); ck('the worker answer has them too', q0.headers.get('X-Content-Type-Options') === 'nosniff');
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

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
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

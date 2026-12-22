// Sync downloads: every record of one upload gets the same updated_at in the real table (the trigger uses now()), so a page can end in the
// middle of an upload. Checks that nothing is skipped, and that a device that skipped records before 2026.10.518 gets them back.
const { chromium } = require('playwright'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); if (!c) fail++; };
const store = new Map(); let tick = 0; const CODE = 'ABCD-EFGH-JKMN-PQRS-TUVW';
async function handler(r){
  const q = r.request(), u = new URL(q.url()), hdr = q.headers()['x-pesa-code'] || '';
  if (q.method() === 'POST') { tick++; const at = new Date(1790000000000 + tick * 60000).toISOString(); JSON.parse(q.postData()).forEach(w => store.set(w.ws + '|' + w.coll + '|' + w.id, Object.assign({}, w, { updated_at: at }))); return r.fulfill({ status: 201, body: '' }); }
  const ws = (u.searchParams.get('ws') || '').slice(3), f = u.searchParams.get('updated_at') || '', lim = +u.searchParams.get('limit') || 1000;
  const rows = [...store.values()].filter(x => x.ws === ws && ws === hdr && (!f || (f.startsWith('eq.') ? x.updated_at === f.slice(3) : x.updated_at > f.slice(3)))).sort((a, b) => a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : 0).slice(0, lim);
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
}
const settle = p => p.evaluate(async () => { const S = window.__t.Sync; for (let i = 0; i < 60; i++) { await S.syncNow(); await new Promise(r => setTimeout(r, 200)); if (S.status().state === 'ok') return; } });
const count = p => p.evaluate(() => window.__t.State.sales.length);
const add = (p, n, tag) => p.evaluate(async ([n, tag]) => { const T = window.__t; for (let i = 0; i < n; i++) await T.refs.sales.doc(tag + i).set({ items: [], total: 20, cost: 12, paymentMethod: 'cash', createdAt: new Date().toISOString() }); }, [n, tag]);
(async () => {
  const b = await chromium.launch(), errs = [];
  const dev = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await ctx.route('https://mock.test/**', handler); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const A = await dev(); await require('./biz_boot.js')(A); await add(A, 450, 'old');
  await A.evaluate(c => window.__t.Sync.enable('https://mock.test', 'k', c), CODE); await settle(A);
  const B = await dev(); await B.goto('http://localhost:8933/index.html'); await B.waitForFunction(() => window.__t && window.__t.Sync);
  await B.evaluate(c => window.__t.Sync.join('https://mock.test', 'k', c), CODE); await settle(B);
  ck('a new device gets all 450 sales', (await count(B)) === 450, await count(B));
  await A.context().setOffline(true); await add(A, 150, 'off'); await A.context().setOffline(false); await settle(A); await settle(B);
  ck('150 sales sent at once after being offline all arrive', (await count(B)) === 600, await count(B));
  // a device from before the fix: records missing, but its place in the download is already past them
  await B.evaluate(async () => { const T = window.__t, all = T.Store.raw.read(), s = all[T.WS.prefix + 'sales'], t = []; for (let i = 0; i < 50; i++) { delete s['old' + i]; t.push([T.WS.prefix + 'sales', 'old' + i]); } T.Store.raw.write(all, t); T.Store.raw.notify(T.WS.prefix + 'sales'); });
  await settle(B); ck('the test device is missing 50 sales', (await count(B)) === 550, await count(B));
  await B.evaluate(() => window.__t.Sync.saveCfg({ pv: 0 })); await settle(B);
  ck('it gets them back with one full download', (await count(B)) === 600, await count(B));
  const one = async () => { let gets = 0; const f = q => { if (q.method() === 'GET' && /pesa_docs/.test(q.url())) gets++; }; B.on('request', f); await settle(B); B.off('request', f); return gets; };
  await add(A, 150, 'big'); await settle(A); await settle(B); const n = await one();
  ck('the full download happens only once, and a big upload is not fetched whole again on every sync', n > 0 && n <= 2 && (await B.evaluate(() => window.__t.Sync.cfg().pv)) === 2 && (await count(B)) === 750, n);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

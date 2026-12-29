// End of day, the monthly report, the report for any dates and the branch page give the same profit as Profit and Loss, with rooms and shop sales together.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let bad = 0, good = 0; const ck = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  await Promise.all([true, false].map(async vat => {
    const N = vat ? 'VAT registered: ' : 'not registered: ', p = await (await b.newContext({ viewport: { width: 390, height: 1100 }, serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => ck(N + 'page error', false, e.message)); await boot(p);
    const r = await p.evaluate(async vat => {
      const T = window.__t, R = T.refs, S = T.State, wait = ms => new Promise(q => setTimeout(q, ms)), now = new Date().toISOString(), t = T.todayKey(), out = {};
      T.taxSetRegistration(vat, vat ? '2020-01-01' : '');
      const P = (id, name, sell, cost, cat) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: cost, stockQty: 1000, category: 'x', taxCategory: cat || 'STANDARD' });
      await P('a', 'Cooking oil', 115, 60); await P('z', 'Maize meal', 100, 70, 'ZERO_RATED'); await wait(250);
      const cart = l => { S.cart = l.map(([id, q]) => { const x = S.products.find(y => y.id === id); return { productId: id, name: x.name, unitPrice: x.sellPrice, cost: x.costPrice, qty: q, unit: '', maxQty: 999, taxCategory: x.taxCategory }; }); };
      const sell = async (m, x) => { const old = new Set(S.sales.map(s => s.id)); T.finalizeSale(m, null, x || {}); await wait(950); try { T.closeModal(); } catch (e) {} return S.sales.find(s => !old.has(s.id)); };
      cart([['a', 10]]); const s1 = await sell('cash'); cart([['z', 2]]); await sell('card');
      S.cart = [{ productId: 'room:r1', name: 'Room 1, 2 nights', unitPrice: 1150, cost: 0, qty: 2, maxQty: 999 }]; await sell('cash', { payments: [{ method: 'cash', amount: 300 }, { method: 'card', amount: 2000 }] });
      T.refundSale(s1, [{ item: s1.items[0], qty: 1 }], 'test', 'refund', { id: 'o', name: 'Owner' });
      const E = (id, category, amount, v) => R.expenses.doc(id).set({ category, amount, vat: v, note: 'x', paidFrom: 'Bank', createdAt: now });
      await E('e1', 'Rent', 230, 30); await E('e2', 'Stock purchase', 345, 45); await R.wastage.doc('w1').set({ productId: 'a', productName: 'Cooking oil', qty: 1, unitCost: 60, reason: 'Broken', createdAt: now }); await wait(300);
      const G = await T.acctGather(), B = T.acctBuild(G), pl = T.acctView(G, B, t, t).pl; out.books = [pl.revenue / 100, pl.grossProfit / 100, pl.opex / 100, pl.net / 100];
      const q = f => [f.revenue, f.gross != null ? f.gross : f.grossProfit, f.expensesTotal != null ? f.expensesTotal : f.expenses, f.net != null ? f.net : f.netProfit];
      const e = T.btEodFigures(t), d0 = new Date(t + 'T00:00:00'); out.eod = [e.gross, e.expenses, e.net]; out.took = e.revenue; out.sum = S.sales.reduce((a, s) => a + s.total, 0);
      out.live = q(T.computeReportFigures(d0, new Date(d0.getTime() + 86400000))); out.any = q(T.customReportFigures(t, t, 'all')); out.ask = T.brainAnswer('what is my profit today').text; out.net = T.fmtMoney(pl.net / 100);
      T.openEodSheet(); out.page = [...document.querySelectorAll('.sheet')].pop().innerText; T.closeModal(); return out;
    }, vat);
    const same = (a, w) => a.every((x, i) => Math.abs(x - w[i]) < 0.006);
    ck(N + 'End of day follows Profit and Loss', same(r.eod, r.books.slice(1)), r); ck(N + 'the report follows Profit and Loss', same(r.live, r.books), r); ck(N + 'the report for any dates follows Profit and Loss', same(r.any, r.books), r);
    ck(N + 'takings are still what guests paid', Math.abs(r.took - r.sum) < 0.006, r); ck(N + 'the assistant gives the same profit', r.ask.includes(r.net), r); ck(N + 'the page says how it is worked out', /Profit is worked out the same way/i.test(r.page), r.page.slice(0, 900));
    const want = vat ? [2000 + 900 + 200, 0, 200, 0] : [2300 + 1035 + 200, 0, 230, 0]; ck(N + 'sales without VAT and running costs are right', Math.abs(r.books[0] - want[0]) < 0.006 && Math.abs(r.books[2] - want[2]) < 0.006, r.books);
    ck(N + 'profit is right', Math.abs(r.books[3] - (want[0] - 540 - 140 - 60 - want[2])) < 0.006, r.books);
  }));
  await b.close(); console.log(good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.message); process.exit(1); });

// Finance dashboard profit: the dashboard, its small lines, the quarter graphs and Blaze's answers must give the same profit as Profit and Loss.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let bad = 0, good = 0; const ck = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  const run = async (name, vat, want) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    p.on('pageerror', e => ck(name + ' page error', false, e.message));
    await p.addInitScript(() => { window.__classicForce = true; try { localStorage.setItem('pesa_look', 'classic'); } catch (e) {} });
    await boot(p);
    const r = await p.evaluate(async (vat) => {
      const T = window.__t, R = T.refs, S = T.State, wait = ms => new Promise(q => setTimeout(q, ms)), now = new Date().toISOString(), t = T.todayKey(), out = { steps: [] };
      T.taxSetRegistration(vat, vat ? '2020-01-01' : '');
      const P = (id, name, sell, cost, cat) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: cost, stockQty: 1000, category: 'x', taxCategory: cat || 'STANDARD' });
      await P('a', 'Cooking oil', 115, 60); await P('z', 'Maize meal', 100, 70, 'ZERO_RATED');
      await R.customers.doc('c1').set({ name: 'Test Customer', balance: 0 }); await wait(250);
      const cart = l => { S.cart = l.map(([id, q]) => { const x = S.products.find(y => y.id === id); return { productId: id, name: x.name, unitPrice: x.sellPrice, cost: x.costPrice, qty: q, unit: '', maxQty: 999, taxCategory: x.taxCategory }; }); };
      const sell = async (m, c) => { const old = new Set(S.sales.map(s => s.id)); T.finalizeSale(m, c || null, {}); await wait(950); try { T.closeModal(); } catch (e) {} return S.sales.find(s => !old.has(s.id)); };
      const step = async (what) => { await wait(120); const G = await T.acctGather(), B = T.acctBuild(G), V = T.acctView(G, B, t, t), f = T.dpFinSummary(t, t), ser = T.sdFxSeries(t, t)[0], Q = T.pchQuarters().q[Math.floor(new Date().getMonth() / 3)];
        out.steps.push({ what, books: V.pl.net / 100, rev: V.pl.revenue / 100, gross: V.pl.grossProfit / 100, run: V.pl.opex / 100, fNet: f.net, fRev: f.revenue, fGross: f.gross, fExp: f.expenses, ser: Math.round((ser.rev - ser.cost - ser.exp) * 100) / 100, q: Q.net, f }); };
      cart([['a', 10]]); const s1 = await sell('cash'); await step('ten standard rated items, N$1,150 at the till');
      cart([['z', 2]]); await sell('card'); await step('and two zero rated items, N$200');
      T.refundSale(s1, [{ item: s1.items[0], qty: 1 }], 'test', 'refund', { id: 'o', name: 'Owner' }); await step('one item refunded');
      await R.expenses.doc('e1').set({ category: 'Rent', amount: 230, vat: 30, note: 'Rent', paidFrom: 'Bank', createdAt: now }); await step('rent N$230 with N$30 VAT in it');
      await R.expenses.doc('e2').set({ category: 'Stock purchase', amount: 345, vat: 45, note: 'Stock', paidFrom: 'Bank', createdAt: now }); await step('stock bought for N$345');
      await R.expenses.doc('e3').set({ category: 'PAYE and deductions paid', amount: 50, note: 'PAYE', paidFrom: 'Bank', createdAt: now }); await step('PAYE paid over, N$50');
      await R.wastage.doc('w1').set({ productId: 'a', productName: 'Cooking oil', qty: 1, unitCost: 60, reason: 'Broken', createdAt: now }); await step('one item broken, cost N$60');
      const inv = { id: 'inv1', type: 'invoice', number: 'INV1', billToName: 'Test Customer', customerId: 'c1', payMethod: 'credit', items: [{ desc: 'Cooking oil', qty: 2, unitPrice: 115 }], dateStr: t, createdAt: now, status: 'sent' };
      await R.invoices.doc('inv1').set(inv); await wait(150); T.autoPutOnAccount(S.invoices.find(i => i.id === 'inv1'), S.customers[0]); await wait(300); await step('invoice of N$230 put on an account');
      await R.payRuns.doc('r1').set({ month: t.slice(0, 7), status: 'paid', booksDed: true, paidAt: now, createdAt: now, lines: [{ name: 'Staff', deductions: [{ name: 'PAYE', amount: 40 }, { name: 'Advance or loan repaid', amount: 25 }] }] }); await step('PAYE of N$40 held back from wages');
      const ans = T.sdFinAgentAct('profit today', 'profit today'); out.blaze = [ans.text].concat(ans.lines).join(' | ');
      T.openFinanceDept(); await wait(1600); out.page = document.querySelector('.fx-kpis').innerText; out.note = (document.querySelector('.fx-pnote') || {}).innerText || ''; out.wide = [...document.querySelectorAll('.fx-kpis *')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflow === 'hidden' && e.textContent.trim()).length;
      T.closeModal(); T.openExpenseCatSheet(); await wait(200); out.cats = document.querySelector('.sheet').innerText; T.closeModal();
      return out;
    }, vat);
    const near = (a, c) => Math.abs(a - c) < 0.006, m = v => 'N$' + Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    r.steps.forEach(s => ck(name + ', ' + s.what + ': profit agrees with Profit and Loss (' + m(s.books) + ')', near(s.fNet, s.books) && near(s.fRev, s.rev) && near(s.fGross, s.gross) && near(s.fExp, s.run) && near(s.ser, s.books) && near(s.q, s.books), { books: s.books, dashboard: s.fNet, sales: [s.rev, s.fRev], gross: [s.gross, s.fGross], costs: [s.run, s.fExp], smallLine: s.ser, quarter: s.q }));
    const L = r.steps[r.steps.length - 1]; ck(name + ': the final profit is ' + m(want) + ', worked out by hand', near(L.books, want), L.books);
    ck(name + ': the page shows it', r.page.includes(m(want)), r.page); ck(name + ': Blaze says it', r.blaze.includes(m(want)), r.blaze);
    ck(name + ': what was spent is still shown in full by category (N$625)', /N\$625\.00/.test(r.cats), r.cats.slice(0, 200));
    ck(name + ': the page says how profit is worked out' + (vat ? ', with the VAT taken off' : ''), vat ? /VAT/.test(r.note) && /excluding VAT/i.test(r.page) : !/VAT/.test(r.note + r.page) && /stock/i.test(r.note), [r.note, r.page]);
    ck(name + ': no words cut off in the tiles', r.wide === 0, r.wide);
    if (process.env.SHOT) { await p.evaluate(() => window.__t.openFinanceDept()); await p.waitForTimeout(2500); await p.screenshot({ path: process.env.SHOT + (vat ? '_vat.png' : '_novat.png') }); }
    await ctx.close();
  };
  // by hand, VAT 15%: sales 9 x 100 + 200 + 2 x 100 = 1300; goods 9 x 60 + 140 = 680; broken 60; rent 200; held back 40. 1300 - 680 - 60 - 240 = 320
  // not registered: sales 9 x 115 + 200 + 230 = 1465; goods 680; broken 60; rent 230; held back 40. 1465 - 680 - 60 - 270 = 455
  await Promise.all([run('VAT registered', true, 320), run('not registered', false, 455)]);
  await b.close(); console.log('\n' + good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();

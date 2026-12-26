// Profit and targets, the main dashboard, the Morning report, staff, branches, best sellers and Blaze's summary use the rules of Profit and Loss: VAT is not profit.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); const fs = require('fs');
let bad = 0, good = 0; const ck = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  const run = async (name, vat, want) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: process.env.SHOT ? 2 : 1, serviceWorkers: 'block' }); const p = await ctx.newPage();
    p.on('pageerror', e => ck(name + ' page error', false, e.message));
    await p.addInitScript(() => { window.__classicForce = true; try { localStorage.setItem('pesa_look', 'classic'); } catch (e) {} });
    await boot(p);
    const r = await p.evaluate(async (vat) => {
      const T = window.__t, R = T.refs, S = T.State, wait = ms => new Promise(q => setTimeout(q, ms)), now = new Date().toISOString(), t = T.todayKey(), out = {};
      T.taxSetRegistration(vat, vat ? '2020-01-01' : ''); await R.branches.doc('b1').set({ name: 'Main Street', createdAt: now });
      const P = (id, name, sell, cost, cat) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: cost, stockQty: 1000, category: 'x', taxCategory: cat || 'STANDARD' });
      await P('a', 'Cooking oil', 115, 60); await P('z', 'Maize meal', 100, 70, 'ZERO_RATED'); await R.customers.doc('c1').set({ name: 'Test Customer', balance: 0 }); await wait(250);
      const cart = l => { S.cart = l.map(([id, q]) => { const x = S.products.find(y => y.id === id); return { productId: id, name: x.name, unitPrice: x.sellPrice, cost: x.costPrice, qty: q, unit: '', maxQty: 999, taxCategory: x.taxCategory }; }); };
      const sell = async m => { const old = new Set(S.sales.map(s => s.id)); T.finalizeSale(m, null, {}); await wait(950); try { T.closeModal(); } catch (e) {} return S.sales.find(s => !old.has(s.id)); };
      cart([['a', 10]]); const s1 = await sell('cash'); T.btSave({ currentBranchId: 'b1' }); await wait(150); cart([['z', 2]]); await sell('card'); T.btSave({ currentBranchId: 'all' }); await wait(150);
      T.refundSale(s1, [{ item: s1.items[0], qty: 1 }], 'test', 'refund', { id: 'o', name: 'Owner' });
      cart([['a', 2]]); T.dscApply('amt', 23, null); await sell('cash');   // two items less N$23, N$207 paid
      const E = (id, category, amount, v, x) => R.expenses.doc(id).set(Object.assign({ category, amount, vat: v, note: 'x', paidFrom: 'Bank', createdAt: now }, x || {}));
      await E('e1', 'Rent', 230, 30); await E('e2', 'Stock purchase', 345, 45); await E('e3', 'PAYE and deductions paid', 50, 0); await E('e4', 'Water', 23, 3, { branchId: 'b1' });
      await R.wastage.doc('w1').set({ productId: 'a', productName: 'Cooking oil', qty: 1, unitCost: 60, reason: 'Broken', createdAt: now });
      await R.invoices.doc('inv1').set({ id: 'inv1', type: 'invoice', number: 'INV1', billToName: 'Test Customer', customerId: 'c1', payMethod: 'credit', items: [{ desc: 'Cooking oil', qty: 2, unitPrice: 115 }], dateStr: t, createdAt: now, status: 'sent' }); await wait(150);
      T.autoPutOnAccount(S.invoices.find(i => i.id === 'inv1'), S.customers[0]);
      await R.payRuns.doc('r1').set({ month: t.slice(0, 7), status: 'paid', booksDed: true, paidAt: now, createdAt: now, lines: [{ name: 'Staff', deductions: [{ name: 'PAYE', amount: 40 }] }] });
      await wait(300);
      const G = await T.acctGather(), B = T.acctBuild(G), pl = T.acctView(G, B, t, t).pl; out.books = { net: pl.net / 100, rev: pl.revenue / 100, gross: pl.grossProfit / 100, run: pl.opex / 100, vat: T.acctView(G, B, t, t).vat.outputVat / 100 };
      const near = x => Math.round(x * 100) / 100, sheet = () => [...document.querySelectorAll('.sheet')].pop();
      // a sale from an old version, without its own tax record, in an earlier year
      await R.sales.doc('old').set({ items: [{ name: 'Maize meal', qty: 1, unitPrice: 100, cost: 70 }, { name: 'Cooking oil', qty: 1, unitPrice: 115, cost: 60, lineTotal: 115 }], total: 215, cost: 130, profit: 85, paymentMethod: 'cash', createdAt: '2025-03-03T10:00:00.000Z' }); await wait(250);
      const os = S.sales.find(s => s.id === 'old'); out.oldLines = T.dpSaleLines(os).map(l => near(l.profit)); out.oldProfit = near(T.dpSaleProfit(os));
      const f = T.btProfitFigures(t, t), pr = q => near((f.prods.find(x => x.name === q) || {}).profit); out.pt = { till: near(f.revenue), gross: f.gross, run: f.expenses, net: f.net, oil: pr('Cooking oil'), maize: pr('Maize meal'), below: f.prods.filter(x => x.below).length };
      out.staff = near(T.btStaffStats(t, t).reduce((a, m) => a + m.profit, 0)); out.staffRev = near(T.btStaffStats(t, t).reduce((a, m) => a + m.revenue, 0));
      const m = T.smFigures(T.smDay(0), T.smDay(1)); out.morning = { profit: m.profit, rev: m.revenue, oil: near(m.items.find(x => x.name === 'Cooking oil').profit) };
      const br = T.entBranchRows('month'); out.br = { all: near(br.reduce((a, x) => a + x.profit, 0)), b1: near(br.find(x => x.id === 'b1').profit) };
      const v = T.smartVelocity(30); out.best = { oil: near(v.a.profit), maize: near(v.z.profit), rev: near(v.a.revenue) };
      const dash = () => { const d = document.createElement('div'); d.innerHTML = T.renderDashboard(); return Number(d.querySelector('[data-lcn="d:prof"]').getAttribute('data-v')); };
      out.dash = dash(); T.btSave({ currentBranchId: 'b1' }); await wait(100); out.dashB = dash(); T.btSave({ currentBranchId: 'all' });
      out.blaze = T.docSummaryRequest('monthly summary').lines.join(' | '); out.whatif = near(T.liPriceWhatIf(S.products.find(x => x.id === 'a'), 0).base);
      T.openProfitSheet('month'); await wait(300); out.page = sheet().innerText; out.wide = sheet().scrollWidth - sheet().clientWidth;
      return out;
    }, vat);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + (vat ? 'vat' : 'no') + '.png' });
    const eq = (n, got, exp) => ck(name + ': ' + n, JSON.stringify(got) === JSON.stringify(exp), { got, exp }), has = (n, s, q) => ck(name + ': ' + n, s.includes(q), s.slice(0, 900));
    const w = want;
    eq('the books agree with the worked example', r.books.net, w.net);
    eq('Profit and targets', r.pt, { till: 1442, gross: w.gross, run: w.run, net: w.net, oil: w.oil, maize: 60, below: 0 });
    eq('Profit and targets equals Profit and Loss', [r.pt.gross, r.pt.run, r.pt.net], [r.books.gross, r.books.run, r.books.net]);
    eq('main dashboard, whole shop', r.dash, r.books.net); eq('main dashboard, one branch', r.dashB, w.dashB);
    eq('staff profit', r.staff, w.sales); eq('staff sales still match the tills', r.staffRev, 1442);
    eq('Morning report', r.morning, { profit: w.sales, rev: 1442, oil: w.oil });
    eq('branches', r.br, { all: w.sales, b1: 60 }); eq('best sellers', r.best, { oil: w.oil, maize: 60, rev: 1265 });
    has('Blaze monthly summary', r.blaze, 'Left after running costs: N$' + w.net + '.00'); eq('price what if', r.whatif, w.oil);
    eq('an old sale with no tax record', [r.oldLines, r.oldProfit], w.old);
    has('the page shows the profit', r.page, 'N$' + w.net + '.00'); has('the page explains it', r.page, 'same way as in Profit and Loss'); eq('nothing is cut off', r.wide, 0);
    ck(name + ': VAT is named only when registered', /excluding VAT/i.test(r.page) === vat, r.page.slice(0, 900));
    await ctx.close();
  };
  await Promise.all([run('VAT registered', true, { net: 360, gross: 620, run: 260, sales: 480, oil: 440, dashB: 460, old: [[30, 40], 70] }), run('not registered', false, { net: 519, gross: 812, run: 293, sales: 642, oil: 605, dashB: 619, old: [[30, 55], 85] })]);
  await b.close(); console.log('\n' + good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.stack); process.exit(1); });

// End of day, the monthly report and the report for any dates must give the same profit as Profit and Loss, and saved older copies must not change.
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
      // a report saved by an older version: its figures must stay as they were saved
      const old = { type: 'monthly', version: 1, interim: false, periodKey: '2026-01', label: 'January 2026', periodStart: '2026-01-01', periodEnd: '2026-01-31', branchId: 'all', branchName: 'Whole shop', generatedAt: '2026-02-01T08:00:00.000Z', generatedBy: 'Owner', shopName: 'Test', figures: { revenue: 1150, cogs: 600, grossProfit: 550, expensesTotal: 230, netProfit: 320, salesCount: 3, payments: { cash: 1150 }, vat: { rate: 15, output: 150, input: 30, net: 120 }, expenseRows: [{ category: 'Rent', amount: 230 }], productRows: [{ name: 'Cooking oil', qty: 10, revenue: 1150, profit: 550 }] } };
      await R.reports.doc('monthly-2026-01-all').set(JSON.parse(JSON.stringify(old))); await wait(300);
      const G = await T.acctGather(), B = T.acctBuild(G), pl = T.acctView(G, B, t, t).pl; out.books = { net: pl.net / 100, rev: pl.revenue / 100, gross: pl.grossProfit / 100, run: pl.opex / 100, vat: T.acctView(G, B, t, t).vat.outputVat / 100 };
      out.sum = Math.round(S.sales.reduce((a, s) => a + s.total, 0) * 100) / 100; out.till = Object.values(T.tillTotals(null).totals).reduce((a, q) => a + q, 0);
      out.eod = T.btEodFigures(t); out.live = T.computeReportFigures(new Date(t + 'T00:00:00'), new Date(new Date(t + 'T00:00:00').getTime() + 86400000)); out.any = T.customReportFigures(t, t, 'all'); out.branch = T.customReportFigures(t, t, 'b1');
      T.generateInterimReports(); await wait(300); const rec = S.reports.find(x => x.interim && x.branchId === 'all'); out.month = rec.figures; out.csv = T.reportCsv(rec); out.mail = T.reportSendCtx(rec).shortText('');
      const txt = f => { f(); const s = [...document.querySelectorAll('.sheet')].pop(), v = s.innerText; T.closeModal(); return v; };
      out.eodPage = txt(() => T.openEodSheet()); out.eodText = T.btEodText(T.btEodFigures(t)); out.recPage = txt(() => T.openReportDetailSheet(rec)); out.anyPage = txt(() => T.openCustomReportSheet());
      const orec = S.reports.find(x => x.periodKey === '2026-01'); out.oldPage = txt(() => T.openReportDetailSheet(orec)); out.oldCsv = T.reportCsv(orec); out.oldSame = JSON.stringify(orec.figures) === JSON.stringify(old.figures);
      out.blaze = T.docEndDayRequest('end of day').lines.join(' | ');
      await T.ensureJsPDF(); const d = await T.reportRecordPdf(rec), d2 = await T.reportRecordPdf(orec), d3 = await T.customReportPdf(t, t, 'b1'); out.pdf = d.output('datauristring').split(',')[1]; out.pdfOld = d2.output('datauristring').split(',')[1]; out.pdfB = d3.output('datauristring').split(',')[1];
      return out;
    }, vat);
    const near = (a, c) => Math.abs(a - c) < 0.006, m = v => 'N$' + Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','), K = r.books, W = m(want);
    ck(name + ': Profit and Loss gives ' + W + ', worked out by hand', near(K.net, want), K);
    ck(name + ': End of day profit agrees', near(r.eod.net, K.net) && near(r.eod.gross, K.gross) && near(r.eod.expenses, K.run), { net: r.eod.net, gross: r.eod.gross, exp: r.eod.expenses });
    ck(name + ': End of day total sales is still what the till took (' + m(r.sum) + ')', near(r.eod.revenue, r.sum) && near(r.sum, r.till), [r.eod.revenue, r.sum, r.till]);
    for (const [n, f] of [['the monthly report', r.month], ['the report for any dates', r.any], ['the dashboard report', r.live]]) ck(name + ': ' + n + ' agrees (sales, gross profit, costs, profit)', near(f.netProfit, K.net) && near(f.revenue, K.rev) && near(f.grossProfit, K.gross) && near(f.expensesTotal, K.run), { rev: f.revenue, gross: f.grossProfit, exp: f.expensesTotal, net: f.netProfit });
    ck(name + ': sales less cost of sales is gross profit in the report', near(r.month.revenue - r.month.cogs, r.month.grossProfit), r.month);
    ck(name + ': VAT on sales in the report is the VAT in the books', near(r.month.vat.output, K.vat), [r.month.vat, K.vat]);
    const inv = vat ? 200 : 230, pr = r.month.productRows; ck(name + ': profit by product adds up to the profit on till sales, VAT out', near(pr.reduce((a, x) => a + x.revenue, 0), K.rev - inv) && near(pr.reduce((a, x) => a + x.profit, 0), K.gross + 60 - inv), pr);
    ck(name + ': expenses by category still list everything spent (N$648)', near(r.month.expenseRows.reduce((a, x) => a + x.amount, 0), 648), r.month.expenseRows);
    ck(name + ': payments add up to the sales with VAT', near(Object.values(r.month.payments).reduce((a, x) => a + x, 0), r.sum + 230), r.month.payments);
    ck(name + ': a branch report takes only its own sales and expenses (N$' + (vat ? '40' : '37') + ')', near(r.branch.netProfit, vat ? 200 - 140 - 20 : 200 - 140 - 23), r.branch.netProfit);
    for (const [n, v] of [['End of day page', r.eodPage], ['End of day message', r.eodText], ['monthly report page', r.recPage], ['report for any dates page', r.anyPage], ['CSV', r.csv.replace(/([\d]+\.\d\d)/g, q => m(+q))], ['message', r.mail]]) ck(name + ': the ' + n + ' shows ' + W + (vat ? ' and says VAT is left out' : ''), v.includes(W) && (!vat || /exclud|without VAT|VAT in it/i.test(v)), v.slice(0, 900));
    ck(name + ': Blaze gives the same gross profit', r.blaze.replace(/,/g, '').includes(K.gross.toFixed(2)), r.blaze);
    ck(name + ': an older saved report is not changed and says so', r.oldSame && /N\$320\.00/.test(r.oldPage) && /saved before/i.test(r.oldPage) && /320\.00/.test(r.oldCsv) && /saved before/i.test(r.oldCsv), r.oldPage.slice(0, 500));
    if (process.env.PDF) for (const k of ['pdf', 'pdfOld', 'pdfB']) fs.writeFileSync(process.env.PDF + (vat ? '_vat_' : '_novat_') + k + '.pdf', Buffer.from(r[k], 'base64'));
    ck(name + ': the PDFs are made', r.pdf.length > 5000 && r.pdfOld.length > 5000 && r.pdfB.length > 5000);
    if (process.env.SHOT) { const s = async (f, n) => { await p.evaluate(f); await p.waitForTimeout(900); await p.screenshot({ path: process.env.SHOT + (vat ? '_vat_' : '_novat_') + n + '.png' }); await p.evaluate(() => window.__t.closeModal()); }; await s(() => window.__t.openEodSheet(), 'eod'); await s(() => window.__t.openReportDetailSheet(window.__t.State.reports.find(x => x.interim && x.branchId === 'all')), 'month'); await s(() => window.__t.openReportDetailSheet(window.__t.State.reports.find(x => x.periodKey === '2026-01')), 'old'); await s(() => window.__t.openCustomReportSheet(), 'any'); }
    await ctx.close();
  };
  // by hand, VAT 15%. Sales: oil 9 x 100, maize 2 x 100, discounted oil 207 / 1.15 = 180, invoice 200 = 1480. Goods: 9 x 60 + 140 + 120 = 800, broken 60. Costs: rent 200, water 20, held back 40 = 260. Profit 1480 - 860 - 260 = 360
  // not registered. Sales: 1035 + 200 + 207 + 230 = 1672. Goods 860. Costs: 230 + 23 + 40 = 293. Profit 519
  await Promise.all([run('VAT registered', true, 360), run('not registered', false, 519)]);
  await b.close(); console.log('\n' + good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();

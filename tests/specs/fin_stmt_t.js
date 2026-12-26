// Financial Statements: one shop worked out by hand to the cent, then random shops added up a second time from the raw records.
const { chromium } = require('playwright'); const fs = require('fs'); const boot = require('./biz_boot.js');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const fresh = async (vp) => { const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, serviceWorkers: 'block', deviceScaleFactor: 1 }); await ctx.route('**/jspdf.umd.min.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/../../jspdf.umd.min.js') }));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await boot(p); return p; };
  const p = await fresh();
  await p.evaluate(async () => {
    const T = window.__t, R = T.refs, now = new Date(), cur = now.toISOString(), lm = new Date(now.getFullYear(), now.getMonth() - 1, 10, 12), last = lm.toISOString(), k0 = T.todayKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    T.taxSetRegistration(true, '2020-01-01'); T.btSave({ acctOpening: { date: k0, cash: 1000, bank: 5000, wallet: 0, inventory: 2000, payables: 500 } });
    await R.products.doc('a').set({ name: 'A', sellPrice: 115, costPrice: 60, stockQty: 50, taxCategory: 'STANDARD' });
    await R.customers.doc('c1').set({ name: 'Cust', balance: 750 }); await R.suppliers.doc('s1').set({ name: 'Sup' });
    const sale = (id, at, q, m, x) => R.sales.doc(id).set(Object.assign({ items: [{ productId: 'a', name: 'A', qty: q, unitPrice: 115, cost: 60, lineTotal: q * 115, taxCategory: 'STANDARD' }], total: q * 115, cost: q * 60, paymentMethod: m, createdAt: at }, x || {}));
    await sale('s1', last, 2, 'cash'); await sale('s2', cur, 10, 'credit', { customerId: 'c1' }); await sale('s3', cur, -1, 'cash', { type: 'refund', refundOf: 's1' });
    await R.customers.doc('c1').collection('ledger').add({ type: 'charge', amount: 1150, note: 'Sale on credit', createdAt: cur }); await R.customers.doc('c1').collection('ledger').add({ type: 'payment', amount: 400, method: 'Bank transfer', createdAt: cur });
    await R.expenses.doc('e1').set({ category: 'Rent', amount: 300, paidFrom: 'Bank account', createdAt: cur }); await R.expenses.doc('e2').set({ category: 'Stock purchase', amount: 345, vat: 45, paidFrom: 'Cash drawer', createdAt: cur });
    await R.supplierInvoices.doc('i1').set({ supplierId: 's1', amount: 575, vat: 75, date: T.todayKey(), createdAt: cur }); await R.supplierPayments.doc('p1').set({ supplierId: 's1', amount: 200, method: 'Cash', date: T.todayKey(), createdAt: cur });
    await R.wastage.doc('w1').set({ productId: 'a', productName: 'A', qty: 2, unitCost: 10, createdAt: cur }); await new Promise(r => setTimeout(r, 400));
  });
  const F = await p.evaluate(async () => { const T = window.__t, G = await T.acctGather(), B = T.acctBuild(G), F = T.fsBuild(G, B, T.todayKey().slice(0, 8) + '01', T.todayKey()), o = {}; F.parts.forEach(q => (q.tables || [q]).forEach(t => t.rows.forEach(r => { if (!r.h) o[q.k + '|' + r.l] = r.a.map(x => x / 100); }))); return { o, checks: F.checks, fails: F.fails, prev: F.prev, eq: F.parts[2].rows.map(r => r.a.map(x => x / 100)) }; });
  const want = { 'pl|Total revenue (excluding VAT)': [900, 200], 'pl|Cost of goods sold': [-540, -120], 'pl|Stock wastage and shrinkage': [-20, 0], 'pl|Gross profit': [340, 80], 'pl|Rent': [-300, 0], 'pl|Profit or loss for the period, before income tax': [40, 80],
    'fp|Inventories (at cost)': [2120, 1880], 'fp|Trade receivables (customers on credit)': [750, 0], 'fp|VAT claimable from NamRA': [120, 0], 'fp|Cash and cash equivalents': [5670, 6230], 'fp|Total assets': [8660, 8110], 'fp|Total equity': [7620, 7580], 'fp|Trade payables (suppliers)': [875, 500], 'fp|VAT payable to NamRA': [165, 30], 'fp|Total liabilities': [1040, 530], 'fp|Total equity and liabilities': [8660, 8110],
    'cf|Stock wastage (no cash was paid out)': [20, 0], 'cf|Change in inventories': [-260, 120], 'cf|Change in trade receivables': [-750, 0], 'cf|Change in VAT claimable': [-120, 0], 'cf|Change in trade payables': [375, 0], 'cf|Change in VAT payable': [135, 30], 'cf|Net cash from operating activities': [-560, 230], 'cf|Cash at the start of the period': [6230, 0], 'cf|Opening cash entered when the books started': [0, 6000], 'cf|Cash at the end of the period': [5670, 6230],
    'nt|Received from customers, less refunds': [285, 230], 'nt|Paid for stock and to suppliers': [-545, 0], 'nt|Paid for other running costs': [-300, 0] };
  Object.keys(want).forEach(k => ck(k.replace('|', ': ') + ' = ' + want[k].join(' and '), JSON.stringify(F.o[k]) === JSON.stringify(want[k]), F.o[k]));
  ck('changes in equity by hand', JSON.stringify(F.eq) === JSON.stringify([[0, 0, 0], [7500, 0, 7500], [0, 80, 80], [7500, 80, 7580], [7500, 80, 7580], [0, 0, 0], [0, 40, 40], [7500, 120, 7620]]), F.eq);
  ck('every check passes and nothing needs review', F.fails === 0 && F.checks.filter(c => c.level === 'ok').length >= 7 && !F.checks.some(c => c.level === 'warn' && !/twice|opening balances for suppliers/.test(c.text)), F.checks);
  ck('a changed figure is caught, not hidden', await p.evaluate(async () => { const T = window.__t, G = await T.acctGather(), B = T.acctBuild(G), F = T.fsBuild(G, B, T.todayKey().slice(0, 8) + '01', T.todayKey()); F.v.bs.totalAssets += 1; F.cash.operating += 1; F.eq.o1 += 1; F.v.pl.net += 1; return T.fsChecks(G, B, F).filter(c => c.level === 'fail').length >= 4; }));
  const pr = await p.evaluate(() => { const f = window.__t.fsPrevRange; return [f('2026-01-01', '2026-12-31'), f('2026-03-01', '2026-03-31'), f('2026-10-01', '2026-12-26'), f('2026-03-01', '2026-03-30'), f('2025-03-01', '2026-02-28'), f('2026-05-10', '2026-05-19')].map(x => x.from + ' ' + x.to); });
  ck('the period before is right (year, month, part quarter, short month, year ending February, any dates)', JSON.stringify(pr) === JSON.stringify(['2025-01-01 2025-12-31', '2026-02-01 2026-02-28', '2026-07-01 2026-09-26', '2026-02-01 2026-02-28', '2024-03-01 2025-02-28', '2026-04-30 2026-05-09']), pr);
  // the page
  await p.evaluate(() => window.__t.openFinancialStatements()); await p.waitForSelector('#fsBadge', { timeout: 15000 });
  ck('the page opens with the agreed badge', /agree with each other/.test(await p.textContent('#fsBadge')));
  ck('all six parts are on the page', (await p.$$('[data-fssec]')).length === 6);
  ck('no table is wider than a phone', await p.evaluate(() => [...document.querySelectorAll('.fs-t')].every(t => t.scrollWidth <= t.parentElement.clientWidth + 1)), await p.evaluate(() => [...document.querySelectorAll('.fs-t')].map(t => [t.scrollWidth, t.parentElement.clientWidth])));
  await p.click('[data-fs="cf"]'); ck('a tab shows one statement', await p.evaluate(() => [...document.querySelectorAll('[data-fssec]')].filter(s => s.style.display !== 'none').map(s => s.getAttribute('data-fssec')).join() === 'cf'));
  await p.click('[data-acper="lastyear"]'); await p.waitForTimeout(200); ck('Last year can be chosen', (await p.getAttribute('[data-acper="lastyear"]', 'aria-pressed')) === 'true');
  await p.click('[data-acper="month"]'); await p.click('[data-fs="all"]'); await p.click('#acViewDl'); await p.waitForSelector('#xpMail', { timeout: 10000 }); ck('Download offers the formats', true); await p.click('#xpNo');
  const pdf = await p.evaluate(async () => { const T = window.__t, G = await T.acctGather(), B = T.acctBuild(G), F = T.fsBuild(G, B, T.todayKey().slice(0, 8) + '01', T.todayKey()), d = T.fsDrawPdf(F, G, 'abc'); return { pages: d.getNumberOfPages(), uri: d.output('datauristring').split(',')[1] }; });
  if (process.env.PESA_SHOT) fs.writeFileSync(process.env.PESA_SHOT + 'fs.pdf', Buffer.from(pdf.uri, 'base64')); ck('the PDF is made', pdf.pages >= 3 && pdf.pages <= 8, pdf.pages);
  const ans = await p.evaluate(() => { const T = window.__t; return ['show my financial statements', 'financial statements', 'open the annual financial statements'].map(q => { const r = T.docRequest ? T.docRequest(q) : T.docFinStatementsRequest(q); return !!r && /Financial Statements/.test(r.text); }); }); ck('Blaze opens it when asked', ans.every(Boolean), ans);
  await p.context().close();
  // random shops: the test adds the raw records up itself
  await Promise.all([11, 22, 33].map(async seed => { const q = await fresh(); const r = await q.evaluate(async seed => {
    const T = window.__t, R = T.refs, S = T.State; let s = seed; const rnd = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); }, c = x => Math.round(x * 100), day = d => new Date(Date.now() - d * 864e5).toISOString();
    T.taxSetRegistration(true, '2020-01-01'); await R.customers.doc('c1').set({ name: 'C', balance: 0 }); await R.suppliers.doc('s1').set({ name: 'S' });
    const cats = ['STANDARD', 'ZERO_RATED', 'EXEMPT'], e = { from: 0, rev: 0, cost: 0, waste: 0, exp: 0, cash: 0, owe: 0, sup: 0, bal: 0 }, from = T.todayKey(new Date(Date.now() - 20 * 864e5)), jobs = [], inP = d => d <= 20;
    for (let i = 0; i < 80; i++) { const d = rnd(40), pr = 1 + rnd(20000) / 100, qt = 1 + rnd(4), tot = Math.round(pr * qt * 100) / 100, co = Math.round(tot * 60) / 100, m = ['cash', 'card', 'wallet', 'credit'][rnd(4)], cat = cats[rnd(3)], vat = cat === 'STANDARD' ? Math.round(c(tot) * 15 / 115) : 0, ref = i % 9 === 8 ? -1 : 1;
      jobs.push(R.sales.doc('r' + i).set({ items: [{ productId: 'z', name: 'Z', qty: ref * qt, unitPrice: pr, cost: co / qt, lineTotal: ref * tot, taxCategory: cat }], total: ref * tot, cost: ref * co, paymentMethod: m, customerId: m === 'credit' ? 'c1' : null, createdAt: day(d), type: ref < 0 ? 'refund' : undefined, refundOf: ref < 0 ? 'x' : undefined }));
      if (inP(d)) { e.rev += ref * (c(tot) - vat); e.cost += ref * c(co); } if (m === 'credit') e.owe += ref * c(tot); else e.cash += ref * c(tot); }
    for (let i = 0; i < 25; i++) { const d = rnd(40), a = 1 + rnd(50000) / 100, k = rnd(5);
      if (k === 0) { jobs.push(R.expenses.doc('e' + i).set({ category: 'Transport', amount: a, paidFrom: 'Cash drawer', createdAt: day(d) })); e.cash -= c(a); if (inP(d)) e.exp += c(a); }
      if (k === 1) { jobs.push(R.expenses.doc('e' + i).set({ category: 'Wages', amount: a, paidFrom: 'Bank', createdAt: day(d) })); e.cash -= c(a); if (inP(d)) e.exp += c(a); }
      if (k === 2) { jobs.push(R.supplierInvoices.doc('i' + i).set({ supplierId: 's1', amount: a, date: T.todayKey(new Date(day(d))), createdAt: day(d) })); e.sup += c(a); }
      if (k === 3) { jobs.push(R.supplierPayments.doc('p' + i).set({ supplierId: 's1', amount: a, method: 'Cash', date: T.todayKey(new Date(day(d))), createdAt: day(d) })); e.sup -= c(a); e.cash -= c(a); }
      if (k === 4) { jobs.push(R.customers.doc('c1').collection('ledger').add({ type: 'payment', amount: a, method: 'Cash', createdAt: day(d) })); e.owe -= c(a); e.cash += c(a); } }
    await Promise.all(jobs); await new Promise(z => setTimeout(z, 500));
    const G = await T.acctGather(), B = T.acctBuild(G), F = T.fsBuild(G, B, from, T.todayKey()), g = (k, l) => { const x = F.parts.find(q => q.k === k).rows.find(r => r.l === l); return x ? x.a[0] : 0; };
    const got = { rev: g('pl', 'Total revenue (excluding VAT)'), cost: -g('pl', 'Cost of goods sold'), exp: -g('pl', 'Total running costs'), net: g('pl', 'Profit or loss for the period, before income tax'), cash: g('fp', 'Cash and cash equivalents'), cashFlowEnd: g('cf', 'Cash at the end of the period'), owe: g('fp', 'Trade receivables (customers on credit)'), sup: g('fp', 'Trade payables (suppliers)'), gap: g('fp', 'Total assets') - g('fp', 'Total equity and liabilities') };
    const exp = { rev: e.rev, cost: e.cost, exp: e.exp, net: e.rev - e.cost - e.exp, cash: e.cash, cashFlowEnd: e.cash, owe: e.owe, sup: e.sup, gap: 0 }; return { got, exp, fails: F.fails, journals: B.journals.length };
  }, seed); ck('random shop ' + seed + ' (' + r.journals + ' journals) equals the raw records', JSON.stringify(r.got) === JSON.stringify(r.exp) && r.fails === 0, r); await q.context().close(); }));
  ck('no page errors', errs.length === 0, errs); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})();

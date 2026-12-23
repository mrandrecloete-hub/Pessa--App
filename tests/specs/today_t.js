// Today's actions on the dashboard: up to three jobs, most urgent first, each opens a page and changes nothing.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d).slice(0, 500)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__classicForce = true; }); await boot(p, { demo: true });
  await p.evaluate(async () => { const T = window.__t, R = T.refs, P = T.State.products, day = 864e5, now = Date.now();
    for (let i = 1; i < 25; i++) await R.sales.doc('s' + i).set({ items: [{ productId: P[0].id, name: P[0].name, qty: 4, unitPrice: 20, lineTotal: 80, cost: 10 }], total: 80, cost: 40, paymentMethod: 'cash', cashierName: 'Anna', createdAt: new Date(now - i * day).toISOString() });
    await R.products.doc(P[0].id).update({ stockQty: 0 }); await R.products.doc(P[1].id).update({ sellPrice: 5, costPrice: 10 });
    await R.customers.doc('m').set({ name: 'Maria', phone: '0811234567', balance: 850, createdAt: new Date(now - 50 * day).toISOString() });
    for (let i = 0; i < 2; i++) await R.tills.doc('t' + i).set({ status: 'closed', cashierName: 'Anna', openedAt: new Date(now - (i + 1) * day).toISOString(), closedAt: new Date(now - (i + 1) * day + 36e5).toISOString(), variance: -60 }); });
  await p.waitForTimeout(500);
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#ldToday [data-ta]')].map(r => r.innerText.replace(/\s+/g, ' ')));
  await p.evaluate(() => { window.__t.setTab('sell'); window.__t.setTab('dashboard'); }); await p.waitForTimeout(800);
  const r = await rows(); console.log('     ', r.join(' / '));
  ck('three actions show, most urgent first', r.length === 3 && /^1\. /.test(r[0]) && /Anna/.test(r[0]) && /out of stock/.test(r[1]) && /Maria owes/.test(r[2]), r);
  const snap = () => p.evaluate(() => JSON.stringify([window.__t.State.purchaseOrders, window.__t.State.products, window.__t.State.customers, window.__t.State.sales.length]));
  const before = await snap(); await p.click('#ldToday [data-ta="1"]'); await p.waitForTimeout(800);
  ck('the second action opens the order list and changes nothing', await p.evaluate(() => !!document.querySelector('#modalRoot .overlay')) && before === await snap());
  if (process.env.PESA_OUT) { await p.evaluate(() => window.__t.closeModal()); await p.waitForTimeout(7000); await p.locator('#ldToday').screenshot({ path: process.env.PESA_OUT + 'today.png' }); }
  await p.evaluate(() => { const T = window.__t; T.closeModal(); T.State.users.find(u => u.id === T.State.session.userId).role = 'cashier'; T.State.session.role = 'cashier'; });
  ck('a cashier never sees them', await p.evaluate(() => window.__t.ldTodayHtml() === ''));
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

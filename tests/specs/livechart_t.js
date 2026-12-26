// The dashboard and Finance charts move: they grow in, count to the real figures, follow new sales live, and open the records behind each part.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
const closeSheets = () => document.querySelectorAll('.overlay').forEach(o => o.parentNode.removeChild(o));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 384, height: 750 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__lcForce = true; });
  await require('./biz_boot.js')(p, { demo: true });
  await p.waitForSelector('#dgRisk'); await p.waitForTimeout(1500);
  // two sales today: cash and card
  await p.evaluate(async () => { const t = window.__t, pr = t.State.products[0], iso = new Date().toISOString();
    await t.refs.sales.doc().set({ total: 100, cost: 60, createdAt: iso, items: [{ productId: pr.id, name: pr.name, qty: 2, price: 50, cost: 30 }], paymentMethod: 'cash' });
    await t.refs.sales.doc().set({ total: 50, cost: 30, createdAt: iso, items: [{ productId: pr.id, name: pr.name, qty: 1, price: 50, cost: 30 }], paymentMethod: 'card' }); });
  await p.waitForTimeout(2000);
  const todayFinal = await p.textContent('[data-lcn="d:today"]');
  // a new sale: today's figure counts up to the new total instead of jumping
  await p.evaluate(async () => { const t = window.__t, pr = t.State.products[1]; await t.refs.sales.doc().set({ total: 200, cost: 120, createdAt: new Date().toISOString(), items: [{ productId: pr.id, name: pr.name, qty: 4, price: 50, cost: 30 }], paymentMethod: 'cash' }); });
  const seen = [];
  for (let i = 0; i < 24; i++) { seen.push(await p.evaluate(() => { const e = document.querySelector('[data-lcn="d:today"]'); return e ? e.textContent : ''; })); await p.waitForTimeout(60); }
  await p.waitForTimeout(1200);
  const after = await p.textContent('[data-lcn="d:today"]');
  const uniq = [...new Set(seen)];
  ck('today counts from the old figure to the new one', uniq.length >= 3 && uniq.includes(todayFinal) && seen[seen.length - 1] === after, { todayFinal, uniq, after });
  ck('today ends on the saved total', /350/.test(after.replace(/[\s,]/g, '')), after);
  const bar = await p.evaluate(() => { const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const e = document.querySelector('[data-lcb="d:bar:' + k + '"]'); return e ? +e.getAttribute('height') : -1; });
  ck("today's bar is drawn", bar > 0, bar);
  // tap the Cash part of the payment ring: the list total matches the ring
  const ringCash = await p.evaluate(() => { const e = document.querySelector('[data-lcn="d:pay:v:cash"]'); return e ? e.textContent : null; });
  await p.click('[data-dgpay="cash"][role="button"]');
  await p.waitForSelector('#lcClose');
  const cashSheet = await p.innerText('.overlay .sheet');
  ck('the cash list opens with the sales paid in cash', /2 sales/.test(cashSheet) && /300/.test(cashSheet.replace(/[\s,]/g, '')), cashSheet.slice(0, 300));
  ck('the cash list total matches the ring', !!ringCash && cashSheet.replace(/\s/g, '').includes(ringCash.replace(/\s/g, '')), { ringCash });
  await p.click('#lcClose'); await p.waitForTimeout(300);
  // tap the healthy part of the stock ring
  await p.click('[data-dgstk="good"][role="button"]');
  await p.waitForSelector('#lcClose');
  const rows = (await p.$$('.overlay [data-lcgo]')).length;
  ck('the healthy stock list shows the products', rows === 5, rows);
  await p.click('#lcClose'); await p.waitForTimeout(300);
  // a risk opens its records
  const go = await p.evaluateHandle(() => [...document.querySelectorAll('[data-riskgo]')].find(e => e.offsetParent) || null).then(h => h.asElement());
  if (go) { await go.click(); await p.waitForTimeout(400); ck('a risk opens its records', await p.evaluate(() => !!document.querySelector('.overlay .sheet')), ''); await p.evaluate(closeSheets); }
  ck('the charts fit the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.locator('#content').screenshot({ path: '/tmp/lc_dash.png' });
  // Finance dashboard counts in and follows a new expense while open
  await p.evaluate(() => window.__t.openFinanceDept()); await p.waitForSelector('.fx-dash');
  await p.waitForTimeout(1500);
  const net1 = await p.textContent('[data-lcn="f:k:net"]').catch(() => null);
  await p.evaluate(async () => { await window.__t.refs.expenses.doc().set({ amount: 40, category: 'Transport', note: 'Taxi', date: new Date().toISOString().slice(0, 10), createdAt: new Date().toISOString() }); });
  await p.waitForTimeout(2000);
  const net2 = await p.textContent('[data-lcn="f:k:net"]').catch(() => null);
  ck('the Finance page follows a new expense while open', !!net1 && !!net2 && net1 !== net2, { net1, net2 });
  ck('the Finance page fits the phone', await p.evaluate(() => { const s = document.querySelector('.fx-dash'); return s.scrollWidth <= s.clientWidth + 1; }));
  await p.locator('.fx-dash').screenshot({ path: '/tmp/lc_fin.png' });
  await p.evaluate(closeSheets);
  // the switch is in Text size and contrast
  await p.evaluate(() => window.__t.openDisplaySheet()); await p.waitForTimeout(300);
  ck('the moving charts switch is offered', !!(await p.$('#uiLc')), '');
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

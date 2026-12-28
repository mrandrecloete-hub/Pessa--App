// Moving a shop from the old web address to the new one with the real buttons: save the file at the old address, register at the new one, restore, compare.
// localhost and 127.0.0.1 are two different addresses to the browser, each with its own records, like the old and the new Pesa address.
const { chromium } = require('playwright'); const fs = require('fs'); const boot = require('./biz_boot.js');
let bad = 0, good = 0; const ck = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
const NEW = 'http://127.0.0.1:8933/index.html', PW = 'aaaa1111';
const facts = p => p.evaluate(async () => { const T = window.__t, S = T.State, l = await T.gatherLedgers(); const by = (a, f) => a.map(f).sort().join('|');
  return { company: S.company.regNumber || '', products: by(S.products.filter(x => !x.isMock), x => x.id + ':' + x.name + ':' + x.stockQty + ':' + x.sellPrice + ':' + x.costPrice), customers: by(S.customers, x => x.id + ':' + x.name + ':' + x.balance), ledger: JSON.stringify((l.c1 || []).map(x => [x.id, x.amount, x.type])), sales: by(S.sales, x => x.id + ':' + x.receiptNo + ':' + x.total), total: S.sales.reduce((t, x) => t + x.total, 0), expenses: by(S.expenses, x => x.id + ':' + x.amount), invoices: by(S.invoices, x => x.id + ':' + x.number + ':' + x.total) }; });
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block', acceptDownloads: true }), errs = [];
  c.on('page', p => p.on('pageerror', e => errs.push(e.message)));
  // the register page of an old address
  const r = await c.newPage(); await r.addInitScript(() => { window.__oldAddress = true; localStorage.setItem('pesaNoPreview', '1'); }); await r.goto('http://localhost:8933/index.html'); await r.waitForSelector('#rcCompanyName');
  ck('old address: the sign up page points to the new address', await r.getAttribute('#moveRegGo', 'href') === 'https://app.pesanamibia.com/'); ck('and fits the phone', await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await r.close();
  // a shop with records at the old address
  const o = await c.newPage(); await o.addInitScript(() => { window.__oldAddress = true; }); await boot(o, { name: 'Move Shop', pw: PW, demo: true });
  await o.evaluate(async () => { const T = window.__t, R = T.refs, now = new Date().toISOString(), d = now.slice(0, 10), me = T.State.session.userId;
    await R.customers.doc('c1').set({ name: 'Maria', phone: '0811234567', balance: 40, createdAt: now }); await R.customers.doc('c1').collection('ledger').doc('l1').set({ type: 'charge', amount: 40, createdAt: now, balanceAfter: 40 });
    for (let i = 0; i < 25; i++) await R.sales.doc('s' + i).set({ items: [{ productId: 'x', name: 'Bread', qty: 1, unitPrice: 15.99, cost: 9, lineTotal: 15.99 }], total: 15.99, cost: 9, paymentMethod: 'cash', cashierId: me, receiptNo: 'R' + i, createdAt: now });
    await R.expenses.doc('e1').set({ category: 'Rent', amount: 100.5, date: d, createdAt: now }); await R.invoices.doc('i1').set({ number: 'INV-1', billToName: 'M', status: 'unpaid', items: [], total: 40, dateStr: d, dueDateStr: d, createdAt: now });
    await R.users.doc('u2').set({ name: 'Anna Cashier', role: 'cashier', active: true, passHash: 'x', createdAt: now }); await R.company.set(Object.assign({}, T.State.company, { regNumber: 'CC/2020/1' })); await new Promise(f => setTimeout(f, 500)); });
  const before = await facts(o);
  await o.evaluate(() => { localStorage.removeItem('pesa_move_seen_' + (localStorage.getItem('pesa_active_ws_v1') || 'default')); window.__t.closeModal(); window.__t.moveNotice(window.__t.State.session.userId, 0); }); await o.waitForSelector('#mvSave', { timeout: 15000 });
  ck('old address: the owner is shown how to move', true); await o.screenshot({ path: '/tmp/move.png' }); ck('the button leads to the new address', await o.getAttribute('#mvOpen', 'href') === 'https://app.pesanamibia.com/');
  await o.click('#mvSave'); await o.waitForSelector('#apPass'); await o.fill('#apPass', PW); const dl = o.waitForEvent('download'); await o.locator('#apPass').press('Enter'); await o.waitForTimeout(200); const go = o.locator('#apGo, #apOk, #apSubmit'); if (await go.count()) await go.first().click().catch(() => {});
  const f = await (await dl).path(); ck('one tap and the password saves the whole shop in a file', JSON.parse(fs.readFileSync(f, 'utf8')).sales.length === 25);
  ck('it is not shown again the same day', await o.evaluate(async () => { window.__t.closeModal(); window.__t.moveNotice(window.__t.State.session.userId, 0); await new Promise(z => setTimeout(z, 300)); return !document.querySelector('#mvSave'); }));
  // the new address
  const n = await c.newPage(); await n.addInitScript(() => { localStorage.setItem('pesaNoPreview', '1'); }); await n.goto(NEW); await n.waitForSelector('#rcCompanyName'); ck('new address: starts empty and has no notice about moving', !(await n.$('#moveReg')));
  await n.fill('#rcCompanyName', 'Move Shop'); await n.fill('#rcOwnerPassword', PW); await n.fill('#rcOwnerPassword2', PW); await n.click('#rcSubmit'); await n.waitForSelector('#cnAgree'); await n.click('#cnAgree'); await n.click('#cnAccept'); await n.waitForSelector('.hero-card');
  await n.evaluate(() => { window.__t.btSave({ setupHidden: true }); window.__t.pfSave({ remindAt: Date.now() }); window.__t.moveNotice(window.__t.State.session.userId, 0); }); ck('the move steps never open there', !(await n.$('#mvSave')));
  await n.evaluate(() => { document.querySelectorAll('.overlay').forEach(x => x.remove()); window.__t.openSettingsSheet(); }); await n.setInputFiles('#stImportInput', f); await n.waitForSelector('#apPass'); await n.fill('#apPass', PW); await n.locator('#apPass').press('Enter'); await n.waitForTimeout(300); const g2 = n.locator('#apGo, #apOk, #apSubmit'); if (await g2.count()) await g2.first().click().catch(() => {});
  await n.waitForTimeout(800); await n.locator('.overlay button', { hasText: /^Restore$/ }).last().click(); await n.waitForFunction(() => window.__t.State.sales.length === 25, null, { timeout: 20000 }); await n.waitForTimeout(800);
  const after = await facts(n); for (const k in before) ck('the same after the move: ' + k, before[k] === after[k], [before[k], after[k]]);
  await n.reload(); await n.waitForFunction(() => window.__t && window.__t.State.sales.length === 25, null, { timeout: 20000 }); ck('still there after closing and opening', (await facts(n)).products === before.products);
  const st = await n.evaluate(() => window.__t.State.users.map(u => [u.name, u.role, !!u.passHash, u.active !== false])); ck('the worker is back and needs a new password', st.some(u => u[0] === 'Anna Cashier' && !u[2]), st); ck('one working owner', st.filter(u => u[1] === 'owner' && u[3]).length === 1, st);
  ck('the old address still has everything', JSON.stringify(await facts(o)) === JSON.stringify(before)); ck('no errors', !errs.length, errs);
  await b.close(); console.log('\n' + good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL broke ' + e.message.slice(0, 600)); process.exit(1); });

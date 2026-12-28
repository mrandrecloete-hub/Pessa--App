// The feedback reminder never comes right after signing up. It appears once, at the first sign in after 10 sales, then never again by itself.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName', 'Prompt Shop'); 
  await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit');
  await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card');
  // the setup guide is a different prompt; keep it out of the way so only the two we test are watched
  await p.evaluate(() => { window.__t.btSave({ setupHidden: true }); });
  // first session: a new shop is left alone
  await p.waitForTimeout(8000); ck('no reminder right after registering', !(await p.$('#prlater')) && !(await p.$('#pfSnack')));
  // the backup advice no longer shows on the dashboard (it lives in Settings)
  await p.evaluate(() => { window.__t.setTab('dashboard'); }); await p.waitForTimeout(500);
  ck('no backup advice on the dashboard', !(await p.$('#bkSafeBanner')));
  // the pilot form stays available by choice
  ck('the pilot form can still be opened by choice', await p.evaluate(() => { try { window.__t.handleDrawerAction('pilotform'); return !!document.querySelector('#pvGo'); } catch (e) { return false; } }));
  await p.evaluate(() => window.__t.closeModal());
  // a later session: nothing comes up by itself
  await p.reload().catch(() => p.waitForTimeout(500).then(() => p.reload())); await p.waitForSelector('.hero-card', { timeout: 15000 });   // the browser sometimes drops the first reload
  await p.evaluate(() => { window.__t.btSave({ setupHidden: true }); });
  await p.waitForTimeout(8000);
  ck('a later session has no pilot reminder', !(await p.$('#prlater')) && !(await p.$('#pfSnack')));
  ck('a later session has no backup banner', !(await p.$('#bkSafeBanner')));
  // after 10 sales (a refund is not one) it opens once
  const sell = n => p.evaluate(async n => { const T = window.__t; for (let i = 0; i < n; i++) await T.refs.sales.doc().set({ items: [{ name: 'Bread', qty: 1, unitPrice: 10 }], total: 10, cost: 5, paymentMethod: 'cash', cashierId: T.State.session.userId, createdAt: new Date().toISOString() }); }, n);
  const again = async () => { await p.reload().catch(() => p.waitForTimeout(500).then(() => p.reload())); await p.waitForSelector('.hero-card', { timeout: 15000 }); return p.waitForSelector('#prlater', { timeout: 9000 }).then(() => true).catch(() => false); };
  await sell(9); await p.evaluate(() => window.__t.refs.sales.doc().set({ refundOf: 'x', items: [], total: -10, cost: 0, paymentMethod: 'cash', createdAt: new Date().toISOString() })); await p.waitForTimeout(400);
  ck('9 sales and a refund: still no reminder', !(await again()));
  await sell(1); await p.waitForTimeout(400); const pilot = await again(); ck('after 10 sales the reminder opens', pilot); if (pilot) await p.click('#prlater');
  ck('and only once', !(await again()));
  ck('the saved flags are cleared', await p.evaluate(() => !Object.keys(localStorage).some(k => /^pesa_welcome_/.test(k) && /pf/.test(localStorage.getItem(k)))));
  // an existing user (never marked) is never prompted
  await p.evaluate(() => { Object.keys(localStorage).filter(k => /^pesa_welcome_/.test(k)).forEach(k => localStorage.removeItem(k)); });
  await p.reload().catch(() => p.waitForTimeout(500).then(() => p.reload())); await p.waitForSelector('.hero-card', { timeout: 15000 });   // the browser sometimes drops the first reload
  await p.waitForTimeout(7000);
  ck('a person who registered long ago gets no prompt', !(await p.$('#prlater')) && !(await p.$('#bkSafeBanner')));
  ck('no page errors', errs.length === 0, errs);
  console.log(fail ? 'FAILED ' + fail : 'ALL OK'); await b.close(); process.exit(fail ? 1 : 0);
})();

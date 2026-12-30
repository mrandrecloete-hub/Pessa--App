// Nobody is signed out automatically: not after hours without use, not after closing the app for weeks, and an old saved choice no longer counts.
const { chromium } = require('playwright'); const BASE = process.env.PESA_BASE || 'http://localhost:8933/index.html';
let bad = 0; const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:'block' }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await c.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} }); await p.clock.install();
  await p.goto(BASE); await p.waitForSelector('#rcCompanyName'); await p.fill('#rcCompanyName', 'Kudu Shop'); await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit'); await p.waitForSelector('#cnAgree', { timeout:20000 }); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card');
  const inn = () => p.evaluate(() => !!(window.__t && window.__t.State.session)), logged = () => p.evaluate(() => window.__t.State.auditLog.some(a => /automatically|sign in expired/.test(a.summary || '')));
  await p.evaluate(() => { const t = window.__t; t.State.settings = Object.assign({}, t.State.settings, { autoLogoutMin:5 }); return t.refs.settings.set(t.State.settings); });
  await p.clock.fastForward('10:00:00'); await p.waitForTimeout(500); ok(await inn() && !(await logged()), 'still signed in after 10 hours without use, also with an old saved time');
  await p.clock.fastForward(20 * 86400000); await p.waitForTimeout(500); ok(await inn(), 'still signed in after 20 days open');
  await p.reload(); await p.waitForSelector('.hero-card', { timeout:20000 }).catch(() => {}); ok(await inn() && !(await logged()), 'still signed in after opening the app again');
  await p.evaluate(() => { const s = Object.keys(localStorage).find(k => /^pesa_session_v2/.test(k)), o = JSON.parse(localStorage.getItem(s)); o.at -= 40 * 86400000; o.last = o.at; localStorage.setItem(s, JSON.stringify(o)); });
  await p.reload(); await p.waitForSelector('.hero-card', { timeout:20000 }).catch(() => {}); ok(await inn(), 'still signed in when the app was closed for 40 days');
  await p.evaluate(() => { window.__t.closeModal(); window.__t.openSecuritySheet(); }); await p.waitForSelector('#secIdle'); ok(await p.inputValue('#secIdle') === '0' && /stay signed in until they press Log out/.test(await p.innerText('#modalRoot')), 'Security check says it is off');
  await p.selectOption('#secIdle', '5'); await p.waitForTimeout(300); await p.evaluate(() => window.__t.closeModal()); await p.clock.fastForward('06:00'); await p.waitForTimeout(500); ok(!(await inn()), 'an owner who wants it can still turn it on');
  ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 400)); process.exit(1); });

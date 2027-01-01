// A new business asks for access, the owner approves, and the app opens by itself. Runs against a stand in server with its own throwaway key.
// PESA_BASE and PESA_APP let the same spec check RoyalStay and Hospitality.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const BASE = process.env.PESA_BASE || 'http://localhost:8933/index.html', APP = process.env.PESA_APP || 'pesa', OUT = process.env.PESA_OUT || '', SRV = 'https://acc.test/access';
let bad = 0; const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  let dir = __dirname; while(!fs.existsSync(path.join(dir, 'supabase'))) dir = path.dirname(dir);
  const { mkAccess } = await import(path.join(dir, 'tests/access_mock.mjs')), h = await mkAccess();
  const b = await chromium.launch(), errs = []; let net = true;
  const ctx = async o => { const c = await b.newContext(Object.assign({ viewport:{ width:390, height:844 } }, o)); await c.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} window.open = u => { (window.__opened = window.__opened || []).push(u); return null; }; });
    await c.route(SRV + '**', async r => { if(!net) return r.abort(); const q = r.request(), x = await h.call(new URL(q.url()).searchParams.get('a'), JSON.parse(q.postData() || '{}')); r.fulfill({ status:x.status, headers:{ 'access-control-allow-origin':'*' }, contentType:'application/json', body:JSON.stringify(x.body) }); }); return c; };
  const page = async (c, hash) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + (hash || '')); await p.waitForSelector('.regpage'); await p.evaluate(o => window.__t.setAcc(o), { server:SRV, pub:h.pub }); return p; };
  const fill = async (p, o) => { for(const [k, v] of Object.entries(o)) await p.fill('#' + k, v); };
  const last = () => [...h.rows.values()].pop(), register = async (p, n) => { if(n) await p.fill('#rcCompanyName', n); await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit'); await p.waitForSelector('#cnAgree', { timeout:20000 }); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForFunction(() => window.__t.State.session && window.__t.State.company); };

  // 1. WhatsApp
  let c = await ctx(), p = await page(c); await p.waitForSelector('#accBox');
  ok(await p.$('#rcSubmit') === null && await p.$('#rcOwnerPassword') === null, 'a visitor cannot sign up, only ask');
  ok(await p.$('[data-joinsync]') !== null, 'staff can still join a shop that is already registered');
  ok(await p.$('#accBox #rcCountry') !== null && await p.$('#accBox #rcLang') !== null, 'country and language are on the ask for access page');
  await p.fill('#accBiz', 'Kept'); await p.selectOption('#rcCountry', 'BW'); await p.selectOption('#rcLang', 'af'); await p.waitForTimeout(1200);
  ok(await p.inputValue('#accBiz') === 'Kept' && await p.inputValue('#rcLang') === 'af' && await p.inputValue('#rcCountry') === 'BW', 'changing the language keeps what was chosen and typed');
  await p.selectOption('#rcLang', 'en'); await p.waitForTimeout(800); await p.selectOption('#rcCountry', 'NA'); await p.fill('#accBiz', '');
  await p.screenshot({ path:OUT + 'acc_ask_' + APP + '.png', fullPage:true });
  await p.click('#accWa'); ok(/business name/.test(await p.textContent('#accErr')), 'names are needed');
  await fill(p, { accBiz:'Kudu Shop', accName:'Anna' }); await p.click('#accWa'); ok(/WhatsApp number/.test(await p.textContent('#accErr')), 'a WhatsApp number is needed');
  await p.fill('#accPhone', '081 234 5678'); await p.click('#accWa'); ok(/agreement/.test(await p.textContent('#accErr')) && h.rows.size === 0, 'nothing is sent before the agreement is accepted');
  await p.click('#accTerms'); await p.waitForSelector('#lgBack'); ok((await p.evaluate(() => document.querySelector('#lgBack').closest('.sheet, .overlay, .modal, body > div').textContent.length)) > 500, 'the user agreement can be read first');
  await p.evaluate(() => window.__t.closeModal()); ok(await p.inputValue('#accBiz') === 'Kudu Shop', 'what was typed is still there after reading');
  await p.check('#accAgree'); await p.click('#accWa'); await p.waitForSelector('#accCheck');
  const id = (await p.evaluate(() => window.__opened[0])); ok(id.startsWith('https://wa.me/264836768512?text=') && /approve\.html#[A-Z2-9]{8}$/.test(decodeURIComponent(id)) && /Kudu Shop/.test(decodeURIComponent(id)), 'WhatsApp opens with the message and the approval page', id);
  await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).sent, 'pesa_access_v1_' + APP); ok(h.rows.size === 1 && last().status === 'pending' && last().app === APP, 'the request reached the server', last());
  await p.click('#accCheck'); await p.waitForTimeout(300); ok(await p.$('#rcSubmit') === null, 'not approved yet: still closed');
  await p.screenshot({ path:OUT + 'acc_wait_' + APP + '.png', fullPage:true });
  net = false; await p.click('#accCheck'); await p.waitForSelector('#accNet:not([hidden])'); ok(true, 'without internet it says so and keeps the request'); net = true;
  await p.evaluate(k => { const r = JSON.parse(localStorage.getItem(k)); r.pass = 'PESA1.eyJ2IjoxfQ.AAAA'; localStorage.setItem(k, JSON.stringify(r)); window.__t.accInit(); }, 'pesa_access_v1_' + APP); await p.waitForTimeout(200); ok(await p.evaluate(() => !window.__t.accReady()), 'a made up pass is not accepted');
  await h.call('approve', { id:last().id, days:14 }, 'good'); await p.waitForSelector('#rcSubmit', { timeout:15000 }); ok(await p.inputValue('#rcCompanyName') === 'Kudu Shop', 'after approval the sign up opens by itself, with the name filled in');
  await register(p); const st = await p.evaluate(async () => { await window.__t.licRefresh(); return { s:window.__t.licStatus(), pass:!!window.__t.State.settings.accessPass, acc:window.__t.accGet(), plan:(await window.__t.licVerify(window.__t.State.settings.accessPass)).payload || null }; });
  ok(st.s.state === 'trial' && (st.s.daysLeft === 14 || st.s.daysLeft === 15), 'the 14 day trial comes from the approval', st.s); ok(st.pass && !st.acc.pass && !st.plan, 'one approval, one business, and a pass is never a paid licence', st);
  const later = async (q, d) => q.evaluate(async d => { const T = window.__t, N = Date.now; Date.now = () => N() + d * 864e5; try{ await T.licRefresh(); const s = T.licStatus(); T.licRenderGate(s); return { s, gate:!!document.getElementById('licGate'), text:(document.getElementById('licGate') || {}).textContent }; } finally{ Date.now = N; } }, d);
  let g = await later(p, 13); ok(g.s.state === 'trial' && !g.gate, 'day 13: still open', g); g = await later(p, 16); ok(g.s.state === 'expired' && g.gate && /trial has ended/.test(g.text), 'day 16: locked, records stay safe', g);
  ok(/WhatsApp/.test(g.text), 'the lock shows how to reach us', g.text); await p.screenshot({ path:OUT + 'acc_lock_' + APP + '.png' });
  await c.close();

  // 2. email, link on another device, no end date
  c = await ctx(); p = await page(c); await fill(p, { accBiz:'Oryx Shop', accName:'Ben', accMail:'nope' }); await p.check('#accAgree'); await p.click('#accEm'); ok(/email/.test(await p.textContent('#accErr')), 'a wrong email address is stopped');
  await p.fill('#accMail', 'ben@oryx.na'); await p.click('#accEm'); await p.waitForSelector('#accCheck'); await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).sent, 'pesa_access_v1_' + APP); ok(h.sent.length === 1 && h.sent[0].replyTo === 'ben@oryx.na' && !(await p.evaluate(() => window.__opened)), 'by email: the owner gets an email, no WhatsApp');
  const r = await h.call('approve', { id:last().id, days:0 }, 'good'), hash = '#' + r.body.link.split('#')[1]; await c.close();
  c = await ctx(); p = await page(c, hash); await p.waitForSelector('#rcSubmit', { timeout:8000 }); ok(!(await p.evaluate(() => location.hash)), 'the approval link opens the sign up on another device and leaves the address bar'); await register(p);
  g = await later(p, 400); ok(g.s.state === 'off' && !g.gate, 'access without an end date never locks', g); await c.close();
  c = await ctx(); p = await page(c, '#open=' + 'f'.repeat(64)); await p.waitForTimeout(500); ok(await p.$('#accBox') !== null, 'a made up link opens nothing');
  // 3. refused, then asks again
  await fill(p, { accBiz:'X', accName:'Y', accPhone:'0811111111' }); await p.check('#accAgree'); await p.click('#accWa'); await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).sent, 'pesa_access_v1_' + APP); await h.call('refuse', { id:last().id }, 'good'); await p.click('#accCheck'); await p.waitForSelector('#accWa'); ok(/not approved/.test(await p.textContent('#accBox')), 'a refused visitor is told and can ask again');
  await c.close(); ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 500)); process.exit(1); });

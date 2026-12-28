// Log in to the shop from another device: the owner turns it on, then the owner and an employee log in on new devices with no cloud details at all.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); const cloudMock = require('./cloud_mock.js'); const path = require('path');
(async () => {
  const { mkAccount } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'account_mock.mjs')).href);
  const acct = mkAccount(), cloud = cloudMock({ step:1 }); let fails = 0, tooBig = 0; const errors = [];
  const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if(!c) fails++; };
  const br = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath:process.env.CHROMIUM_PATH } : {});
  async function device(vw){
    const ctx = await br.newContext({ viewport:vw || { width:390, height:800 }, serviceWorkers:'block' });
    await ctx.route('**/functions/v1/account*', async r => { const q = r.request(), u = new URL(q.url()); if(q.method() === 'OPTIONS') return r.fulfill({ status:204 }); const o = await acct.call(u.searchParams.get('a'), JSON.parse(q.postData() || '{}'), q.method()); await r.fulfill({ status:o.status, contentType:'application/json', body:JSON.stringify(o.body) }); });
    await ctx.route('**/rest/v1/pesa_docs*', r => { const q = r.request();   // the real table refuses a record of 2 MB or more
      if(q.method() === 'POST' && JSON.parse(q.postData()).some(w => w.data && JSON.stringify(w.data).length >= 2000000)){ tooBig++; return r.fulfill({ status:400, contentType:'application/json', body:'{"message":"pesa_size"}' }); }
      return cloud.handler(r); });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); return p;
  }
  const click = (p, s) => p.evaluate(s2 => document.querySelector(s2).click(), s);
  // the shop's own device
  const a = await device(); await boot(a, { name:'Mula Test Shop', pw:'ownerpass99', demo:true, owner:'Bjorn', email:'own@shop.com' });
  // large pictures like a real shop's logo and letterhead: random bytes, so they pack no better than a PNG
  const pic = 'data:image/png;base64,' + require('crypto').randomBytes(1100000).toString('base64');
  await a.evaluate(async v => { const T = window.__t; T.State.settings.logoSrcDataUrl = v; await T.refs.settings.set(T.State.settings); }, pic);
  await a.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-acct', 'open'); document.body.appendChild(b); b.click(); b.remove(); });
  await a.waitForSelector('#alSend'); await a.click('#alSend'); await a.waitForTimeout(500);
  ok(acct.sent.length === 1 && acct.sent[0].to === 'own@shop.com', 'the code is emailed to the owner');
  await a.fill('#alCode', '123456'); await a.fill('#alPass', 'wrong-password'); await a.click('#alOnGo'); await a.waitForTimeout(800);
  ok(acct.rows.size === 0, 'a wrong Pesa password does not turn it on');
  await a.fill('#alPass', 'ownerpass99'); await a.click('#alOnGo');
  await a.waitForSelector('[data-alset], #alAgain', { timeout:60000, state:'attached' });
  ok(acct.rows.has('own@shop.com|'), 'log in is on');
  await a.waitForTimeout(800); ok(acct.sent.length === 2 && acct.sent[1].to === 'own@shop.com' && /recovery key/i.test(acct.sent[1].subject), 'the recovery key is emailed when it is turned on');
  const stored = JSON.stringify([...cloud.store.values()]); ok(cloud.store.size > 5 && !stored.includes('Maize Meal') && !stored.includes('Mula Test Shop'), 'the shop is copied online, locked', cloud.store.size);
  const rec = await a.evaluate(() => document.querySelector('.sheet').textContent); ok(/[A-Z0-9]{4}(-[A-Z0-9]{4}){4}/.test(rec), 'the recovery key is shown');
  // an employee gets a log in from the owner
  await a.evaluate(async () => { const r = window.__t.refs.users.doc(); await r.set({ name:'Maria Shilongo', role:'cashier', passHash:'x', active:true, createdAt:new Date().toISOString() }); });
  await a.evaluate(() => { window.closeModalAll && 0; }); await a.keyboard.press('Escape'); await a.waitForTimeout(400);
  await a.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-acct', 'open'); document.body.appendChild(b); b.click(); b.remove(); });
  await a.waitForSelector('[data-alset]'); await a.click('[data-alset]'); await a.fill('[data-alpw]', 'maria-works-2026'); await a.click('[data-alsave]'); await a.waitForTimeout(2500);
  ok(acct.rows.has('own@shop.com|maria shilongo'), 'the employee has a log in');
  // the owner on a brand new device
  const b = await device({ width:1200, height:800 }); await b.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await b.goto('http://localhost:8933/index.html'); await b.waitForSelector('[data-acctlogin]'); await click(b, '[data-acctlogin]');
  await b.waitForSelector('#alEmail'); ok(!(await b.$('#jsUrl')) && !/Supabase/i.test(await b.evaluate(() => document.querySelector('.sheet').textContent)), 'no cloud details are asked for');
  await b.fill('#alEmail', 'own@shop.com'); await b.fill('#alPass', 'not-the-password'); await b.click('#alGo'); await b.waitForSelector('#alMsg:has-text("not right")', { timeout:30000 }); ok(true, 'a wrong password is refused');
  await b.fill('#alPass', 'ownerpass99'); await b.click('#alGo');
  await b.waitForSelector('#cnAgree, .hero-card', { timeout:90000 }); if(await b.$('#cnAgree')){ await b.click('#cnAgree'); await b.click('#cnAccept'); }
  await b.waitForSelector('.hero-card', { timeout:30000 });
  const got = await b.evaluate(() => { const S = window.__t.State; return { co:S.company && S.company.companyName, n:S.products.length, who:S.session && S.session.role }; });
  ok(got.co === 'Mula Test Shop' && got.n === 5 && got.who === 'owner', 'the owner is in the same shop on the new device', got);
  ok(tooBig === 0 && await b.evaluate(v => window.__t.State.settings.logoSrcDataUrl === v, pic), 'large pictures arrive whole and within the size limit', { tooBig });
  // the employee on another new device
  const c = await device(); await c.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await c.goto('http://localhost:8933/index.html'); await c.waitForSelector('[data-acctlogin]'); await click(c, '[data-acctlogin]');
  await c.waitForSelector('[data-alwho="staff"]'); await c.click('[data-alwho="staff"]'); await c.waitForSelector('#alName');
  await c.fill('#alEmail', 'Own@Shop.com'); await c.fill('#alName', 'maria shilongo'); await c.fill('#alPass', 'maria-works-2026'); await c.click('#alGo');
  await c.waitForFunction(() => window.__t.State.session, null, { timeout:90000 });
  const cs = await c.evaluate(() => { const S = window.__t.State; return { co:S.company.companyName, who:S.session.name, role:S.session.role }; });
  ok(cs.who === 'Maria Shilongo' && cs.role === 'cashier' && cs.co === 'Mula Test Shop', 'the employee is in as herself', cs);
  // forgot password: the emailed link, then the recovery key and a new password, on a new device
  const key = await a.evaluate(() => JSON.parse(localStorage.getItem('pesa_sync_cfg_v1'))[localStorage.getItem('pesa_active_ws_v1') || 'default'].code);
  const before = acct.sent.length; await acct.call('forgot', { email:'own@shop.com' });
  const hash = /#reset=\S+/.exec(acct.sent[before].text)[0];
  const d = await device(); await d.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await d.clock.install({ time:1800000000000 }).catch(() => {});
  await d.goto('http://localhost:8933/index.html' + hash); await d.clock.runFor(3000).catch(() => {}); await d.waitForSelector('#alKey', { timeout:30000 });
  await d.fill('#alKey', key); await d.fill('#alNew', 'brand-new-pass-7'); await d.fill('#alNew2', 'brand-new-pass-7'); await d.clock.resume(); await d.click('#alReset');
  await d.waitForFunction(() => window.__t.State.session, null, { timeout:90000 });
  ok(await d.evaluate(() => window.__t.State.session.role === 'owner' && window.__t.State.company.companyName === 'Mula Test Shop'), 'after the reset the owner is in the shop');
  const e = await device(); await e.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(x){} });
  await e.goto('http://localhost:8933/index.html'); await e.waitForSelector('[data-acctlogin]'); await click(e, '[data-acctlogin]'); await e.waitForSelector('#alEmail');
  await e.fill('#alEmail', 'own@shop.com'); await e.fill('#alPass', 'brand-new-pass-7'); await e.click('#alGo');
  await e.waitForSelector('#cnAgree, .hero-card', { timeout:90000 }); ok(true, 'and the new password logs in');
  // removed staff lose the log in
  await a.evaluate(async () => { const T = window.__t, u = T.State.users.find(x => x.name === 'Maria Shilongo'); await T.refs.users.doc(u.id).update({ active:false }); });
  await a.keyboard.press('Escape'); await a.waitForTimeout(22000);
  ok(!acct.rows.has('own@shop.com|maria shilongo'), 'a removed employee cannot log in any more');
  ok(!errors.length, 'no page errors', errors.slice(0, 3));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await br.close(); process.exit(fails ? 1 : 0);
})();

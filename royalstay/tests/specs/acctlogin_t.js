// Log in to the shop from another device: the owner turns it on, then the owner and an employee log in on new devices with no cloud details at all.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); const cloudMock = require('./cloud_mock.js'); const path = require('path');
(async () => {
  const { mkAccount } = await import(require('url').pathToFileURL(path.join(__dirname, '..', '..', '..', 'tests', 'account_mock.mjs')).href);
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
  // the lodge's own device
  const a = await device(); await boot(a, { name:'Test River Lodge', pw:'ownerpass99', demo:true, owner:'Bjorn', email:'own@shop.com' });
  // large pictures like a real shop's logo and letterhead: random bytes, so they pack no better than a PNG
  const pic = 'data:image/png;base64,' + require('crypto').randomBytes(1100000).toString('base64');
  await a.evaluate(async v => { const T = window.__t; T.State.settings.logoSrcDataUrl = v; await T.refs.settings.set(T.State.settings); }, pic);
  await a.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-acct', 'open'); document.body.appendChild(b); b.click(); b.remove(); });
  await a.waitForSelector('#alSend'); await a.fill('#alEmail', 'own@shop.com'); await a.click('#alSend'); await a.waitForTimeout(500);
  ok(acct.sent.length === 1 && acct.sent[0].to === 'own@shop.com' && acct.sent[0].app === 'RoyalStay' && /RoyalStay/.test(acct.sent[0].subject) && !/Pesa|shop/.test(acct.sent[0].text), 'the code is emailed to the owner and names RoyalStay', acct.sent[0]);
  await a.fill('#alCode', '123456'); await a.fill('#alPass', 'wrong-password'); await a.click('#alOnGo'); await a.waitForTimeout(800);
  ok(acct.rows.size === 0, 'a wrong RoyalStay password does not turn it on');
  await a.fill('#alPass', 'ownerpass99'); await a.click('#alOnGo');
  await a.waitForSelector('[data-alset], #alAgain', { timeout:60000, state:'attached' });
  ok(acct.rows.has('royalstay:own@shop.com|'), 'log in is on');
  await a.waitForTimeout(800); ok(acct.sent.length === 2 && acct.sent[1].to === 'own@shop.com' && /recovery key/i.test(acct.sent[1].subject), 'the recovery key is emailed when it is turned on');
  const stored = JSON.stringify([...cloud.store.values()]); ok(cloud.store.size > 5 && !stored.includes('Maize Meal') && !stored.includes('Test River Lodge'), 'the lodge is copied online, locked', cloud.store.size);
  const rec = await a.evaluate(() => document.querySelector('.sheet').textContent); ok(/[A-Z0-9]{4}(-[A-Z0-9]{4}){4}/.test(rec), 'the recovery key is shown');
  // a booking made on the first device, with the guest's own details
  await a.evaluate(async () => { const T = window.__t, d = n => T.vAddDays(T.todayKey(), n); await T.vSave('hosRooms', 'r1', { name:'Kudu', type:'Double', capacity:2, rate:1000, rateBasis:'room', status:'clean', active:true }); await T.vSave('hosBookings', 'b1', { guestName:'Anna Example', idNo:'ID-TEST-77', roomId:'r1', roomName:'Kudu', status:'reserved', checkIn:d(3), checkOut:d(5), nightly:[1000, 1000], rate:1000, adults:2, payV:1, createdAt:new Date().toISOString() }); });
  await a.evaluate(() => window.__t.Sync.syncNow()); await a.waitForTimeout(1500);
  ok(!/Anna Example|ID-TEST-77/.test(JSON.stringify([...cloud.store.values()])), 'guest details are locked in the online copy');
  // an employee gets a log in from the owner
  await a.evaluate(async () => { const r = window.__t.refs.users.doc(); await r.set({ name:'Maria Shilongo', role:'cashier', passHash:'x', active:true, createdAt:new Date().toISOString() }); });
  await a.evaluate(() => { window.closeModalAll && 0; }); await a.keyboard.press('Escape'); await a.waitForTimeout(400);
  await a.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-acct', 'open'); document.body.appendChild(b); b.click(); b.remove(); });
  await a.waitForSelector('[data-alset]'); await a.click('[data-alset]'); await a.fill('[data-alpw]', 'maria-works-2026'); await a.click('[data-alsave]'); await a.waitForTimeout(2500);
  ok(acct.rows.has('royalstay:own@shop.com|maria shilongo'), 'the employee has a log in');
  // the owner on a brand new device
  const b = await device({ width:1200, height:800 }); await b.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await b.goto('http://localhost:8933/index.html'); await b.waitForSelector('[data-acctlogin]'); await click(b, '[data-acctlogin]');
  await b.waitForSelector('#alEmail'); ok(!(await b.$('#jsUrl')) && !/Supabase/i.test(await b.evaluate(() => document.querySelector('.sheet').textContent)), 'no cloud details are asked for');
  await b.fill('#alEmail', 'own@shop.com'); await b.fill('#alPass', 'not-the-password'); await b.click('#alGo'); await b.waitForSelector('#alMsg:has-text("not right")', { timeout:30000 }); ok(true, 'a wrong password is refused');
  await b.fill('#alPass', 'ownerpass99'); await b.click('#alGo');
  await b.waitForSelector('#cnAgree, .hero-card', { timeout:90000 }); if(await b.$('#cnAgree')){ await b.click('#cnAgree'); await b.click('#cnAccept'); }
  await b.waitForSelector('.hero-card', { timeout:30000 });
  const got = await b.evaluate(() => { const S = window.__t.State; return { co:S.company && S.company.companyName, n:S.products.length, who:S.session && S.session.role }; });
  ok(got.co === 'Test River Lodge' && got.n === 5 && got.who === 'owner', 'the owner is in the same lodge on the new device', got);
  ok(tooBig === 0 && await b.evaluate(v => window.__t.State.settings.logoSrcDataUrl === v, pic), 'large pictures arrive whole and within the size limit', { tooBig });
  await b.waitForFunction(() => window.__t.lgBk('b1'), null, { timeout:30000 }).catch(() => {});
  const bk = await b.evaluate(() => { const x = window.__t.lgBk('b1'); return x && [x.guestName, x.idNo, x.roomName]; }); ok(bk && bk.join() === 'Anna Example,ID-TEST-77,Kudu', 'the booking and its guest are there', bk);
  await b.evaluate(() => window.__t.vSave('hosBookings', 'b1', Object.assign({}, window.__t.lgBk('b1'), { status:'checkedin' }))); await b.evaluate(() => window.__t.Sync.syncNow());
  let seen = ''; for(let i = 0; i < 20 && seen !== 'checkedin'; i++){ await a.evaluate(() => window.__t.Sync.syncNow()); await a.waitForTimeout(700); seen = await a.evaluate(() => (window.__t.lgBk('b1') || {}).status); } ok(seen === 'checkedin', 'a check in on the new device shows on the first one', seen);
  // both devices offline for a moment, and each gives away the same room
  const give = (d2, id, who) => d2.evaluate(([i, w]) => { const T = window.__t, d = n => T.vAddDays(T.todayKey(), n); return T.vSave('hosBookings', i, { guestName:w, roomId:'r1', roomName:'Kudu', status:'reserved', checkIn:d(10), checkOut:d(12), nightly:[1000, 1000], rate:1000, adults:1, payV:1, createdAt:new Date().toISOString() }); }, [id, who]);
  await a.context().setOffline(true); await b.context().setOffline(true); await give(a, 'c1', 'Guest One'); await give(b, 'c2', 'Guest Two'); await a.waitForTimeout(500); await a.context().setOffline(false); await b.context().setOffline(false);
  let both = []; for(let i = 0; i < 20 && !(both[0] && both[1]); i++){ for(const d2 of [a, b]) await d2.evaluate(() => window.__t.Sync.syncNow()); await a.waitForTimeout(700); both = []; for(const d2 of [a, b]) both.push(await d2.evaluate(() => !!(window.__t.lgBk('c1') && window.__t.lgBk('c2')) && /2 bookings share a room/.test(window.__t.lgAlerts()) && !/Anna/.test(window.__t.lgAlerts()))); }
  ok(both[0] && both[1], 'a room given away twice while offline keeps both bookings and warns on both devices', both);
  // the employee on another new device
  const c = await device(); await c.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await c.goto('http://localhost:8933/index.html'); await c.waitForSelector('[data-acctlogin]'); await click(c, '[data-acctlogin]');
  await c.waitForSelector('[data-alwho="staff"]'); await c.click('[data-alwho="staff"]'); await c.waitForSelector('#alName');
  await c.fill('#alEmail', 'Own@Shop.com'); await c.fill('#alName', 'maria shilongo'); await c.fill('#alPass', 'maria-works-2026'); await c.click('#alGo');
  await c.waitForFunction(() => window.__t.State.session, null, { timeout:90000 });
  const cs = await c.evaluate(() => { const S = window.__t.State; return { co:S.company.companyName, who:S.session.name, role:S.session.role }; });
  ok(cs.who === 'Maria Shilongo' && cs.role === 'cashier' && cs.co === 'Test River Lodge', 'the employee is in as herself', cs);
  // forgot password: the emailed link, then the recovery key and a new password, on a new device
  const key = await a.evaluate(() => JSON.parse(localStorage.getItem('pesa_sync_cfg_v1'))[localStorage.getItem('pesa_active_ws_v1') || 'default'].code);
  const before = acct.sent.length; await acct.call('forgot', { email:'own@shop.com', app:'royalstay' }); ok(/\/royalstay\/index\.html#reset=/.test(acct.sent[before].text), 'the reset link opens RoyalStay');
  const hash = /#reset=\S+/.exec(acct.sent[before].text)[0];
  const d = await device(); await d.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  await d.clock.install({ time:1800000000000 }).catch(() => {});
  await d.goto('http://localhost:8933/index.html' + hash); await d.clock.runFor(3000).catch(() => {}); await d.waitForSelector('#alKey', { timeout:30000 });
  await d.fill('#alKey', key); await d.fill('#alNew', 'brand-new-pass-7'); await d.fill('#alNew2', 'brand-new-pass-7'); await d.clock.resume(); await d.click('#alReset');
  await d.waitForFunction(() => window.__t.State.session, null, { timeout:90000 });
  ok(await d.evaluate(() => window.__t.State.session.role === 'owner' && window.__t.State.company.companyName === 'Test River Lodge'), 'after the reset the owner is in the lodge');
  const e = await device(); await e.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(x){} });
  await e.goto('http://localhost:8933/index.html'); await e.waitForSelector('[data-acctlogin]'); await click(e, '[data-acctlogin]'); await e.waitForSelector('#alEmail');
  await e.fill('#alEmail', 'own@shop.com'); await e.fill('#alPass', 'brand-new-pass-7'); await e.click('#alGo');
  await e.waitForSelector('#cnAgree, .hero-card', { timeout:90000 }); ok(true, 'and the new password logs in');
  // removed staff lose the log in
  await a.evaluate(async () => { const T = window.__t, u = T.State.users.find(x => x.name === 'Maria Shilongo'); await T.refs.users.doc(u.id).update({ active:false }); });
  await a.keyboard.press('Escape'); await a.waitForTimeout(22000);
  ok(!acct.rows.has('royalstay:own@shop.com|maria shilongo'), 'a removed employee cannot log in any more');
  ok(!errors.length, 'no page errors', errors.slice(0, 3));
  if(process.env.SHOT) for(const [n, d2] of [['l1', b], ['l2', a]]) await d2.screenshot({ path:process.env.SHOT + n + '.png' });
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await br.close(); process.exit(fails ? 1 : 0);
})();

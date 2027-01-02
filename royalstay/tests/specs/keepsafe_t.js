// The six record safety rules: full device, database that does not open, second copy, recovery key, last trial day, protected erase (tools/keep_safe.js)
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); if (!c) fail++; };
const errs = [], w = (p, ms) => p.waitForTimeout(ms);
const open = async (b, o) => { const c = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await boot(p, Object.assign({ demo: true }, o)); return p; };
const sell = (p, brk) => p.evaluate(async brk => { const T = window.__t; T.closeModal(); T.addToCart(T.State.products.find(x => x.name === 'Brown Bread').id); await new Promise(r => setTimeout(r, 1000)); if (brk) { await T.Persist.saved(); IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); }; } T.finalizeSale('cash', null, { cashReceived: 50 }); }, brk);
const out = async p => { await p.evaluate(() => { const T = window.__t; T.closeModal(); T.clearSessionLocal(); T.State.session = null; T.showAuthScreen('login'); }); await w(p, 300); };
(async () => {
  const b = await chromium.launch();
  const part = {
    async full() {
      const p = await open(b, { name: 'Full Shop' });
      await p.evaluate(async () => { const T = window.__t; for (let i = 1; i <= 7; i++) await new Promise(r => { const q = indexedDB.open('pesa_backups_v1', 1); q.onupgradeneeded = () => q.result.createObjectStore('snaps', { keyPath: 'key' }); q.onsuccess = () => { const t = q.result.transaction('snaps', 'readwrite'); t.objectStore('snaps').put({ key: 'default|' + i, ws: 'default', at: i, json: '{}' }); t.oncomplete = () => { q.result.close(); r(); }; }; }); await T.Persist.saved();
        window.__put = IDBObjectStore.prototype.put; });
      await sell(p, 1); await p.waitForSelector('#saveGuard'); await w(p, 400);
      ck('a full device: the message appears and the receipt page says it is not saved yet', /not saved yet/.test(await p.innerText('#saveGuard')) && (await p.innerText('[data-salehead]')) === 'Sale not saved yet');
      await w(p, 3000); ck('the message stays', await p.isVisible('#saveGuard'));
      const leave = () => p.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }); ck('closing now is asked first', await leave());
      await sell(p); const s = await p.evaluate(() => ({ n: window.__t.State.sales.length, cart: window.__t.State.cart.length, t: document.getElementById('toastRoot').innerText }));
      ck('the next sale is refused and the cart is kept', s.n === 1 && s.cart === 1 && /Nothing was recorded/.test(s.t), s);
      const g = await p.evaluate(async () => { const T = window.__t, b = { id: 'bkT', guestName: 'Test Guest', customerId: 'cT', roomId: 'rT', roomName: 'Room T', checkIn: T.todayKey(), checkOut: T.todayKey(), nightly: [100], rate: 100, status: 'in', payV: 1 }; T.vSave('hosBookings', 'bkT', b); T.openStayPay(T.lgBk('bkT')); document.querySelector('#spAmt').value = '100'; document.querySelector('#spSave').click(); await new Promise(r => setTimeout(r, 300)); const o = [T.lgPaid(T.lgBk('bkT')), !!document.querySelector('#spSave')]; T.closeModal(); return o; });
      ck('a guest payment is refused too, and the page with the amount stays open', g[0] === 0 && g[1], g);
      const keep = await p.evaluate(() => new Promise(r => { const q = indexedDB.open('pesa_backups_v1', 1); q.onsuccess = () => { const g = q.result.transaction('snaps').objectStore('snaps').getAllKeys(); g.onsuccess = () => { q.result.close(); r(g.result); }; }; }));
      ck('old automatic backups made room, the newest two stay', keep.join() === 'default|6,default|7', keep);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/full.png' });
      await p.evaluate(() => { IDBObjectStore.prototype.put = window.__put; }); await p.click('#sgRetry'); await p.waitForFunction(() => !document.getElementById('saveGuard')); ck('and not any more once all is saved', !(await leave()));
      await sell(p); await p.evaluate(() => window.__t.Persist.saved()); await p.reload(); await p.waitForSelector('.hero-card');
      ck('with space again selling goes on and both sales are still there after closing', await p.evaluate(() => window.__t.State.sales.length) === 2);
      // the browser drops the database connection: Pesa makes it again and nobody sees a message
      await p.evaluate(() => { const T = IDBDatabase.prototype.transaction; let n = 0; IDBDatabase.prototype.transaction = function (s, m) { if (m === 'readwrite' && /pesa_store_v1$/.test(this.name) && n++ < 1) throw new DOMException('closing', 'InvalidStateError'); return T.apply(this, arguments); }; });
      await sell(p); await p.evaluate(() => window.__t.Persist.saved()); ck('a lost connection is made again without a message', !(await p.$('#saveGuard'))); await p.reload(); await p.waitForSelector('.hero-card'); ck('and that sale is saved', await p.evaluate(() => window.__t.State.sales.length) === 3);
    },
    async blocked() {
      const p = await open(b, { name: 'Blocked Shop' }); await p.evaluate(() => window.__t.Persist.saved());
      await p.context().addInitScript(() => { const o = indexedDB.open.bind(indexedDB); window.__tries = 0; IDBFactory.prototype.open = function (n, v) { if (!/pesa_store_v1$/.test(n) || window.__ok || (sessionStorage.dbFail === 'once' && window.__tries++ > 0) || !sessionStorage.dbFail) return o(n, v); const r = {}; setTimeout(() => r.onerror && r.onerror({ preventDefault() {} }), 10); return r; }; });
      await p.evaluate(() => { sessionStorage.dbFail = 'once'; }); await p.reload(); await p.waitForSelector('.hero-card'); ck('one failed try: Pesa tries again and opens normally', !(await p.$('#dbBlocked')));
      await p.evaluate(() => { sessionStorage.dbFail = 'all'; }); await p.reload(); await p.waitForSelector('#dbBlocked', { timeout: 15000 }); await w(p, 1500);
      ck('the database does not open: a page says so, never the sign up page', /could not be opened/.test(await p.innerText('#dbBlocked')) && !(await p.isVisible('#rcCompanyName')));
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/blocked.png' });
      const k = await p.evaluate(() => { window.__t.Persist.touch('products', 'x'); return window.__t.Persist.flush().then(() => localStorage.getItem('otengu_shop_local_v1')); }); ck('nothing is written beside the real records', k === null, k);
      await p.evaluate(() => { delete sessionStorage.dbFail; }); await p.click('#dbRetry'); await p.waitForSelector('.hero-card', { timeout: 15000 }); ck('Try again brings the shop back with its stock', await p.evaluate(() => window.__t.State.products.length) === 5);
      const c = await b.newContext({ serviceWorkers: 'block' }), q = await c.newPage(); await c.addInitScript(() => { IDBFactory.prototype.open = function () { throw new Error('no'); }; }); await q.goto('http://localhost:8933/index.html'); await q.waitForSelector('#rcCompanyName', { timeout: 15000 }); ck('a device that never had a shop can still sign up', true); await c.close();
    },
    async key() {
      const p = await open(b, { name: 'Key Shop' }); await p.click('[data-bksafe="key"]'); await p.waitForSelector('#rkKey');
      const key = (await p.innerText('#rkKey')).trim(); ck('the card opens the recovery key', /^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/.test(key), key);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/key.png' });
      ck('Done waits for the tick', await p.isDisabled('#rkDone')); await p.click('#rkLater'); await w(p, 300);
      ck('the dashboard card asks for both', /second copy/.test(await p.innerText('#bkSafeBanner')) && /recovery key/.test(await p.innerText('#bkSafeBanner')));
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/card.png' });
      await p.click('[data-bksafe="key"]'); ck('the key stays the same', (await p.innerText('#rkKey')).trim() === key); await p.check('#rkOk'); await p.click('#rkDone'); await w(p, 400);
      ck('the key is ticked off, the copy still asked', /✓/.test(await p.innerText('#bkSafeBanner')) && await p.isVisible('[data-bksafe="copy"]')); await p.click('[data-bksafe="copy"]'); await p.waitForSelector('#scSelf'); await p.evaluate(() => { window.__t.closeModal(); window.__t.bkMarkOutside(); window.__t.render(); }); await w(p, 300);
      ck('with a key and a copy the card is gone', !(await p.$('#bkSafeBanner'))); ck('log in from other devices will use the same key', await p.evaluate(() => window.__t.Sync.cfg().code) === key && !(await p.evaluate(() => window.__t.Sync.usable())));
      await out(p); await p.evaluate(() => window.__t.showAuthScreen('forgot')); await p.click('#fpKey'); await p.fill('#alNew', 'fresh pass 1'); await p.fill('#alNew2', 'fresh pass 1');
      await p.fill('#alKey', 'AAAA-AAAA-AAAA-AAAA-AAAA'); await p.click('#lkGo'); await p.waitForSelector('#alMsg .banner'); ck('a wrong key is refused', /not right/.test(await p.innerText('#alMsg')));
      await p.fill('#alKey', key.toLowerCase().replace(/-/g, ' ')); await p.click('#lkGo'); await p.waitForFunction(() => !document.querySelector('#lkGo')); const ok = await p.evaluate(async () => { const T = window.__t, u = T.State.users.find(x => x.role === 'owner'); return [await T.pwCheck('fresh pass 1', u.passHash), await T.pwCheck('aaaa1111', u.passHash), T.State.products.length]; });
      ck('the right key sets a new password and keeps the records', ok.join() === 'true,false,5', ok);
      for (let i = 0; i < 3; i++) { await p.evaluate(() => window.__t.openLocalKeySheet()); await p.fill('#alKey', 'BBBB-BBBB-BBBB-BBBB-BBBB'); await p.fill('#alNew', 'fresh pass 2'); await p.fill('#alNew2', 'fresh pass 2'); await p.click('#lkGo'); await p.waitForSelector('#alMsg .banner'); } ck('three wrong keys lock it for a while', /Too many/.test(await p.innerText('#alMsg')));
    },
    async trial() {
      const p = await open(b, { name: 'Trial Shop' });
      const r = await p.evaluate(async () => { const T = window.__t, N = Date.now, o = []; T.setLic({ pub: { kty: 'EC' }, enforce: '2026-12-29' }); await T.refs.company.update({ createdAt: '2026-12-01T10:00:00.000Z' }); localStorage.removeItem('pesa_lic_seen');
        for (const t of ['2027-01-05T09:00:00', '2027-01-11T23:00:00', '2027-01-12T00:05:00', '2027-01-12T23:30:00', '2027-01-13T00:05:00']) { const at = new Date(t).getTime(); Date.now = () => at; localStorage.setItem('pesa_lic_seen', '0'); const s = T.licStatus(); o.push([s.state, s.exp, T.licBannerText(s)]); } Date.now = N; localStorage.removeItem('pesa_lic_seen'); return o; });
      ck('the shown end date is a full day', r.map(x => x[0]).join() === 'trial,trial,trial,trial,expired' && r.every(x => x[1] === '2027-01-12'), r); ck('the last days name the date and say it locks', /12 .*2027.*RoyalStay locks/.test(r[2][2]) && !/locks/.test(r[0][2]), [r[0][2], r[2][2]]);
    },
    async erase() {
      const p = await open(b, { name: 'Erase Shop' }); await out(p);
      const sheet = async () => { await p.evaluate(() => { window.__t.closeModal(); window.__t.openEraseBusinessSheet(window.__t.WS.id); }); await p.waitForSelector('#ebWord'); await p.fill('#ebWord', 'ERASE'); };
      await sheet(); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/erase.png' }); await p.click('#ebGo'); await w(p, 300); ck('the word alone erases nothing', /Type the owner password/.test(await p.innerText('.sheet')));
      await p.fill('#egPass', 'wrong pass'); await p.click('#ebGo'); await w(p, 900); ck('a wrong password erases nothing', /not the owner password/.test(await p.innerText('.sheet')) && await p.evaluate(() => window.__t.State.products.length) === 5);
      await p.click('#egWait'); await w(p, 200); await p.evaluate(() => { window.__t.closeModal(); window.__t.showAuthScreen('login'); }); ck('the sign in page shows that an erase was asked for', await p.isVisible('#eraseNote')); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/note.png' });
      await sheet(); ck('before 24 hours the password is still needed', await p.isVisible('#egPass')); await p.evaluate(() => { const T = window.__t, u = T.State.users[0]; T.closeModal(); T.State.session = { userId: u.id, name: u.name, role: 'owner' }; T.saveSessionLocal(u.id); T.checkAuthAndRoute(); }); await w(p, 400);
      ck('the owner signs in and it is stopped', await p.evaluate(() => localStorage.getItem('pesa_erase_wait_v1')) === null); await out(p);
      await p.evaluate(() => window.__t.openEraseDeviceSheet()); await p.fill('#edWord', 'ERASE'); await p.click('#edGo'); await w(p, 300); ck('erase everything asks for the password too', /Type the owner password/.test(await p.innerText('.sheet'))); await p.evaluate(() => window.__t.closeModal());
      await p.evaluate(() => localStorage.setItem('pesa_erase_wait_v1', JSON.stringify({ default: Date.now() - 25 * 36e5 }))); await sheet(); ck('after 24 hours no password is asked', !(await p.$('#egPass')));
      await p.evaluate(() => localStorage.removeItem('pesa_erase_wait_v1')); await sheet(); await p.fill('#egPass', 'aaaa1111'); await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => {}), p.click('#ebGo')]); await p.waitForSelector('#rcCompanyName', { timeout: 15000 }); ck('with the owner password it is erased', true);
    }
  };
  part.staff = async () => {
    const p = await open(b, { name: 'Staff Lodge' });
    const r = await p.evaluate(async () => { const T = window.__t, o = {}, own = Object.assign({}, T.State.session), add = async (as, role) => { T.State.session = as ? { userId: as, name: as, role: T.State.users.find(u => u.id === as).role } : own; const d = T.refs.users.doc(); try { await d.set({ name: 'x', role, active: true, passHash: 'x' }); } catch (e) {} await new Promise(r => setTimeout(r, 120)); return T.State.users.some(u => u.id === d.id); };
      await T.refs.users.doc('man').set({ name: 'Man', role: 'manager', active: true, passHash: 'x' }); await T.refs.users.doc('cas').set({ name: 'Cas', role: 'cashier', active: true, passHash: 'x' }); await new Promise(r => setTimeout(r, 300));
      for (const [w, role] of [['man', 'owner'], ['man', 'manager'], ['man', 'cashier'], ['man', 'stockclerk'], ['cas', 'cashier'], ['cas', 'owner'], [null, 'manager']]) o[(w || 'own') + ' ' + role] = await add(w, role); T.State.session = own; return o; });
    ck('a manager adds cashiers and stock clerks only, a cashier adds nobody, the owner adds a manager', JSON.stringify(Object.values(r)) === '[false,false,true,true,false,false,true]', r);
  };
  for (const [n, f] of Object.entries(part)) if (!process.argv[2] || process.argv[2] === n) await f().catch(e => ck(n + ' ran to the end', false, String(e).slice(0, 280)));
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

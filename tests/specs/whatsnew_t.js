// "What's new" belongs to the business: a new business is never shown the history, also on a device that used the app before.
// PESA_BASE and PESA_SEEN let the same spec check RoyalStay and Hospitality.
const { chromium } = require('playwright'); let bad = 0; const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
const BASE = process.env.PESA_BASE || 'http://localhost:8933/index.html', KEY = process.env.PESA_SEEN || 'pesa_seen_version';
(async () => {
  const b = await chromium.launch(), c = await b.newContext(), errs = []; await c.addInitScript(k => { localStorage.setItem('pesaNoPreview', '1'); if(!localStorage.getItem(k)) localStorage.setItem(k, '2026.10.1'); }, KEY);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName', 'New Shop'); await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit'); await p.waitForSelector('#cnAgree', { timeout:20000 }); await p.click('#cnAgree'); await p.click('#cnAccept');
  await p.waitForFunction(() => window.__t.State.session && window.__t.State.company); await p.waitForTimeout(2000);
  ok(!(await p.$('#wnOk')), 'a new business on a device that used the app before is not shown the updates');
  const r = await p.evaluate(() => { const T = window.__t, S = T.State.settings, o = { started:S.startedV === T.APP_VERSION, own:T.whatsNewList('').length }; delete S.startedV; S.accessPass = 'x'; o.first = T.whatsNewList('').every(v => T.verNewer(v.v, '2026.10.612')); delete S.accessPass; o.old = T.whatsNewList('').length === T.CHANGELOG.length; o.one = T.whatsNewList(T.CHANGELOG[1].v).length; S.startedV = T.CHANGELOG[2].v; o.next = T.whatsNewList('').length; S.startedV = T.APP_VERSION; T.closeModal(); T.openWhatsNewSheet(); return o; });
  ok(r.started && r.own === 0, 'the business remembers the version it began on', r); ok(r.first, 'businesses approved before this fix see no older updates', r); ok(r.old, 'an older business still finds its full list in the menu', r); ok(r.one === 1 && r.next === 2, 'after an update only the new changes are shown', r);
  ok(await p.$('#wnNone') !== null && !/ask for access|Mula Pride approves/.test(await p.evaluate(() => JSON.stringify(window.__t.CHANGELOG))), 'opened from the menu it says you have the newest version, and nothing internal is in the list');
  ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 400)); process.exit(1); });

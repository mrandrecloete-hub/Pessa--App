// Deleting in Pesa Chat: tick chats or single messages, delete for me, and delete for everyone only for a manager's own messages.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p); const ev = (f, a) => p.evaluate(f, a);
  await ev(async () => { const T = window.__t, me = T.State.session.userId, r = T.refs; for (const n of ['Sam', 'Ann', 'Tim']) await r.users.doc(n).set({ name: n, role: 'cashier', passHash: 'x', active: true });
    let t = Date.now() - 60000; const add = (f, to, body) => r.messages.add({ to, toName: to, fromId: f, fromName: f === me ? 'Owner' : f, kind: 'message', title: '', body, readBy: {}, createdAt: new Date(t += 1000).toISOString() });
    await add(me, 'Sam', 'One'); await add('Sam', me, 'Two'); await add(me, 'Ann', 'Three'); await add('Tim', me, 'Four'); });
  await p.waitForTimeout(300); await ev(() => window.__t.setTab('team')); await p.waitForTimeout(300); await p.click('[data-trklog]'); await p.waitForSelector('[data-thread]');
  ck('ticks are hidden until asked for', !(await p.$('[data-mtick]'))); await p.click('#mvSel'); await p.click('[data-mall]'); ck('all three chats are ticked', (await p.innerText('[data-mcount]')) === '3'); await p.click('[data-mnone]'); ck('none ticked, delete is off', await p.isDisabled('[data-mdel]'));
  await p.click('[data-mtick="Tim"]'); await p.click('[data-mdel]'); await p.waitForSelector('#dmMe'); ck('a chat Tim started cannot be removed for him', !(await p.$('#dmAll'))); await p.click('#dmMe'); await p.waitForTimeout(300);
  ck('it is gone for me and kept in the records', !(await p.$('[data-thread="Tim"]')) && await ev(() => window.__t.State.messages.some(m => m.body === 'Four')));
  await p.click('#mvSel'); await p.click('[data-mtick="Ann"]'); await p.click('[data-mdel]'); await p.click('#dmAll'); await p.waitForTimeout(300); ck('my own message can be removed for everyone', await ev(() => !window.__t.State.messages.some(m => m.body === 'Three')));
  await p.click('[data-thread="Sam"]'); await p.click('#mvTrash'); await p.click('[data-btick] >> nth=1'); await p.click('#mvDelSel'); await p.waitForSelector('#dmMe'); ck('a message from Sam can only be removed for me', !(await p.$('#dmAll'))); await p.click('#dmMe'); await p.waitForTimeout(300);
  ck('the rest of the chat stays', (await p.innerText('#mvChat')).includes('One') && !(await p.innerText('#mvChat')).includes('Two')); ck('no page errors', !errs.length, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

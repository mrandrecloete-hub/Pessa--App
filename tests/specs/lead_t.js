// Blaze speaks up by himself: the most urgent thing first, once a day each, never during a sale, and his buttons only open things. Answers get a fitting next step.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d).slice(0, 500)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__classicForce = true; }); await boot(p, { demo: true });
  await p.evaluate(async () => { const T = window.__t, R = T.refs, P = T.State.products, day = 864e5, now = Date.now();
    for (let i = 1; i < 25; i++) await R.sales.doc('s' + i).set({ items: [{ productId: P[0].id, name: P[0].name, qty: 4, unitPrice: 20, lineTotal: 80, cost: 10 }], total: 80, cost: 40, paymentMethod: 'cash', cashierName: 'Anna', createdAt: new Date(now - i * day).toISOString() });
    await R.products.doc(P[0].id).update({ stockQty: 0 }); await R.products.doc(P[1].id).update({ sellPrice: 5, costPrice: 10 });
    await R.customers.doc('m').set({ name: 'Maria', phone: '0811234567', balance: 850, createdAt: new Date(now - 50 * day).toISOString() });
    for (let i = 0; i < 2; i++) await R.tills.doc('t' + i).set({ status: 'closed', cashierName: 'Anna', openedAt: new Date(now - (i + 1) * day).toISOString(), closedAt: new Date(now - (i + 1) * day + 36e5).toISOString(), variance: -60 }); });
  await p.waitForTimeout(500);
  const list = await p.evaluate(() => window.__t.ldList().map(x => [x.id, x.text])); console.log('     ', list.map(x => x[1]).join(' / '));
  ck('till, stock, debtor and price problems are found, in that order', ['risk-short', 'out', 'late', 'below'].every((k, i) => list[i] && list[i][0].startsWith(k)), list);
  ck('the debtor line has the saved amount and days', list.some(x => /^Maria owes N\$850\.00 and has not paid for 50 days\.$/.test(x[1])), list);
  const dock = () => p.evaluate(() => { const d = document.getElementById('bzDock'); return d ? { id: d.getAttribute('data-lead'), t: d.innerText } : null; });
  const wait = async (ms) => { for (let i = 0; i < ms / 250; i++) { const d = await dock(); if (d) return d; await p.waitForTimeout(250); } return null; };
  const again = () => p.evaluate(() => { const k = window.__t.ldKey(), o = JSON.parse(localStorage.getItem(k) || '{}'); o.at = 0; localStorage.setItem(k, JSON.stringify(o)); });
  await p.evaluate(() => { window.__t.setTab('sell'); window.__leadForce = true; }); ck('silent on the Sell page', !(await wait(9500)));
  await p.evaluate(() => window.__t.setTab('dashboard')); let d = await wait(12000); ck('he speaks up on the dashboard, most urgent first', d && /^risk-short/.test(d.id) && /Anna/.test(d.t), d);
  if (process.env.PESA_OUT) await p.screenshot({ path: process.env.PESA_OUT + 'lead.png' });
  await p.evaluate(() => window.__t.setTab('sell')); await p.waitForTimeout(2600); ck('he steps aside when a sale starts', !(await dock()));
  await p.evaluate(() => window.__t.setTab('dashboard')); ck('he waits half an hour before the next one', !(await wait(9500)));
  await again(); d = await wait(11000); ck('then the next problem, not the same one again', d && d.id === 'out', d);
  const before = await p.evaluate(() => JSON.stringify([window.__t.State.purchaseOrders, window.__t.State.products, window.__t.State.sales.length])); await p.click('#bzYes'); await p.waitForSelector('#modalRoot .overlay', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(700);
  ck('the button opens the order list', await p.evaluate(() => !!document.querySelector('#modalRoot .overlay')), await p.evaluate(() => [window.__t.State.tab, (document.getElementById('bzDock') || {}).innerText]));
  { const after = await p.evaluate(() => JSON.stringify([window.__t.State.purchaseOrders, window.__t.State.products, window.__t.State.sales.length])); let q = 0; while (q < after.length && after[q] === before[q]) q++; ck('and changes nothing', before === after, [before.slice(Math.max(0, q - 120), q + 100), after.slice(Math.max(0, q - 120), q + 100)]); }
  await again(); ck('silent while a window is open', !(await wait(9000)));
  await p.evaluate(() => window.__t.closeModal()); d = await wait(11000); ck('then Maria', d && d.id === 'late' && /850/.test(d.t), d);
  await p.click('#bzYes'); await p.waitForTimeout(1300); ck('the button opens the reminder to read and send yourself', /Hello Maria/.test(await p.evaluate(() => [...document.querySelectorAll('#modalRoot textarea')].map(x => x.value).join() + document.querySelector('#modalRoot').innerText)));
  await p.evaluate(() => { window.__t.closeModal(); window.__t.ldSet(false); }); await again(); ck('silent when switched off', !(await wait(9000)));
  await p.evaluate(() => { window.__t.ldSet(true); window.__leadForce = false; });
  const nx = await p.evaluate(() => { const T = window.__t, f = q => { const r = T.docSmartParse(q); return { t: r.text, next: r.next && r.next.say, c: r.confirmLabel }; }, o = {}; ['who owes us', 'how much did I sell this week', 'business is slow', 'what is low', 'what do I need to buy', 'top sellers this week', 'hello', 'stop speaking up', 'speak up'].forEach(q => { o[q] = f(q); }); return { o, all: T.LD_NEXT.map(n => [n[3], T.docSmartParse(n[3]).text]) }; });
  ck('who owes us offers the reminders', nx.o['who owes us'].next === 'chase debtors', nx.o['who owes us']); ck('sales offer a comparison', nx.o['how much did I sell this week'].next === 'compare this week with last week', nx.o);
  ck('business is slow compares the weeks', /on the 7 days before|7 days/.test(nx.o['business is slow'].t) && !/45 days/.test(nx.o['business is slow'].t), nx.o['business is slow']);
  ck('what is low and what do I need to buy are understood', /low (on )?stock/i.test(nx.o['what is low'].t) && /need ordering/.test(nx.o['what do I need to buy'].t), nx.o); ck('hello offers nothing', !nx.o.hello.next); ck('stop speaking up and speak up work', /wait until you ask/.test(nx.o['stop speaking up'].t) && /never during a sale/.test(nx.o['speak up'].t));
  ck('every next step is a command Blaze understands', nx.all.every(x => !/did not understand|not sure/i.test(x[1])), nx.all);
  await p.evaluate(() => { window.__t.agDockClose(); window.__t.agDockSay('who owes us'); }); await p.waitForTimeout(900); const opt = await p.$('#bzDock .bz-opt'); ck('the next step is a button in the Blaze bar', opt && /reminders/i.test(await opt.innerText())); if (opt) { await opt.click(); await p.waitForTimeout(1200); d = await dock(); ck('and tapping it does that step, still asking first', d && /Open the reminders/.test(d.t), d); }
  await p.evaluate(() => { window.__t.agDockClose(); window.__t.openAgentSheet(); }); await p.fill('#agQ', 'who owes us'); await p.click('#agGo'); await p.waitForTimeout(1300); ck('and a button in the Blaze panel, with the switch', !!(await p.$('[data-agnext]')) && !!(await p.$('#agLead')));
  const tools = await p.evaluate(() => { const f = q => window.__t.blazeToolsFor(q).map(t => t.name); return { a: f('quick one: what is uit voorraad'), b: f('how much is in the kasregister?'), c: f('what is not selling boss'), d: f('what did amutenya buy boss'), e: f('my costs laas maand'), chat: f('thanks a lot my friend').length, max: Math.max(...['stock sales profit owe supplier till vat price voorraad skuld'].map(q => f(q).length)) }; });
  ck('the right tools are offered for everyday words', tools.a.includes('out_of_stock') && tools.b.includes('till_status') && tools.c.includes('slow_movers') && tools.d.includes('customer_history') && tools.e.includes('expenses_summary'), tools); ck('chat still gets no tools and never more than 10', tools.chat === 0 && tools.max <= 10, tools);
  const ev = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'tools', 'blaze_training', 'eval.jsonl'), 'utf8').split('\n').filter(Boolean).map(x => JSON.parse(x)).filter(e => e.q && e.tool && (!e.biz || e.biz === 'retail'));
  const none = await p.evaluate(ev => ev.filter(e => !window.__t.blazeToolsFor(e.q).some(t => t.name === e.tool)).map(e => e.tool + ': ' + e.q), ev); ck('every question in the test list (' + ev.length + ') is offered its tool', ev.length > 100 && !none.length, none);
  await p.evaluate(() => { const T = window.__t; T.State.users.find(u => u.id === T.State.session.userId).role = 'cashier'; T.State.session.role = 'cashier'; }); ck('a cashier is never shown any of it', await p.evaluate(() => !window.__t.ldStaff() && !window.__t.ldNext('who owes us')));
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

// Readable text: the new messages card, an opened invoice and the leave balances must have clear contrast in the dark look.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : JSON.stringify(d)); if (!c) fail++; };
(async () => { const b = await chromium.launch(); for (const w of [390, 1280]) { const c = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { window.__classicForce = true; try { localStorage.setItem('pesa_look', 'classic'); } catch (e) {} });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await boot(p, { demo: true });
  await p.evaluate(async () => { const T = window.__t, R = T.refs, at = new Date().toISOString(), me = T.State.session; await R.users.doc('u1').set({ name: 'Selma', role: 'cashier', active: true, createdAt: at });
    await R.invoices.doc('n').set({ type: 'invoice', number: 'INV-1', billToName: 'Zed', items: [{ desc: 'Groceries', qty: 1, unitPrice: 5 }], total: 5, subtotal: 5, createdAt: at });
    await R.messages.doc('m').set({ fromId: 'u1', fromName: 'Selma', toId: me.userId, to: me.userId, title: 'Hello', body: 'Till is short of change', readBy: [], createdAt: at }); });
  await p.waitForTimeout(500);
  const low = sel => p.evaluate(sel => { const P = s => (s.match(/[\d.]+/g) || []).map(Number), L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const es = [...document.querySelectorAll(sel)].filter(e => e.textContent.trim() && e.getBoundingClientRect().width > 2), r = es.map(e => { let g = []; for (let a = e; a && !g.length; a = a.parentElement) { const x = getComputedStyle(a); g = (x.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(P).filter(z => z.length < 4 || z[3] > .6); if (!g.length) { const z = P(x.backgroundColor); if (z.length === 3 || z[3] > .6) g = [z]; } }
      const f = L(P(getComputedStyle(e).color)); return { t: e.textContent.trim().slice(0, 20), c: Math.min(...g.map(z => (Math.max(f, L(z)) + .05) / (Math.min(f, L(z)) + .05))) }; }); return { n: es.length, bad: r.filter(x => x.c < 4.5) }; }, sel);
  const test = async (n, sel, min) => { const r = await low(sel); ck(w + ' ' + n + ' is there', r.n >= min, r); ck(w + ' ' + n + ' can be read', !r.bad.length, r.bad); };
  await p.evaluate(() => { const T = window.__t; T.setTab('sell'); T.setTab('dashboard'); }); await p.waitForTimeout(700); await test('messages card', '#content .me-msg .t span, #content .me-msg .s', 2);
  await p.evaluate(() => window.__t.setTab('invoices')); await p.waitForTimeout(400); await p.click('[data-inv-act=view]'); await p.waitForTimeout(500); await test('invoice lines', '.overlay td', 3);
  await p.evaluate(() => { window.__t.closeModal(); }); await p.waitForTimeout(400); await p.evaluate(() => window.__t.openLeaveSheet()); await p.waitForTimeout(500); await test('leave balances', '.overlay td', 4);
  await p.evaluate(() => { window.__t.closeModal(); window.__t.chooseExportFormat(); }); await p.waitForTimeout(500); await test('download formats', '.xp-back .xp-rl, .xp-back .xp-sub, .xp-back .xp-act span', 10);
  const dl = await p.evaluate(() => { const r = [...document.querySelectorAll('.xp-row')].map(e => Math.round(e.getBoundingClientRect().width)), g = document.getElementById('xpGo').getBoundingClientRect(); return { grey: [...document.querySelectorAll('.xp-row')].filter(e => getComputedStyle(e).backgroundColor === 'rgb(107, 107, 107)').length, even: Math.max(...r) - Math.min(...r) < 2, seen: g.bottom <= innerHeight + 1 && g.top > 0 }; });
  ck(w + ' download window has its design, even rows and Download in view', !dl.grey && dl.even && dl.seen, dl);
  ck(w + ' no page errors', !errs.length, errs); await c.close(); }
 await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0); })();

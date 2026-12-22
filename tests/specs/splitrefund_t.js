// Split sales in the books, and refunds of voucher + split sales. The till, the books and the refund must agree, to the cent.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await boot(p);
  const r = await p.evaluate(async () => {
    const T = window.__t, R = T.refs, S = T.State, w = ms => new Promise(r => setTimeout(r, ms)), c = x => Math.round(x * 100), out = {}, boss = { id: 'o', name: 'Owner' };
    T.taxSetRegistration(true, '2020-01-01'); const P = (id, name, sell) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: sell * .6, stockQty: 1000, category: 'x', taxCategory: 'STANDARD' });
    await P('m', 'Item 20', 20); await P('n', 'Item 30', 30); await P('h', 'Item 100', 100); await P('q', 'Item 33.33', 33.33); await w(200);
    const sell = async (list, extra) => { const had = new Set(S.sales.map(s => s.id)); S.cart = list.map(([id, q]) => { const x = S.products.find(y => y.id === id); return { productId: id, name: x.name, unitPrice: x.sellPrice, cost: x.costPrice, qty: q, unit: '', maxQty: 999 }; }); T.finalizeSale(extra.payments[0].method, null, extra); await w(950); try { T.closeModal(); } catch (e) {} return S.sales.find(s => !had.has(s.id)); };
    const all = s => T.saleRefundable(s).map(x => ({ item: x.item, qty: x.left })), back = async (s, picks, kind) => { const x = T.refundSale(s, picks, 't', kind || 'refund', boss); await w(120); return x.rec; };
    const check = async () => { const G = await T.acctGather(), B = T.acctBuild(G), V = T.acctView(G, B, '2000-01-01', '2099-01-01'), t = T.tillTotals(null).totals, a = {}; B.journals.forEach(j => j.lines.forEach(l => { a[l.account] = (a[l.account] || 0) + l.dr - l.cr; }));
      return { till: [c(t.cash), c(t.card), c(t.wallet), c(t.voucher || 0)], books: [a['1000'] || 0, a['1030'] || 0, a['1010'] || 0, a['1350'] || 0], bad: V.checks.filter(x => x.level === 'fail').length, warned: V.checks.some(x => /payment parts/.test(x.text)) }; };
    const pay = (...a) => a.map(([method, amount]) => ({ method, amount })), v = (code, amount) => ({ platform: 'X', code, amount });
    const s1 = await sell([['m', 1], ['n', 1]], { payments: pay(['card', 30], ['cash', 20]) }); out.split = await check();
    await back(s1, all(s1)); out.splitBack = await check();
    const s2 = await sell([['h', 1]], { voucher: v('1', 40), payments: pay(['cash', 30], ['card', 30]) }); out.s2id = s2.id; out.vs = await check();
    const pl = T.refundBuild(s2, all(s2), 'x', 'refund', boss); out.plan = [pl.payments.map(q => q.amount), pl.voucher.amount];
    await back(s2, all(s2)); out.vsBack = await check();
    const s3 = await sell([['h', 1]], { voucher: v('2', 40), payments: pay(['wallet', 45.5], ['card', 14.5]) }); await back(s3, all(s3), 'void'); out.voided = await check();
    const s4 = await sell([['q', 3]], { voucher: v('3', 25), payments: pay(['cash', 41.17], ['card', 33.82]) }); out.steps = []; for (let i = 0; i < 3; i++) { const it = T.saleRefundable(s4)[0]; const x = await back(s4, [{ item: it.item, qty: 1 }]); out.steps.push(c(x.total) - x.payments.reduce((n, q) => n + c(q.amount), 0) - c(x.voucher.amount)); } out.parts = await check();
    const s5 = await sell([['h', 1]], { voucher: v('5', 40), payments: pay(['cash', 30], ['card', 30]) }); out.before = await check();   // a refund as saved before 2026.10.525
    const o = T.refundBuild(s5, all(s5), 'x', 'refund', boss); o.payments = pay(['cash', -50], ['card', -50]); await R.sales.doc('oldref').set(o); await w(200); try { out.old = await check(); } catch (e) { out.old = { error: String(e.message || e) }; }
    return out; });
  const same = x => JSON.stringify(x.till) === JSON.stringify(x.books) && x.bad === 0, zero = x => same(x) && x.till.every(n => n === 0);
  ck('N$50 paid N$20 cash and N$30 card is the same in the till and the books', same(r.split) && r.split.books[0] === 2000 && r.split.books[1] === 3000, r.split);
  ck('its refund brings every account back to zero', zero(r.splitBack), r.splitBack);
  ck('N$100 with a N$40 voucher, N$30 cash and N$30 card is the same in both', same(r.vs) && r.vs.books[3] === 4000, r.vs);
  ck('its refund gives back N$30 cash and N$30 card, and N$40 of voucher', JSON.stringify(r.plan) === '[[-30,-30],-40]', r.plan);
  ck('after that refund every account is zero', zero(r.vsBack), r.vsBack);
  ck('a void of a voucher, wallet and card sale also ends on zero', zero(r.voided), r.voided);
  ck('refunding one item at a time: each refund adds up and the till equals the books', r.steps.every(x => x === 0) && same(r.parts), [r.steps, r.parts]);
  ck('refunding one item at a time leaves at most a few cents', r.parts.till.every(n => Math.abs(n) <= 3), r.parts);
  ck('an old refund that gave back too much does not stop the books, and is pointed out', !r.old.error && r.old.bad === 0 && r.old.warned && !r.before.warned, r.old);
  await p.evaluate(async () => { const T = window.__t, S = T.State; S.cart = [{ productId: 'h', name: 'Item 100', unitPrice: 100, cost: 60, qty: 1, unit: '', maxQty: 99 }]; T.finalizeSale('cash', null, { voucher: { platform: 'X', code: '9', amount: 40 }, payments: [{ method: 'cash', amount: 25 }, { method: 'card', amount: 35 }] }); await new Promise(r => setTimeout(r, 950)); try { T.closeModal(); } catch (e) {} const s = S.sales.find(x => x.voucher && x.voucher.code === '9'); (T.openRefundSheet || T.openRefund)(s.id, false); });
  await p.waitForSelector('[data-rq]'); await p.fill('[data-rq]', '1'); await p.waitForTimeout(200); const txt = (await p.innerText('#rfSum')).replace(/\s+/g, ' '); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  ck('the refund screen tells the cashier N$60 back: N$25 cash, N$35 card, N$40 voucher', /Money back to the customer N\$60\.00/i.test(txt) && /Cash N\$25\.00/i.test(txt) && /Card N\$35\.00/i.test(txt) && /Voucher part, not paid out N\$40\.00/i.test(txt), txt);
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

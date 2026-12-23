// Online orders hold stock: the page and later orders see only what is free, and the hold ends on cancel, done, a booked sale or after 14 days.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + String(JSON.stringify(x)).slice(0, 400))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p);
  await p.evaluate(async () => { const r = window.__t.refs.products;
    await r.doc('p1').set({ name: 'Milk 1L', category: 'Dairy', sellPrice: 22, costPrice: 15, stockQty: 10, unit: 'bottle' });
    await r.doc('p2').set({ name: 'Eggs 30s', category: 'Dairy', sellPrice: 60, costPrice: 50, stockQty: 4 }); });
  await p.waitForTimeout(300);
  const order = { ref: 'PS-1', name: 'Ann', phone: '0811111111', items: [{ i: 'p1', n: 'Milk 1L', q: 6, p: 22 }, { i: 'p2', n: 'Eggs 30s', q: 4, p: 60 }] };
  const r1 = await p.evaluate(o => { const T = window.__t; const n = T.shopHoldSet(o); return { n, held: T.shopHeldQty('p1'), on: T.shopHoldOn('PS-1'), free: T.shopRows(true).map(x => x.n + ':' + x.m).join(), listed: T.shopRows(false).map(x => x.n).join() }; }, order);
  ck('confirming holds the items', r1.n === 2 && r1.held === 6 && r1.on, r1);
  ck('the page shows only free stock and hides a fully held item', /Milk 1L:4/.test(r1.free) && /Eggs 30s:0/.test(r1.free) && !/Eggs/.test(r1.listed), r1);
  const r2 = await p.evaluate(() => { const T = window.__t; const other = T.shopMatchOrder({ lines: [{ qty: 8, name: 'Milk 1L', price: 22, id: 'p1' }] }); const self = T.shopMatchOrder({ lines: [{ qty: 6, name: 'Milk 1L', price: 22, id: 'p1' }] }, 'PS-1'); return { other: other.items.map(x => x.qty), short: other.short, self: self.items.map(x => x.qty), selfShort: self.short }; });
  ck('another order only gets what is free', r2.other[0] === 4 && r2.short.length === 1, r2);
  ck('the held order itself still gets its own stock', r2.self[0] === 6 && r2.selfShort.length === 0, r2);
  const r3 = await p.evaluate(() => { const T = window.__t; T.shopHoldRelease('PS-1'); return { held: T.shopHeldQty('p1'), on: T.shopHoldOn('PS-1') }; });
  ck('cancel or done releases the hold', r3.held === 0 && !r3.on, r3);
  const r4 = await p.evaluate(o => { const T = window.__t; T.shopHoldSet(o); const h = Object.assign({}, T.State.settings.shopHold); h['PS-1'] = Object.assign({}, h['PS-1'], { at: new Date(Date.now() - 15 * 86400000).toISOString() }); T.State.settings = Object.assign({}, T.State.settings, { shopHold: h }); return { held: T.shopHeldQty('p1'), on: T.shopHoldOn('PS-1') }; }, order);
  ck('a hold older than 14 days no longer counts', r4.held === 0 && !r4.on, r4);
  const r5 = await p.evaluate(o => { const T = window.__t; T.shopHoldSet(o); T.State.cart = []; T.shopPutInCart(T.shopMatchOrder({ lines: o.items.map(x => ({ qty: x.q, name: x.n, price: x.p, id: x.i })) }, o.ref)); T.State.cart.forEach(i => { i.shopRef = o.ref; }); const m = T.entSaleMeta(); const ex = m && m.extra; m.after({ receiptNo: 'R1' }); return { ex, on: T.shopHoldOn('PS-1'), booked: T.shopSaleBooked('PS-1') }; }, order);
  ck('a sale from the order carries its ref and ends the hold', r5.ex && r5.ex.shopRef === 'PS-1' && !r5.on, r5);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

// The data rules (dataGuard) must be the same in every business on a device. Runs the same actions in the first and in a second business
// and compares the results. Before 2026.10.519 no rule applied in a second business.
const { chromium } = require('playwright'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d)); if (!c) fail++; };
const script = async () => {
  const T = window.__t, R = T.refs, S = T.State, w = ms => new Promise(r => setTimeout(r, ms)), out = {}, now = new Date().toISOString();
  const quiet = async f => { try { await f(); } catch (e) {} await w(120); };
  const raw = c => T.Store.raw.read()[T.WS.prefix + c] || {};
  await R.sales.doc('s1').set({ total: 100, cost: 60, items: [], paymentMethod: 'cash', createdAt: now });
  await quiet(() => R.sales.doc('s1').update({ total: 1 })); await quiet(() => R.sales.doc('s1').set({ total: 2 })); await quiet(() => R.sales.doc('s1').delete());
  out.sale = raw('sales').s1 ? raw('sales').s1.total : 'deleted';
  await quiet(() => R.sales.doc('s1').update({ receiptSent: true })); out.saleReceiptMark = !!(raw('sales').s1 || {}).receiptSent;
  T.logAudit('other', 'x', null, 'entry'); await w(300); const a = Object.keys(raw('auditLog'))[0]; const aud = R.auditLog || T.Store.collection('auditLog');
  await quiet(() => aud.doc(a).update({ detail: 'changed' })); await quiet(() => aud.doc(a).delete()); out.audit = raw('auditLog')[a] ? (raw('auditLog')[a].detail === 'changed' ? 'changed' : 'kept') : 'deleted';
  await R.tills.doc('t1').set({ status: 'open', openingFloat: 100, openedAt: now }); await quiet(() => R.tills.doc('t1').update({ status: 'closed', variance: -50 })); out.tillCloses = raw('tillSessions').t1.status;
  await quiet(() => R.tills.doc('t1').update({ variance: 0 })); await quiet(() => R.tills.doc('t1').delete()); out.closedTill = raw('tillSessions').t1 ? raw('tillSessions').t1.variance : 'deleted';
  await R.products.doc('p1').set({ name: 'Bread', sellPrice: 10, costPrice: 6, stockQty: 20 }); await quiet(() => R.products.doc('p1').update({ sellPrice: 12 })); out.productEdit = raw('products').p1.sellPrice;
  await quiet(() => R.products.doc('p1').delete()); await w(300); out.productWaitsForPassword = !!raw('products').p1 && !!document.querySelector('.sheet input[type=password]'); try { T.closeModal(); } catch (e) {}
  await w(1000); S.cart = [{ productId: 'p1', name: 'Bread', unitPrice: 12, cost: 6, qty: 2, unit: '', maxQty: 99 }]; T.finalizeSale('cash'); await w(400); try { T.closeModal(); } catch (e) {}
  const s2 = S.sales.find(s => s.total === 24); out.newSale = !!s2; out.stockAfterSale = raw('products').p1.stockQty;
  if (s2) { T.refundSale(s2, T.saleRefundable(s2).map(x => ({ item: x.item, qty: x.left })), 'test', 'refund', { id: 'o', name: 'Owner' }); await w(200); out.refund = S.sales.some(s => s.refundOf === s2.id && s.total === -24); }
  const me = S.users.find(u => u.id === S.session.userId); await R.users.doc('c1').set({ name: 'Cash', role: 'cashier', active: true }); await w(150); const old = S.session; S.session = Object.assign({}, old, { userId: 'c1', role: 'cashier', name: 'Cash' });
  await quiet(() => R.users.doc('c1').update({ role: 'owner' })); await quiet(() => R.users.doc('x9').set({ name: 'Bad', role: 'owner' })); out.cashierBecomesOwner = raw('users').c1.role; out.cashierMakesOwner = !!raw('users').x9; S.session = old;
  return out;
};
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const boot = require('./biz_boot.js'); await boot(p, { name: 'First Shop' }); const one = await p.evaluate(script); await p.waitForTimeout(1200);
  await p.evaluate(() => { const W = window.__t.WS; W.add('b2'); W.setActive('b2'); try { window.__t.clearSessionLocal(); } catch (e) {} });
  await boot(p, { name: 'Second Shop' }); ck('the second business is open', (await p.evaluate(() => window.__t.WS.id)) === 'b2'); const two = await p.evaluate(script);
  const want = { sale: 100, saleReceiptMark: true, audit: 'kept', tillCloses: 'closed', closedTill: -50, productEdit: 12, productWaitsForPassword: true, newSale: true, stockAfterSale: 18, refund: true, cashierBecomesOwner: 'cashier', cashierMakesOwner: false };
  Object.keys(want).forEach(k => { ck('first business, ' + k, one[k] === want[k], one[k]); ck('second business, ' + k, two[k] === want[k], two[k]); });
  const all = await p.evaluate(() => { const d = window.__t.Store.raw.read(); return [Object.keys(d.sales || {}).length, Object.keys(d.ws_b2__sales || {}).length]; }); ck('each business still has its own 3 sales', all[0] === 3 && all[1] === 3, all);
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

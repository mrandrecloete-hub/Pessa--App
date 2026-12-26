// Money check: drives the app's own functions and tries to make the totals disagree (sales, splits, discounts, refunds, VAT, till, points, stock, books).
const { chromium } = require('playwright');
const boot = require('./biz_boot.js');
let bad = 0, good = 0; const say = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  async function fresh(){
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    p.on('pageerror', e => { bad++; console.log('  FAIL PAGEERROR', e.message); }); await boot(p);
    await p.evaluate(async () => {
      const T = window.__t, R = T.refs, S = T.State; T.taxSetRegistration(true, '2020-01-01');
      const P = (id, name, sell, cost) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: cost, stockQty: 1000, category: 'x', taxCategory: 'STANDARD' });
      await P('a', 'Item 10', 10, 6); await P('h', 'Item 100', 100, 60); await P('m', 'Item 20', 20, 12); await P('n', 'Item 30', 30, 18); await P('k', 'Meat per kg', 19.99, 11);
      await R.customers.doc('c1').set({ name: 'Test Customer', balance: 0 });
      const wait = ms => new Promise(r => setTimeout(r, ms)); await wait(200);
      window.X = {
        wait, boss: { id: 'o', name: 'Owner' },
        cart(list){ S.cart = list.map(([id, q, price]) => { const x = S.products.find(y => y.id === id); return { productId: id, name: x.name, unitPrice: price != null ? price : x.sellPrice, cost: x.costPrice, qty: q, unit: '', maxQty: 999 }; }); },
        async sell(method, cust, extra){ const before = new Set(S.sales.map(s => s.id)); T.finalizeSale(method, cust, extra); await wait(950); try{ T.closeModal(); }catch(e){} return S.sales.find(s => !before.has(s.id)); },
        async refund(sale, picks, kind){ const r = T.refundSale(sale, picks, 'test', kind || 'refund', this.boss); await wait(150); return r.rec; },
        all(sale){ return T.saleRefundable(sale).map(x => ({ item: x.item, qty: x.left })); },
        async books(){ const G = await T.acctGather(), B = T.acctBuild(G), t = T.todayKey(), V = T.acctView(G, B, '2000-01-01', '2099-01-01'); const m = {}; B.journals.forEach(j => j.lines.forEach(l => { m[l.account] = (m[l.account] || 0) + l.dr - l.cr; })); Object.keys(m).forEach(k => m[k] = m[k] / 100); return { m, V, B, G, unbalanced: B.journals.filter(j => j.lines.reduce((a, l) => a + l.dr - l.cr, 0) !== 0).length }; },
        r: x => Math.round(x * 100) / 100
      };
    });
    return p;
  }
  const queue = []; const T1 = (name, fn) => { queue.push(run1(name, fn)); };
  const run1 = async (name, fn) => { const p = await fresh(); try { const r = await p.evaluate(fn); (Array.isArray(r) ? r : [r]).forEach(x => say(name + ': ' + x.what, x.ok, x.d)); } catch (e) { console.log('  FAIL TEST BROKE ' + name + ' ' + e.message); bad++; } await p.context().close(); };

  await T1('M1 split sale in the books', async () => { const T = window.__t, x = window.X; x.cart([['m', 1], ['n', 1]]);
    const s = await x.sell('card', null, { payments: [{ method: 'cash', amount: 20 }, { method: 'card', amount: 30 }] }); const till = T.tillTotals(null).totals, k = await x.books();
    return { what: 'N$50 paid N$20 cash + N$30 card; books must match the till', ok: (k.m['1000'] || 0) === till.cash && (k.m['1030'] || 0) === till.card, d: { till: { cash: till.cash, card: till.card }, books: { cash: k.m['1000'] || 0, card: k.m['1030'] || 0 }, unbalanced: k.unbalanced } }; });

  await T1('M2 split sale with a voucher, full refund', async () => { const T = window.__t, x = window.X; x.cart([['h', 1]]);
    const s = await x.sell('cash', null, { voucher: { platform: 'X', code: '1', amount: 40 }, payments: [{ method: 'cash', amount: 30 }, { method: 'card', amount: 30 }] });
    const r = await x.refund(s, x.all(s)); const back = -r.payments.reduce((a, q) => a + q.amount, 0), t = T.tillTotals(null).totals;
    return { what: 'customer paid N$60, voucher N$40; money back must be N$60 and the till must end on zero', ok: back === 60 && t.cash === 0 && t.card === 0, d: { paidBack: r.payments, voucher: r.voucher, tillAfter: t } }; });

  await T1('M3 discounted sale refunded one item at a time', async () => { const T = window.__t, x = window.X; x.cart([['a', 3]]); T.dscApply('amt', 10, null);
    const s = await x.sell('cash'); let back = 0, vat = 0; for (let i = 0; i < 3; i++) { const q = T.saleRefundable(s)[0]; const r = await x.refund(s, [{ item: q.item, qty: 1 }]); back += r.total; vat += r.tax.vat; }
    return { what: '3 x N$10 less N$10; three refunds must equal the N$20 paid', ok: x.r(s.total + back) === 0, d: { paid: s.total, refunded: x.r(-back), vatSale: s.tax.vat, vatRefunded: x.r(-vat) } }; });

  await T1('M4 plain sale refunded one item at a time, VAT', async () => { const T = window.__t, x = window.X; x.cart([['a', 3]]);
    const s = await x.sell('cash'); let back = 0, vat = 0; for (let i = 0; i < 3; i++) { const q = T.saleRefundable(s)[0]; const r = await x.refund(s, [{ item: q.item, qty: 1 }]); back += r.total; vat += r.tax.vat; }
    return { what: '3 x N$10 fully refunded; money and VAT must both end on zero', ok: x.r(s.total + back) === 0 && x.r(s.tax.vat + vat) === 0, d: { paid: s.total, refunded: x.r(-back), vatSale: s.tax.vat, vatRefunded: x.r(-vat) } }; });

  await T1('M5 weighed item refunded in parts', async () => { const T = window.__t, x = window.X; x.cart([['k', 1.5]]);
    const s = await x.sell('cash'); let back = 0; for (let i = 0; i < 3; i++) { const q = T.saleRefundable(s)[0]; const r = await x.refund(s, [{ item: q.item, qty: 0.5 }]); back += r.total; }
    return { what: '1.5 kg at N$19.99 refunded 0.5 kg at a time', ok: x.r(s.total + back) === 0, d: { paid: s.total, refunded: x.r(-back) } }; });

  await T1('M6 full refund and void, every payment way', async () => { const T = window.__t, x = window.X, out = [], S = T.State;
    for (const [m, ex] of [['cash'], ['card'], ['wallet'], ['credit'], ['cash', { voucher: { platform: 'X', code: '9', amount: 7.5 } }], ['cash', { payments: [{ method: 'cash', amount: 13.33 }, { method: 'card', amount: 16.67 }] }]]) for (const kind of ['refund', 'void']) {
      x.cart([['a', 1], ['m', 1]]); const c = m === 'credit' ? S.customers.find(z => z.id === 'c1') : null; const s = await x.sell(m, c, ex && JSON.parse(JSON.stringify(ex))); await x.refund(s, x.all(s), kind);
    }
    const t = T.tillTotals(null).totals, k = await x.books(), left = Object.keys(k.m).filter(a => k.m[a] !== 0).map(a => a + '=' + k.m[a]), bal = S.customers.find(z => z.id === 'c1').balance;
    return { what: '12 sales all reversed; till, customer balance, VAT and every account must be zero', ok: Object.values(t).every(v => v === 0) && !left.length && bal === 0 && T.taxPeriod(S.sales).vat === 0, d: { till: t, accountsNotZero: left, customerOwes: bal, vat: T.taxPeriod(S.sales).vat } }; });

  await T1('M7 till overview against the close screen', async () => { const T = window.__t, x = window.X, S = T.State; await T.refs.tills.doc('t1').set({ cashierId: S.session.userId, cashierName: 'Z', openingFloat: 500, openedAt: new Date().toISOString(), status: 'open' }); await x.wait(150); S.till.current = S.tillSessions.find(t => t.id === 't1');
    x.cart([['h', 2]]); await x.sell('cash'); T.openPaymentSheet(Object.assign({}, S.customers.find(z => z.id === 'c1'), { balance: 100 })); await x.wait(200); document.querySelector('#payAmt').value = '100'; document.querySelector('#payMethod').value = 'Cash'; document.querySelector('#paySave').click(); await x.wait(400);
    const ses = S.tillSessions.find(t => t.id === 't1'); const d = document.createElement('div'); d.innerHTML = T.renderTillOverviewView(); const over = d.querySelector('[data-till=t1] .amt').textContent;
    T.openCloseTillSheet(ses); await x.wait(200); const cc = document.querySelector('#tcCounted'); cc.value = '800'; cc.dispatchEvent(new Event('input', { bubbles: true })); const close = document.querySelector('#tcResult .num').textContent;
    return { what: 'float N$500 + cash sale N$200 + N$100 cash paid on account', ok: over === close, d: { overviewSays: over, closeScreenSays: close } }; });

  await T1('M8 credit sale screen', async () => { const T = window.__t, x = window.X, S = T.State, out = []; await T.refs.tills.doc('t1').set({ cashierId: S.session.userId, cashierName: 'Z', openingFloat: 500, openedAt: new Date().toISOString(), status: 'open' }); await x.wait(150); S.till.current = S.tillSessions.find(t => t.id === 't1');
    T.openCreditSaleSheet(S.customers.find(z => z.id === 'c1')); await x.wait(300); const set = (q, v, ev) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
    set('[data-prod="0"]', 'h', 'change'); await x.wait(100); set('[data-qty="0"]', '5'); set('#csPaid', '150'); set('#csNote', 'Pay on the 25th'); document.querySelector('#csSave').click(); await x.wait(700); try{ T.closeModal(); }catch(e){}
    const c = S.customers.find(z => z.id === 'c1'), k = await x.books(), ses = S.tillSessions.find(t => t.id === 't1'); T.openCloseTillSheet(ses); await x.wait(200); const cc = document.querySelector('#tcCounted'); cc.value = '650'; cc.dispatchEvent(new Event('input', { bubbles: true })); const rows = [...document.querySelectorAll('#tcResult .num')].map(e => e.textContent);
    return [{ what: 'N$500 on credit with the note "Pay on the 25th", N$150 paid now; books must show the same debt as the customer list', ok: k.m['1300'] === c.balance, d: { customerList: c.balance, booksCustomersOwe: k.m['1300'], openingEquity: k.m['3000'] || 0 } },
      { what: 'the N$150 paid now is in the drawer (float N$500), so the till must expect N$650', ok: /650/.test(rows[0]), d: { closeScreenExpects: rows[0], result: rows[2], accountUsedInBooks_1040: k.m['1040'] || 0 } }]; });

  await T1('M9 refund with loyalty points', async () => { const T = window.__t, x = window.X, S = T.State; T.btSave({ loyalty: Object.assign({}, T.loyCfg(), { on: true }) }); await x.wait(100); const cfg = T.loyCfg(); if (!T.loyOn()) return { what: 'could not switch loyalty on', ok: false, d: cfg };
    x.cart([['h', 10]]); T.LOY.custId = 'c1'; const s = await x.sell('cash'); const p1 = T.loyPoints(S.customers.find(z => z.id === 'c1')); await x.refund(s, x.all(s)); const p2 = T.loyPoints(S.customers.find(z => z.id === 'c1'));
    return { what: 'N$1,000 sale fully refunded; the points it earned must go too', ok: p2 === 0, d: { pointsAfterSale: p1, pointsAfterFullRefund: p2, worthNS: p2 * cfg.pointValue } }; });

  await T1('M10 voided sale in the assistant', async () => { const T = window.__t, x = window.X, S = T.State; x.cart([['h', 1]]); await x.sell('cash'); x.cart([['h', 2]]); const s = await x.sell('cash'); await x.refund(s, x.all(s), 'void'); const e = T.btEodFigures(T.todayKey()), a = T.docEndDayRequest('end of day');
    return { what: 'sales N$100 and N$200, the N$200 voided; assistant must agree with End of day', ok: /N\$ ?100\.00/.test(JSON.stringify(a)) && !/300/.test(JSON.stringify(a)), d: { endOfDay: e.revenue, assistant: (a && (a.lines || [a.text])).slice(0, 2) } }; });

  await T1('M10b refunded sale in the assistant', async () => { const T = window.__t, x = window.X; x.cart([['h', 1]]); await x.sell('cash'); x.cart([['h', 2]]); const s = await x.sell('cash'); await x.refund(s, x.all(s)); const e = T.btEodFigures(T.todayKey()), a = T.docEndDayRequest('end of day');
    return { what: 'same but refunded', ok: !/300/.test(JSON.stringify(a)), d: { endOfDay: e.revenue, assistant: (a && (a.lines || [a.text])).slice(0, 2) } }; });

  await T1('M11 selling more than the stock count, then refunding', async () => { const T = window.__t, x = window.X, S = T.State; await T.refs.products.doc('h').update({ stockQty: 2 }); await x.wait(100); x.cart([['h', 5]]); const s = await x.sell('cash'); const q1 = S.products.find(z => z.id === 'h').stockQty; await x.refund(s, x.all(s)); const q2 = S.products.find(z => z.id === 'h').stockQty;
    return { what: '2 counted, 5 sold, 5 returned; stock must be back to 2', ok: q2 === 2, d: { start: 2, afterSale: q1, afterRefund: q2, extraStockValueNS: (q2 - 2) * 60 } }; });

  await T1('M12 card sale with cash back, voided', async () => { const T = window.__t, x = window.X; x.cart([['h', 1]]); const s = await x.sell('card', null, { cashBack: 50 }); const a = await x.books(); await x.refund(s, x.all(s), 'void'); const k = await x.books(), t = T.tillTotals(null);
    return { what: 'N$100 card + N$50 cash back: till and books must agree on the cash', ok: (k.m['1000'] || 0) === t.totals.cash - t.cashBack, d: { afterSale: { cash: a.m['1000'], card: a.m['1030'] }, afterVoid: { cash: k.m['1000'], card: k.m['1030'], till: t.totals, tillCashBack: t.cashBack } } }; });

  await T1('M13 sale rung up while the close screen is open', async () => { const T = window.__t, x = window.X, S = T.State; await T.refs.tills.doc('t1').set({ cashierId: S.session.userId, cashierName: 'Z', openingFloat: 500, openedAt: new Date().toISOString(), status: 'open' }); await x.wait(150);
    T.openCloseTillSheet(S.tillSessions.find(t => t.id === 't1')); await x.wait(100); await T.refs.sales.doc('late').set({ items: [], total: 100, cost: 0, paymentMethod: 'cash', tillId: 't1', createdAt: new Date().toISOString() }); await x.wait(150);
    const cc = document.querySelector('#tcCounted'); cc.value = '600'; cc.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#tcWhy').value = 'x'; document.querySelector('#tcCloseBtn').click(); await x.wait(500); const z = S.tillSessions.find(t => t.id === 't1');
    return { what: 'a N$100 cash sale from a second device arrives while the cashier is counting', ok: z.variance === 0, d: { status: z.status, expected: z.expectedCash, counted: 600, variance: z.variance } }; });

  await T1('M15 split and voucher sale refunded in parts', async () => { const T = window.__t, x = window.X, out = [];
    x.cart([['a', 3], ['k', 0.333]]); T.dscApply('amt', 4.44, null); const tot = T.cartTotal(); const s = await x.sell('cash', null, { voucher: { platform: 'X', code: 'p', amount: 5 }, payments: [{ method: 'cash', amount: 11.11 }, { method: 'card', amount: x.r(tot - 5 - 11.11) }] });
    let back = 0, vat = 0, prof = 0; for (let i = 0; i < 4; i++) { const q = T.saleRefundable(s)[0]; const r = await x.refund(s, [{ item: q.item, qty: Math.min(1, q.left) }]); back += r.total; vat += r.tax.vat; prof += r.profit; }
    const t = T.tillTotals(null).totals, k = await x.books(), left = Object.keys(k.m).filter(a => k.m[a] !== 0);
    return { what: 'four part refunds of a discounted split sale with a voucher; every way of paying, VAT, profit and every account must end on zero', ok: x.r(s.total + back) === 0 && x.r(s.tax.vat + vat) === 0 && Math.abs(s.profit + prof) < 0.006 && Object.values(t).every(v => v === 0) && !left.length, d: { paid: s.total, back, vat: [s.tax.vat, vat], prof: [s.profit, prof], till: t, left: left.map(a => a + '=' + k.m[a]) } }; });

  await T1('M16 loyalty points on part refunds', async () => { const T = window.__t, x = window.X, S = T.State; T.btSave({ loyalty: Object.assign({}, T.loyCfg(), { on: true }) }); await x.wait(100);
    const s = Object.assign({ id: 'lp', items: [{ productId: 'h', name: 'Item 100', qty: 4, unitPrice: 100, cost: 60, lineTotal: 400 }, { productId: null, name: 'Points', qty: 1, unitPrice: -40, lineTotal: -40 }], total: 360, cost: 240, paymentMethod: 'cash', loyaltyCustomerId: 'c1', pointsEarned: 36, pointsRedeemed: 80, createdAt: new Date().toISOString() });
    await T.refs.sales.doc('lp').set(s); await T.refs.customers.doc('c1').update({ points: 100 }); await x.wait(100); const pts = () => T.loyPoints(S.customers.find(z => z.id === 'c1')), seen = [], sale = S.sales.find(z => z.id === 'lp');
    for (const q of [1, 3]) { await x.refund(sale, [{ item: sale.items[0], qty: q }]); seen.push(pts()); }
    const back = x.r(S.sales.filter(z => z.refundOf === 'lp').reduce((a, z) => a + z.total, 0));
    return { what: 'had 100, sale earned 36 and used 80; a quarter back gives 111, all back gives 144, and N$360 is returned', ok: seen[0] === 111 && seen[1] === 144 && back === -360, d: { seen, back } }; });

  await T1('M17 stock on part refunds when more was sold than counted', async () => { const T = window.__t, x = window.X, S = T.State, q = () => S.products.find(z => z.id === 'h').stockQty, seen = []; await T.refs.products.doc('h').update({ stockQty: 2 }); await x.wait(100); x.cart([['h', 5]]); const s = await x.sell('cash');
    for (const n of [1, 3, 1]) { await x.refund(s, [{ item: s.items[0], qty: n }]); seen.push(q()); } const old = { id: 'old1', items: [{ productId: 'h', name: 'Item 100', qty: 2, unitPrice: 100, cost: 60, lineTotal: 200 }], total: 200, cost: 120, paymentMethod: 'cash', createdAt: new Date().toISOString() };
    await T.refs.sales.doc('old1').set(old); await x.wait(100); await x.refund(S.sales.find(z => z.id === 'old1'), [{ item: old.items[0], qty: 2 }]); seen.push(q());
    return { what: '2 counted, 5 sold, back 1, 3, 1 gives 1, 2, 2; an older sale without the new record puts all 2 back', ok: seen.join() === '1,2,2,4', d: seen }; });

  await T1('M18 paid now by bank on a credit sale', async () => { const T = window.__t, x = window.X, S = T.State; await T.refs.tills.doc('t1').set({ cashierId: S.session.userId, cashierName: 'Z', openingFloat: 500, openedAt: new Date().toISOString(), status: 'open' }); await x.wait(150); S.till.current = S.tillSessions.find(t => t.id === 't1');
    T.openCreditSaleSheet(S.customers.find(z => z.id === 'c1')); await x.wait(300); const hid = document.querySelector('#csPayHowBox').style.display; const set = (q, v, ev) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
    set('[data-prod="0"]', 'h', 'change'); await x.wait(100); set('#csPaid', '40'); const shown = document.querySelector('#csPayHowBox').style.display; set('#csPayHow', 'Bank transfer', 'change'); document.querySelector('#csSave').click(); await x.wait(600); try{ T.closeModal(); }catch(e){}
    const k = await x.books(), ses = S.tillSessions.find(t => t.id === 't1');
    return { what: 'N$40 by bank goes to the bank, not the till, and the question shows only when something is paid', ok: hid === 'none' && shown === '' && k.m['1020'] === 40 && k.m['1300'] === 60 && T.tillExpected(ses) === 500 && T.dtExpected(ses, 0) === 500, d: { hid, shown, m: k.m, exp: T.tillExpected(ses) } }; });

  await T1('M19 every till figure', async () => { const T = window.__t, x = window.X, S = T.State; await T.refs.tills.doc('t1').set({ cashierId: S.session.userId, cashierName: 'Z', openingFloat: 500, customerCashIn: 100, openedAt: new Date().toISOString(), status: 'open' }); await x.wait(150); const ses = S.tillSessions.find(t => t.id === 't1');
    const a = T.tillExpected(ses), b = T.dtExpected(ses, 0); await T.refs.sales.doc('gone').set({ items: [], total: 50, cost: 0, paymentMethod: 'cash', tillId: 't1', createdAt: new Date().toISOString() }); await x.wait(100);
    T.openCloseTillSheet(ses); await x.wait(150); await T.refs.sales.doc('late').set({ items: [], total: 75, cost: 0, paymentMethod: 'cash', tillId: 't1', createdAt: new Date().toISOString() }); await x.wait(150); const cc = document.querySelector('#tcCounted'); cc.value = '650'; document.querySelector('#tcWhy').value = 'x'; document.querySelector('#tcCloseBtn').click(); await x.wait(300);
    const held = S.tillSessions.find(t => t.id === 't1').status === 'open', shown = document.querySelector('#tcResult .num').textContent, sum = document.querySelector('#tcSummary').textContent;
    return { what: 'Blaze and the close screen agree, and a late sale that changes the difference is shown before closing', ok: a === 600 && b === 600 && held && /725/.test(shown) && /125/.test(sum), d: { a, b, held, shown, sum } }; });

  const random = async ({ seed, split }) => { const T = window.__t, x = window.X, S = T.State; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
    for (let i = 0; i < 60; i++) { T.uiDone('finalizeSale'); const ids = ['a', 'h', 'm', 'n', 'k'], L = []; for (let j = 0; j <= rnd(3); j++) { const id = ids[rnd(5)]; if (!L.some(q => q[0] === id)) L.push([id, id === 'k' ? (1 + rnd(3000)) / 1000 : 1 + rnd(4)]); } x.cart(L); if (rnd(3) === 0) T.dscApply('pct', 1 + rnd(30), null);
      const tot = T.cartTotal(); let m = ['cash', 'card', 'wallet', 'credit'][rnd(4)]; const ex = {}; if (m === 'cash' && rnd(3) === 0 && tot > 5) ex.voucher = { platform: 'X', code: 'v' + i, amount: 5 }; else if (split && m === 'card' && tot > 2) ex.payments = [{ method: 'cash', amount: 1.11 }, { method: 'card', amount: x.r(tot - 1.11) }];
      const old = new Set(S.sales.map(s => s.id)); T.finalizeSale(m, m === 'credit' ? S.customers.find(z => z.id === 'c1') : null, ex); await x.wait(25); try{ T.closeModal(); }catch(e){} const s = S.sales.find(z => !old.has(z.id)); if (!s) throw new Error('sale not made'); if (rnd(4) === 0) { const r = T.saleRefundable(s)[0]; T.refundSale(s, [{ item: r.item, qty: r.item.productId === 'k' ? r.left : 1 }], 't', 'refund', x.boss); await x.wait(25); } }
    const z = v => x.r(v || 0), t = T.tillTotals(null).totals, k = await x.books(), sum = z(S.sales.reduce((a, s) => a + s.total, 0)), e = T.btEodFigures(T.todayKey()), vat = T.taxPeriod(S.sales).vat, bal = z(S.customers.find(q => q.id === 'c1').balance), f = T.dpFinSummary(T.todayKey(), T.todayKey()), till = z(Object.values(t).reduce((a, b) => a + b, 0));
    const c = { 'till = sales': till === sum, 'End of day = sales': z(e.revenue) === sum, 'finance page = sales': f.takings === sum, 'finance page profit = Profit and Loss': z(k.V.pl.net / 100) === f.net && z(k.V.pl.revenue / 100) === f.revenue, 'VAT = VAT in books': z(-k.m['2150']) === vat, 'journals balance': k.unbalanced === 0, 'customer list = books': bal === z(k.m['1300']), 'customer list = till credit': bal === t.credit, 'cash = books': z(k.m['1000']) === t.cash, 'card = books': z(k.m['1030']) === t.card, 'wallet = books': z(k.m['1010']) === t.wallet, 'vouchers = books': z(k.m['1350']) === t.voucher }, wrong = Object.keys(c).filter(q => !c[q]);
    return { what: S.sales.length + ' random records' + (split ? ' WITH split payments' : ', no split payments') + ', 12 comparisons', ok: !wrong.length, d: wrong.length ? { wrong, till: t, books: { cash: k.m['1000'], card: k.m['1030'], owe: k.m['1300'] }, customerOwes: bal } : { sum, vat, till: t } }; };
  for (const [seed, split] of [[1, 0], [2, 0], [3, 0], [4, 1]]) queue.push((async () => { const p = await fresh(); try { const x = await p.evaluate(random, { seed, split }); say('M14 seed ' + seed + ': ' + x.what, x.ok, x.d); } catch (e) { bad++; console.log('  FAIL TEST BROKE M14 ' + e.message.slice(0, 300)); } await p.context().close(); })());
  await Promise.all(queue);
  await b.close(); console.log('\n' + good + ' checks agreed, ' + bad + ' disagreed'); process.exit(bad ? 1 : 0);
})();

// Pesa Power: specials, wholesale, weight, serial numbers, lay by, gift vouchers, store credit, bank matching, and the books behind them.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + String(JSON.stringify(x)).slice(0, 500))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p); const ev = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms);
  await ev(async () => { const T = window.__t, r = T.refs.products, add = (id, o) => r.doc(id).set(Object.assign({ category: 'x', stockQty: 100, unit: 'each', costPrice: 5 }, o));
    await add('br', { name: 'Bread', sellPrice: 30, wholesalePrice: 24, wholesaleMin: 10 }); await add('mk', { name: 'Milk', sellPrice: 20, taxCategory: 'ZERO_RATED' }); await add('jm', { name: 'Jam', sellPrice: 40 });
    await add('bf', { name: 'Beef', sellPrice: 95, costPrice: 60, byWeight: true, plu: '123', unit: 'kg', stockQty: 10.5 }); await add('ph', { name: 'Phone', sellPrice: 1000, costPrice: 700, serialTrack: true, warrantyMonths: 12, stockQty: 3 });
    T.btSave({ specials: [{ id: 'm', type: 'multi', name: '2 bread for 50', items: [{ i: 'br', q: 1 }], qty: 2, price: 50, on: true }, { id: 'c', type: 'combo', name: 'Breakfast', items: [{ i: 'mk', q: 1 }, { i: 'jm', q: 1 }], price: 45, on: true }, { id: 'old', type: 'price', name: 'Old', items: [{ i: 'jm', q: 1 }], price: 1, to: '2020-01-01', on: true }] }); T.setTab('sell'); });
  await wait(300);
  const tot = async q => ev(q => { const T = window.__t; T.State.cart = []; q.forEach(x => { T.addToCart(x[0]); if (x[1] !== 1) T.setCartQty(x[0], x[1]); }); return T.cartTotal(); }, q);
  ck('3 bread: 2 for 50 and one at 30', (await tot([['br', 3]])) === 80);
  ck('4 bread is 100, and going back to 1 is 30', (await tot([['br', 4]])) === 100 && (await tot([['br', 1]])) === 30);
  ck('the combo takes 15 off, an ended special does nothing', (await tot([['mk', 1], ['jm', 1]])) === 45 && (await tot([['jm', 1]])) === 40);
  const vatl = await ev(() => { const T = window.__t; T.State.cart = []; T.addToCart('mk'); T.addToCart('jm'); return T.State.cart.filter(i => i.promo).map(i => i.taxCategory + i.unitPrice).sort(); });
  ck('a combo over two VAT kinds is shared between them', vatl.join() === 'STANDARD-10,ZERO_RATED-5', vatl);
  const bx = await ev(() => { const T = window.__t; const keep = T.State.settings.specials; T.State.settings.specials = [{ id: 'x', type: 'bxgy', name: 'B2G1', items: [{ i: 'mk', q: 1 }, { i: 'jm', q: 1 }], buy: 2, get: 1 }]; T.State.cart = []; T.addToCart('jm'); T.setCartQty('jm', 2); T.addToCart('mk'); const r = T.cartTotal(); T.State.settings.specials = keep; return r; });
  ck('buy 2 get 1 free gives the cheapest free', bx === 80, bx);
  ck('10 bread: wholesale 24 each beats 2 for 50', (await tot([['br', 10]])) === 240);
  ck('the order page shows the shelf price', await ev(() => { const T = window.__t; const k = T.State.settings.specials; T.State.settings.specials = [{ id: 'p', type: 'price', name: 'P', items: [{ i: 'jm', q: 1 }], pct: 25 }]; const r = T.shopRows(true).find(x => x.id === 'jm').p; T.State.settings.specials = k; return r === 30; }));
  // weight and scale labels
  ck('0.735 kg beef is 69.83', (await ev(() => { const T = window.__t; T.State.cart = []; T.pwrWeighAdd(T.pwrProd('bf'), 0.735); return T.cartTotal(); })) === 69.83);
  const lab = await ev(() => { const T = window.__t; T.btSave({ scaleCodes: { on: true, prefix: '2', kind: 'price' } }); const mk = v => { const c = '2000123' + String(v).padStart(5, '0'); let s = 0; for (let i = 0; i < 12; i++) s += +c[i] * (i % 2 ? 3 : 1); return c + (10 - s % 10) % 10; }; T.State.cart = []; const out = []; [4999, 3333].forEach(v => { const m = T.findProductByBarcode(mk(v)); T.addToCart(m.id); out.push(T.cartTotal()); }); return { out, bad: T.pwrScaleRead(mk(100).slice(0, 12) + 'x'), n: T.State.cart.length }; });
  ck('scale labels charge exactly the price on the label', lab.out.join() === '49.99,83.32' && lab.n === 1 && !lab.bad, lab);
  await ev(() => { const T = window.__t; T.State.cart = []; T.pwrWeighAdd(T.pwrProd('bf'), 0.735); T.finalizeSale('cash', null, { cashReceived: 100 }); }); await wait(1100);
  ck('stock falls by the exact weight', (await ev(() => window.__t.pwrProd('bf').stockQty)) === 9.765);
  // serial numbers
  await ev(() => { const T = window.__t; T.closeModal(); T.State.cart = []; T.addToCart('ph'); T.openChargeSheet(); });
  await p.fill('[data-sn="0"]', '35 1234'); await p.click('#snOk'); await p.waitForSelector('#confirmChargeBtn'); await p.click('#confirmChargeBtn'); await wait(1100);
  const sn = await ev(() => { const T = window.__t; const f = T.pwrSerialFind('1234'); return f.map(x => [x.serial, x.item.warrantyUntil > T.todayKey(), x.back]); });
  ck('the serial and warranty are found again', sn.length === 1 && sn[0][0] === '351234' && sn[0][1] && !sn[0][2], sn);
  await ev(() => { const T = window.__t; T.closeModal(); T.addToCart('ph'); T.openChargeSheet(); }); await p.fill('[data-sn="0"]', '351234'); await p.click('#snOk');
  ck('the same serial cannot be sold twice', !(await p.$('#confirmChargeBtn')) && !!(await p.$('#snOk')));
  // lay by
  await ev(() => { const T = window.__t; T.closeModal(); T.State.cart = []; T.addToCart('jm'); T.setCartQty('jm', 5); T.openChargeSheet(); }); await p.click('#pwrLay'); await p.fill('#lbName', 'Anna'); await p.fill('#lbDep', '50'); await p.click('#lbOk'); await wait(300);
  const lb = await ev(() => { const T = window.__t, l = T.State.laybys[0]; return { t: l.total, paid: T.pwrLaybyPaid(l.id), held: T.pwrLaybyHeld('jm'), free: T.shopRows(true).find(x => x.id === 'jm').m, sales: T.State.sales.length, stock: T.pwrProd('jm').stockQty }; });
  ck('a lay by holds goods and money without a sale', lb.t === 200 && lb.paid === 50 && lb.held === 5 && lb.free === 95 && lb.stock === 100 && lb.sales === 2, lb);
  const tb = () => ev(async () => { const T = window.__t, G = await T.acctGather(), B = T.acctBuild(G), v = T.acctView(G, B, '2000-01-01', '2099-01-01'), m = {}; v.tb.rows.forEach(r => { m[r.code] = r.close; }); return { m, fail: v.checks.filter(c => c.level === 'fail').length, rev: v.pl.revenue }; });
  let t1 = await tb(); ck('the books owe the deposit to the customer', t1.m['2200'] === -5000 && !t1.fail, t1);
  await p.fill('#lbAmt', '500'); await p.click('#lbPay'); ck('more than what is owed is refused', (await ev(() => { const T = window.__t; return T.pwrLaybyPaid(T.State.laybys[0].id); })) === 50);
  await p.fill('#lbAmt', '150'); await p.click('#lbPay'); await p.waitForSelector('#lbDone'); await p.click('#lbDone'); await wait(1100);
  const ld = await ev(() => { const T = window.__t, s = T.State.sales.find(x => x.laybyNo); return { st: T.State.laybys[0].status, total: s && s.total, paid: s && T.salePaidAmt(s), stock: T.pwrProd('jm').stockQty, held: T.pwrLaybyHeld('jm'), plat: T.voucherSummary().some(x => /Lay/.test(x.platform)) }; });
  ck('handing over makes the sale once, with no new money', ld.st === 'done' && ld.total === 200 && ld.paid === 0 && ld.stock === 95 && ld.held === 0 && !ld.plat, ld);
  let t2 = await tb(); ck('the deposit is cleared and the sale is in the books', !t2.m['2200'] && t2.rev - t1.rev === 20000 && !t2.fail, t2);
  // refund of a lay by goes to store credit, and the credit pays part of another sale
  const cr = await ev(() => { const T = window.__t, s = T.State.sales.find(x => x.laybyNo), it = s.items[0]; const r = T.refundSale(s, [{ item: it, qty: 1 }], 'test', 'refund', { name: 'Owner', id: 'o' }); return { code: r.gift.code, bal: T.pwrGiftBalance(r.gift.id), m: r.rec.paymentMethod }; });
  ck('the refund became store credit of 40', cr.bal === 40 && cr.m === 'voucher', cr);
  let t3 = await tb(); ck('the books owe 40 of store credit', t3.m['2210'] === -4000 && !t3.m['2200'] && !t3.fail, t3);
  await ev(() => { const T = window.__t; T.closeModal(); T.State.cart = []; T.addToCart('br'); T.setCartQty('br', 2); T.openChargeSheet(); }); await p.click('#vchOpen'); await p.selectOption('#vchPlat', '__gift'); await p.fill('#vchCode', cr.code.toLowerCase().replace(/-/g, ' ')); await p.click('#vchApply'); await p.waitForSelector('#vchRemove'); await p.click('#confirmChargeBtn'); await wait(1100);
  const us = await ev(c => { const T = window.__t; const s = T.State.sales.find(x => x.voucher && x.voucher.kind === 'gift' && x.total > 0); return { cash: s && T.salePaidAmt(s), t: s && s.total, bal: T.pwrGiftBalance(T.pwrGiftFind(c).id) }; }, cr.code);
  ck('store credit pays 40 of 50 and is used up', us.cash === 10 && us.t === 50 && us.bal === 0, us);
  let t4 = await tb(); ck('store credit is cleared in the books', !t4.m['2210'] && !t4.fail, t4);
  const rs = await ev(() => { const T = window.__t; T.PWR.refCredit = true; const s = T.State.sales.find(x => x.items.some(i => i.name === 'Phone')); const r = T.refundSale(s, [{ item: s.items[0], qty: 1 }], 't', 'refund', { name: 'O', id: 'o' }); T.PWR.refCredit = false; return { b: T.pwrGiftBalance(r.gift.id), paid: T.salePaidAmt(r.rec), back: T.pwrSerialFind('351234')[0].back }; });
  ck('a cash sale refunded as store credit gives no cash, and the serial shows refunded', rs.b === 1000 && rs.paid === 0 && rs.back, rs);
  await ev(() => { const T = window.__t; T.closeModal(); T.openBizSection('giftcards'); }); await p.click('#gfNew'); await p.fill('#gsA', '100'); await p.click('#gsOk'); await p.waitForSelector('#gvCode');
  let t5 = await tb(); ck('a sold voucher is money owed, not a sale', t5.m['2210'] === -110000 && t5.rev === t4.rev - 100000 && !t5.fail, t5);
  ck('the deposit log cannot be changed or removed', await ev(async () => { const T = window.__t, id = T.State.depositLog[0].id, a = T.State.depositLog[0].amount; try { await T.refs.depositLog.doc(id).update({ amount: 1 }); } catch (e) {} try { await T.refs.depositLog.doc(id).delete(); } catch (e) {} await new Promise(r => setTimeout(r, 200)); const d = T.State.depositLog.find(x => x.id === id); return !!d && d.amount === a; }));
  // cancel a lay by
  const cn = await ev(() => { const T = window.__t; T.closeModal(); T.State.cart = []; T.addToCart('jm'); const l = { no: 'LB-T', name: 'B', phone: '', total: 40, due: '2099-01-01', status: 'open', createdAt: new Date().toISOString(), items: [{ productId: 'jm', name: 'Jam', qty: 1, unitPrice: 40, cost: 5 }] }; const id = T.pwrPut('laybys', null, l); T.State.cart = []; const L = T.State.laybys.find(x => x.id === id); T.pwrLaybyPay(L, 15, 'bank'); T.pwrLaybyCancelSheet(L, { name: 'Owner' }); return id; });
  await p.click('#lcMoney'); await wait(200); let t6 = await tb(); ck('a cancelled lay by gives everything back', !t6.m['2200'] && !t6.fail && (await ev(i => window.__t.State.laybys.find(x => x.id === i).status, cn)) === 'cancelled', t6);
  // bank
  const rd = await ev(() => { const T = window.__t; return { a: T.pwrBankRead('Account: 1\nDate,Description,Debit,Credit,Balance\n05/12/2026,"SHOP, RENT","1,500.00",,1\n13/12/2026,CARD SETTLEMENT,,200.00,2').lines.map(l => [l.date, l.desc, l.amount]), b: T.pwrBankRead('Datum;Beskrywing;Bedrag\n2026-12-01;Koop;-1 234,56\n2026-12-01;Koop;-1 234,56').lines.map(l => l.id + l.amount), c: T.pwrBankRead('Date,Description,Amount\n12/25/2026,X,(10.00)\n1 Dec 26,Y,20.00Cr').lines.map(l => l.date + l.amount) }; });
  ck('different bank files are read', JSON.stringify(rd.a) === '[["2026-12-05","SHOP, RENT",-1500],["2026-12-13","CARD SETTLEMENT",200]]' && rd.b.length === 2 && rd.b[0] !== rd.b[1] && /-1234.56$/.test(rd.b[0]) && rd.c.join() === '2026-12-25-10,2026-12-0120', rd);
  const mt = await ev(() => { const T = window.__t, L = (id, date, amount, desc) => ({ id, date, amount, desc }); return T.pwrBankMatch([L('a', '2026-12-03', -100, 'x'), L('b', '2026-12-07', 291, 'POS SETTLEMENT'), L('c', '2026-12-07', 291, 'Transfer'), L('d', '2026-12-30', -100, 'x')], [{ k: 'exp:1', d: '2026-12-02', c: -10000, t: 'Rent' }, { k: 'card:1', d: '2026-12-04', c: 10000, t: 'Fri' }, { k: 'card:2', d: '2026-12-05', c: 20000, t: 'Sat' }]); });
  ck('exact amounts match, card days join with the bank fee, the rest stays open', mt.a && mt.a.keys[0] === 'exp:1' && mt.b && mt.b.keys.length === 2 && mt.b.diff === 9 && !mt.c && !mt.d, mt);
  await ev(() => { const T = window.__t; T.closeModal(); T.openBizSection('bankmatch'); }); const day = await ev(() => window.__t.todayKey());
  await p.setInputFiles('#bkFile', { name: 's.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Description,Amount\n' + day + ',NAMPOWER PREPAID,-250.00\n' + day + ',LAYBY B,15.00\n') }); await p.waitForSelector('[data-bl]', { timeout: 15000 }); await wait(300);
  ck('a bank payment for a lay by is matched by itself', (await ev(() => window.__t.State.bankLines.filter(l => l.match).length)) === 1);
  await p.click('[data-bl]'); ck('the kind of expense is guessed', (await p.inputValue('#blCat')) === 'Electricity'); await p.click('#blExp'); await wait(200); await p.evaluate(() => [...document.querySelectorAll('#modalRoot button, .overlay button')].filter(x => /Record the expense/.test(x.textContent)).pop().click()); await wait(400);
  ck('the expense is recorded once and matched', await ev(() => { const T = window.__t; return T.State.expenses.filter(e => e.amount === 250 && e.paidFrom === 'Bank').length === 1 && T.State.bankLines.every(l => l.match); }));
  ck('reading the same file again adds nothing', (await ev(d => window.__t.pwrBankImport('Date,Description,Amount\n' + d + ',NAMPOWER PREPAID,-250.00\n').fresh, day)) === 0);
  for (const k of ['specials', 'laybys', 'giftcards', 'weigh', 'serials', 'bankmatch', 'phonealerts']) { const t = await ev(k => { window.__t.closeModal(); window.__t.openBizSection(k); const h = document.querySelector('#modalRoot h2'); return h ? h.textContent : ''; }, k); ck('opens ' + k, !!t, t); if (process.env.SHOTS) { await wait(250); await p.screenshot({ path: process.env.SHOTS + '/' + k + '.png' }); } }
  ck('a backup holds the new records', await ev(() => { const x = window.__t.backupPayload(); return x.laybys.length === 2 && x.depositLog.length > 5 && x.giftCards.length === 3 && x.bankLines.length === 2; }));
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

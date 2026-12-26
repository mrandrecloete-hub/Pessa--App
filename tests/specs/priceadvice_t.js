// Price advice and the below cost warnings work on what the shop keeps after VAT; a shop without VAT sees no change.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let bad = 0, good = 0; const ck = (n, ok, d) => { ok ? good++ : bad++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (ok ? '' : '  -> ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  const run = async (name, vat, w) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: process.env.SHOT ? 2 : 1, serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => ck(name + ' page error', false, e.message));
    await p.addInitScript(() => { window.__classicForce = true; try { localStorage.setItem('pesa_look', 'classic'); } catch (e) {} }); await boot(p);
    const r = await p.evaluate(async vat => {
      const T = window.__t, R = T.refs, S = T.State, wait = ms => new Promise(q => setTimeout(q, ms)), out = {}, now = new Date().toISOString();
      T.taxSetRegistration(vat, vat ? '2020-01-01' : '');
      const P = (id, name, sell, cost, cat) => R.products.doc(id).set({ name, sellPrice: sell, costPrice: cost, stockQty: 1000, category: 'x', taxCategory: cat || 'STANDARD', createdAt: now });
      await P('a', 'Apple juice', 100, 90); await P('b', 'Candles', 133.5, 100); await P('z', 'Maize meal', 120, 100, 'ZERO_RATED'); await P('c', 'Drill bits', 115, 50); await wait(250);
      T.smCostScan(); await R.products.doc('c').update({ costPrice: 60 }); await wait(250);
      const A = T.smPriceAdvice(), low = Object.fromEntries(A.low.map(x => [x.product.id, [x.m, x.suggest, x.below]])); out.low = low; out.rise = A.rises.map(x => [x.product.id, x.oldM, x.newM, x.suggest]);
      const cart = q => [{ productId: 'a', name: 'Apple juice', unitPrice: 100, cost: 90, qty: q, unit: '', maxQty: 999, taxCategory: 'STANDARD' }];
      out.till = T.eliteAuditCart(cart(1)).map(x => x.text); out.thin = T.brainThinMargin().map(x => x.product.id + x.margin);
      S.cart = cart(2); T.finalizeSale('cash', null, {}); await wait(900); T.closeModal();
      const txt = f => { f(); const s = [...document.querySelectorAll('.sheet')].pop(), v = s.innerText; T.closeModal(); return v; };
      out.risk = (txt(() => T.openRiskSheet ? T.openRiskSheet() : T.openSmartSection('risk')).match(/About N\$[\d.,]+ lost/) || [''])[0];
      const M = T.docMarginRequest('margin check'), G = T.docPriceTargetRequest('suggest prices at 25% margin'); out.margin = M.text; out.target = G.lines; out.change = T.docCostChangeRequest('cost of candles is now 110').text;
      out.sheet = null; T.smOpenPriceSheet(); await wait(300); const sh = [...document.querySelectorAll('.sheet')].pop(); out.sheet = sh.innerText; out.wide = Math.max(sh.scrollWidth - sh.clientWidth, ...[...sh.querySelectorAll('.title, .sub')].map(e => e.scrollWidth - e.clientWidth)); await wait(3500); return out;
    }, vat);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + (vat ? 'vat' : 'no') + '.png' });
    const eq = (n, g, e) => ck(name + ': ' + n, JSON.stringify(g) === JSON.stringify(e), { got: g, exp: e });
    eq('advice: margin now, suggested price, below cost', r.low, w.low); eq('advice after a cost rise gives the old margin back', r.rise, w.rise);
    eq('check at the till', r.till, w.till); eq('thin margins', r.thin, w.thin); eq('risk warning names the real loss', r.risk, w.risk);
    ck(name + ': Blaze margin check', r.margin.startsWith(w.margin), r.margin); eq('Blaze prices at 25%', r.target, w.target); ck(name + ': a cost change keeps the margin', r.change.includes(w.change), r.change);
    ck(name + ': VAT is explained only when registered', /VAT/.test(r.sheet) === vat && /you keep N\$86\.96 after VAT/.test(r.sheet) === vat, r.sheet); ck(name + ': fits the screen and nothing is cut off', r.wide <= 1, r.wide);
    const after = await p.evaluate(async () => { const T = window.__t, A = T.smPriceAdvice(); T.smApplyPrices(A.low.concat(A.rises)); await new Promise(q => setTimeout(q, 400)); return { left: T.smPriceAdvice().low.length, m: T.State.products.map(x => T.dpMargin(x, x.sellPrice, x.costPrice)) }; });
    ck(name + ': after the change every product really earns the target', after.left === 0 && after.m.every(m => m >= 25), after);
    const ms = await p.evaluate(() => { const T = window.__t, S = T.State; S.products = Array.from({ length: 5000 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, sellPrice: 100, costPrice: 60 + i % 50 })); const t = performance.now(); T.smPriceAdvice(); T.brainThinMargin(); return Math.round(performance.now() - t); });
    ck(name + ': 5,000 products take under a second (' + ms + ' ms)', ms < 1000, ms);
  };
  await Promise.all([
    run('VAT registered', true, { low: { a: [-3.5, 138, true], b: [13.9, 153.5, false], z: [16.7, 133.5, false] }, rise: [['c', 50, 40, 138]], till: ['is priced below its cost once VAT is taken off'], thin: ['a-3'], risk: 'About N$6.09 lost', margin: '1 product(s) sell at or below cost and 0', target: ['Apple juice: -3% now, N$100.00 would become N$138.00', 'Candles: 14% now, N$133.50 would become N$153.35', 'Maize meal: 17% now, N$120.00 would become N$133.35'], change: '14% margin, the price goes from N$133.50 to N$146.85' }),
    run('not registered', false, { low: { a: [10, 120, false], z: [16.7, 133.5, false] }, rise: [['c', 56.5, 47.8, 138]], till: [], thin: [], risk: '', margin: 'No product sells', target: ['Apple juice: 10% now, N$100.00 would become N$120.00', 'Maize meal: 17% now, N$120.00 would become N$133.35'], change: '25% margin, the price goes from N$133.50 to N$146.85' })]);
  await b.close(); console.log('\n' + good + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.stack); process.exit(1); });

// The till counts every item sold, also in sales paid by voucher or by two methods.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ serviceWorkers:'block' })).newPage(); await boot(p, { demo:true });
  const t = await p.evaluate(async () => { const T = window.__t, n = new Date().toISOString(), s = (id, m, q, x) => T.refs.sales.doc(id).set(Object.assign({ tillId:'tt', items:[{ name:'A', qty:q, unitPrice:10, lineTotal:q * 10 }], total:q * 10, paymentMethod:m, createdAt:n }, x));
    await s('v1', 'cash', 2); await s('v2', 'voucher', 3, { voucher:{ platform:'Sanlam', amount:30 } }); await s('v3', 'split', 4, { payments:[{ method:'cash', amount:15 }, { method:'card', amount:25 }] }); return T.tillTotals('tt'); });
  const ok = t.itemTotal === 9 && t.totals.cash === 35 && t.totals.card === 25; console.log((ok ? '  ok   ' : '  FAIL ') + 'nine items, cash 35, card 25' + (ok ? '' : JSON.stringify(t))); await b.close(); console.log(ok ? 'ALL OK' : 'FAILED 1'); process.exit(ok ? 0 : 1);
})().catch(e => { console.log('  FAIL ' + e.message.slice(0, 300)); process.exit(1); });

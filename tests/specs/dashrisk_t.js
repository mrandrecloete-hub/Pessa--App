// The dashboard shows a risk analysis and suggested risk management, worked out from saved records.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 384, height: 750 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p, { demo: true });
  await p.waitForSelector('#dgRisk'); await p.waitForTimeout(4500);
  const r = await p.evaluate(() => [...document.querySelectorAll('#dgRisk .dg-risk')].map(e => [e.dataset.risk, e.dataset.level]));
  ck('six risk areas are listed', r.length === 6, r);
  ck('stock is rated from the products', r.some(x => x[0] === 'stock' && x[1] !== 'none'), r);
  ck('areas without records are not rated', r.some(x => x[0] === 'till' && x[1] === 'none'), r);
  await p.click('[data-pdgopen="dgManage"]');
  const m = await p.innerText('#dgManage');
  ck('a response is suggested and it is not called advice', /Accept and watch|Reduce/.test(m) && /not professional advice/.test(m), m);
  ck('the cards fit the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.locator('#dgRisks').screenshot({ path: '/tmp/risk.png' });
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

// Settings: the groups and the items inside them have room between them.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p);
  await p.evaluate(() => window.__t.openSettingsSheet()); await p.waitForSelector('.st-grp');
  await p.evaluate(() => { document.querySelector('.st-grp').open = true; }); await p.waitForTimeout(3500);
  const m = await p.evaluate(() => [parseFloat(getComputedStyle(document.querySelector('.st-grp')).marginTop), parseFloat(getComputedStyle(document.querySelector('.st-grp .st-b > .actions')).marginBottom)]);
  ck('there is space between groups and items', m[0] >= 20 && m[1] >= 14, m);
  await p.screenshot({ path: '/tmp/set.png' });
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

// Touch screen terminal: the touch layout switches on, buttons are big enough, and a cashier can sell by tapping only.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p, { demo: true });
  ck('the touch layout is on', await p.evaluate(() => document.documentElement.classList.contains('touch')));
  const h = await p.evaluate(() => [document.querySelector('#appSidebar .drawer-row').getBoundingClientRect().height, document.querySelector('#content .lt').getBoundingClientRect().height]);
  ck('menu rows and dashboard tiles keep their size', h[0] >= 56 && h[1] >= 100, h);
  await p.tap('#appSidebar [data-drawer-row="tab-sell"]'); await p.waitForTimeout(700);
  ck('a tap opens Sell', (await p.evaluate(() => window.__t.State.tab)) === 'sell');
  await p.screenshot({ path: '/tmp/touch.png' });
  const small = await p.evaluate(() => [...document.querySelectorAll('#content button, #appSidebar button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 47).map(e => e.outerHTML.slice(0, 80)));
  ck('buttons are at least 48 high', small.length === 0, small.slice(0, 5));
  await p.tap('#content >> text=Milk 1L'); await p.waitForTimeout(500);
  ck('tapping a product adds it to the cart', await p.evaluate(() => JSON.stringify(window.__t.State.cart || {}).length > 2));
  await p.tap('.cartbar'); await p.waitForTimeout(700);
  ck('tapping the cart bar opens it', !!(await p.$('#modalRoot .sheet')));
  await p.screenshot({ path: '/tmp/touch2.png' });
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

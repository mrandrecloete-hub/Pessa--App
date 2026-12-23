// The emoji window in Pesa Chat has a close button at its top right that closes it.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport:{ width:390, height:800 }, serviceWorkers:'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__classicForce = true; });
  await require('./biz_boot.js')(p, { demo: true });
  let fail = 0; const ck = (n, ok) => { console.log((ok ? 'ok  ' : 'FAIL ') + n); if (!ok) fail++; };
  await p.evaluate(() => window.__t.openInboxSheet()); await p.waitForTimeout(400);
  await p.locator('[data-conv="pesa-ai"]').first().click().catch(() => p.getByText('Blaze').last().click()); await p.waitForTimeout(400);
  await p.click('#mvEmo'); await p.waitForTimeout(200);
  const x = await p.locator('#mvEmoX').boundingBox(), w = await p.locator('.mv-emowrap').boundingBox();
  ck('the close button sits at the top right of the emoji window', !!x && !!w && x.y - w.y < 12 && (w.x + w.width) - (x.x + x.width) < 12);
  if (process.env.PESA_OUT) await p.screenshot({ path: process.env.PESA_OUT + 'emo.png' });
  await p.click('#mvEmoX'); await p.waitForTimeout(200);
  ck('tapping it closes the emoji window', await p.locator('.mv-emo').count() === 0);
  ck('the chat stays open', await p.locator('#mvText').count() === 1);
  ck('no page errors', errs.length === 0); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

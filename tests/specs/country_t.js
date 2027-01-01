// Country of the shop: Namibia is unchanged, another SADC country changes currency and VAT, and records lock it.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js'); let fail = 0;
const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d)); if (!c) fail++; };
(async () => { const b = await chromium.launch(); const c = await b.newContext({ serviceWorkers: 'block' }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await boot(p, { demo: true, name: 'SADC Shop' });
  const tile = async () => { await p.evaluate(() => window.__co.open()); await p.waitForSelector('#coSel'); };
  ck('Namibia by default', await p.evaluate(() => window.__co.sym() === 'N$' && window.__co.money(5) === 'N$5.00' && window.__co.rate() === 15));
  await tile(); ck('all 16 countries offered', await p.evaluate(() => new Set([...document.querySelectorAll('#coSel option')].map(o => o.value.slice(0, 2))).size) === 16);
  await p.selectOption('#coSel', 'BW'); await p.click('#coSave'); await p.waitForTimeout(400);
  ck('Botswana money and VAT', await p.evaluate(() => window.__co.money(5) === 'P5.00' && window.__co.rate() === 14));
  await p.evaluate(() => window.__t.setTab('sell')); await p.waitForTimeout(400);
  ck('no N$ left on the sell page', await p.evaluate(() => !document.getElementById('content').textContent.includes('N$')));
  await p.evaluate(() => { window.__t.State.sales.push({ id: 'x', total: 1 }); }); await tile();
  ck('locked once there are sales', await p.evaluate(() => document.getElementById('coSel').disabled && !document.getElementById('coSave') && window.__co.set('ZA') === false));
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0); })();

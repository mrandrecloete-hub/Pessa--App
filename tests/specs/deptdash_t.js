// Finance and HR dashboards: every tile opens a page without errors, and each department page goes back to its dashboard.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await require('./biz_boot.js')(p, { demo: true });
  const title = () => p.evaluate(() => { const h = [...document.querySelectorAll('.overlay .sheet h2')].pop(); const c = document.querySelector('#content'); return h ? h.innerText.trim() : 'TAB ' + (window.__t.State.tab) + ' ' + (c ? c.innerText.slice(0, 30) : ''); });
  for (const [fn, attr, head] of [['openFinanceDept', 'data-fd', 'Finance dashboard'], ['openFinanceDept', 'data-fg', 'Finance dashboard'], ['openHrDept', 'data-hd', 'HR dashboard']]) {
    const reset = async () => { await p.evaluate(f => { for (let i = 0; i < 6 && document.querySelector('.overlay'); i++) { document.querySelectorAll('.overlay').forEach(o => o.remove()); } window.__t.setTab('dashboard'); window.__t[f](); }, fn); await p.waitForTimeout(250); };
    await reset();
    ck(head + ' opens full screen', (await title()).toLowerCase() === head.toLowerCase() && !!(await p.$('.sheet.dp-dash')), await title());
    const keys = await p.$$eval('[' + attr + ']', (l, a) => l.map(e => e.getAttribute(a)), attr);
    ck(head + ' has tiles for ' + attr, keys.length >= 5, keys);
    for (const k of keys) {
      await reset(); const n = errs.length;
      await p.click('[' + attr + '="' + k + '"]'); await p.waitForTimeout(700);
      const t = await title();
      ck(attr + ' ' + k + ' opens: ' + t.replace(/\n/g, ' '), t !== head && errs.length === n, errs.slice(n));
      const back = await p.$('#bgBack, #cfBack, #ecBack, #pyBack, #rvBack, #emBack');
      if (back) { await back.click(); await p.waitForTimeout(300); ck(k + ' goes back to its dashboard', (await title()).toLowerCase() === head.toLowerCase(), await title()); }
    }
  }
  await p.evaluate(() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); window.__t.openFinanceDept(); }); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/fin.png' });
  await p.evaluate(() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); window.__t.openHrDept(); }); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/hr.png' });
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

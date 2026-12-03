// Wide screens: the navigation bar stays in view, also while a department dashboard is open, and its rows work from there.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p);
  ck('the navigation bar is shown', await p.isVisible('#appSidebar'));
  const look = await p.evaluate(() => { const c = getComputedStyle(document.getElementById('appSidebar')); return [c.backgroundColor, c.backgroundImage, c.borderRightWidth, c.boxShadow]; });
  ck('it is see through with no dividing line', JSON.stringify(look) === JSON.stringify(['rgba(0, 0, 0, 0)', 'none', '0px', 'none']), look);
  const line = await p.evaluate(() => getComputedStyle(document.querySelector('#appSidebar .sidebar-head')).borderBottomWidth);
  ck('no line under the name', line === '0px', line);
  const gap = await p.evaluate(() => { const a = document.querySelector('#content .me-msg[data-goteam]').getBoundingClientRect(), g = document.querySelector('#content .lt-grid').getBoundingClientRect(); return g.top - a.bottom; });
  ck('there is space between Employee tracking and the tiles', gap >= 22, gap);
  await p.waitForTimeout(3500); await p.screenshot({ path: '/tmp/blend.png' });
  await p.click('#appSidebar [data-drawer-row="dept-fin"]'); await p.waitForSelector('#fdPeriod'); await p.waitForTimeout(600);
  const box = await p.locator('#modalRoot .overlay').boundingBox();
  ck('the dashboard opens beside it', box.x >= 260 && await p.isVisible('#appSidebar'), box);
  const sw = (await p.locator('#modalRoot .sheet').boundingBox()).width; ck('the dashboard uses the wide space', sw > 900, sw);
  await p.screenshot({ path: '/tmp/side.png' });
  await p.click('#appSidebar [data-drawer-row="dept-hr"]'); await p.waitForSelector('[data-hd]');
  ck('another row works while a page is open', !(await p.$('#fdPeriod')));
  await p.click('#appSidebar [data-drawer-row="tab-till"]'); await p.waitForTimeout(500);
  ck('a tab row closes the page and opens the tab', !(await p.$('#modalRoot .overlay')) && !!(await p.$('#openDrawerBtn')));
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300);
  ck('on a phone the menu button is used instead', !(await p.isVisible('#appSidebar')) && await p.isVisible('#menuBtn'));
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

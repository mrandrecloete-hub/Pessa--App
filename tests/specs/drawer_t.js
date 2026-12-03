// Till page: the Open drawer button sends the drawer open signal to the Bluetooth receipt printer.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__sent = []; window.__asked = 0;
    const ch = { properties: { writeWithoutResponse: true }, writeValueWithoutResponse: async d => window.__sent.push(Array.from(d)) };
    const dev = { gatt: { connect: async () => ({ getPrimaryService: async () => ({ getCharacteristics: async () => [ch] }) }) } };
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { window.__asked++; return dev; } }, configurable: true });
  });
  await require('./biz_boot.js')(p);
  await p.evaluate(() => window.__t.setTab('till'));
  await p.waitForSelector('#openDrawerBtn');
  await p.click('#openDrawerBtn'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ sent: window.__sent, asked: window.__asked }));
  ck('the printer is requested once', r.asked === 1, r);
  ck('the drawer open signal is sent', JSON.stringify(r.sent) === '[[27,112,0,25,250]]', r);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

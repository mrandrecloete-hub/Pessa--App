// Till page: the drawer signal goes over USB or a serial port when that connection is chosen.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__usb = []; window.__ser = [];
    const dev = { open: async () => {}, claimInterface: async () => {}, configuration: { interfaces: [{ interfaceNumber: 0, alternate: { interfaceClass: 7, endpoints: [{ direction: 'out', type: 'bulk', endpointNumber: 1 }] } }] }, transferOut: async (ep, d) => { window.__usb.push(Array.from(d)); return { status: 'ok' }; } };
    Object.defineProperty(navigator, 'usb', { value: { getDevices: async () => [], requestDevice: async () => dev }, configurable: true });
    const port = { writable: null, open: async function () { this.writable = { getWriter: () => ({ write: async d => window.__ser.push(Array.from(d)), releaseLock: () => {} }) }; } };
    Object.defineProperty(navigator, 'serial', { value: { getPorts: async () => [], requestPort: async () => port }, configurable: true });
  });
  await require('./biz_boot.js')(p);
  await p.evaluate(() => window.__t.setTab('till'));
  for (const k of ['usb', 'serial']) {
    await p.selectOption('#tillConnSel', k);
    await p.click('#openDrawerBtn'); await p.waitForTimeout(500);
  }
  const r = await p.evaluate(() => ({ usb: window.__usb, ser: window.__ser }));
  ck('USB gets the drawer signal', JSON.stringify(r.usb) === '[[27,112,0,25,250]]', r);
  ck('serial gets the drawer signal', JSON.stringify(r.ser) === '[[27,112,0,25,250]]', r);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

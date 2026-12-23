// The Blaze key page: made on the owner's device, carries only the Blaze computer, sets up another owner's shop when its code is opened. Owner only.
const { chromium } = require('playwright'); let fail = 0; const ck = (n, c, d) => { console.log((c ? 'ok   ' : 'FAIL ') + n, c || d === undefined ? '' : JSON.stringify(d).slice(0, 400)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), errs = [], dev = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => errs.push(e.message)); await require('./biz_boot.js')(p, { demo: true }); return p; };
  const A = await dev(); ck('nothing to print before the key is filled in', /first/.test(await A.evaluate(() => window.__t.aiKeyPdfAsk())));
  await A.evaluate(() => window.__t.aiSave({ url: 'https://ai.test/assistant', key: 'private-server-key', bzSrv: 'https://blaze.test', bzSrvKey: 'blaze-page-key-1' }));
  const r = await A.evaluate(async () => { const T = window.__t, d = await T.aiKeyPdf(), raw = d.output('datauristring'); return { pages: d.getNumberOfPages(), raw, link: T.aiKeyLink(), back: T.aiUnB64(T.aiKeyLink().split('pesaai=')[1]) }; });
  require('fs').writeFileSync((process.env.PESA_OUT || '/tmp/') + 'blaze-key-test.pdf', Buffer.from(r.raw.split('base64,')[1], 'base64'));
  ck('one page', r.pages === 1, r.pages); ck('the code carries only the Blaze computer', JSON.stringify(r.back) === JSON.stringify({ s: 'https://blaze.test', sk: 'blaze-page-key-1' }), r.back);
  ck('only the owner can make it', await A.evaluate(() => { const T = window.__t, o = T.State.session.role; T.State.session.role = 'manager'; const x = T.aiKeyPdfAsk(); T.State.session.role = o; return /Only the owner/.test(x); }));
  await A.evaluate(() => window.__t.openAiSettingsSheet()); await A.click('#aiKeyPdf'); await A.waitForTimeout(400); ck('it asks and warns before making the page', /Everyone who has this page/.test(await A.innerText('body')));
  const B = await dev(); ck('another shop opens the code', await B.evaluate(l => window.__t.aiApplySetup(l), r.link)); await B.evaluate(() => window.__t.aiShopTick()); await B.waitForTimeout(200);
  const c = await B.evaluate(() => { const T = window.__t, x = T.aiCfg(); return { k: x.bzSrvKey, s: x.bzSrv, key: x.key, shop: T.aiShopUsed(), on: T.aiBlazeSrvOn(), ready: T.aiReady() }; }); ck('its whole shop has Blaze, without the other owner\'s server key', c.k === 'blaze-page-key-1' && c.shop && c.on && c.ready && c.key === '', c);
  await B.evaluate(l => { const T = window.__t; T.aiApplySetup('#pesaai=' + T.aiB64({ s: 'https://blaze.test', sk: 'blaze-page-key-2' })); T.aiShopTick(); }); await B.waitForTimeout(200); ck('a new page replaces the old key for the whole shop', await B.evaluate(() => window.__t.aiShopUsed() && window.__t.aiCfg().bzSrvKey === 'blaze-page-key-2'));
  ck('a broken code is refused', await B.evaluate(() => { const T = window.__t; return !T.aiApplySetup('#pesaai=' + T.aiB64({ s: 'http://bad', sk: 'x' })) && !T.aiApplySetup('#pesaai=' + T.aiB64({ u: 'https://a.b', s: 'https://blaze.test', sk: 'blaze-page-key-3' })); }));
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

// The privacy wording must match what the server really keeps, in English, Afrikaans and German. PESA_BASE and PESA_NAME let RoyalStay and Hospitality use it too.
const { chromium } = require('playwright'); let bad = 0; const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
const BASE = process.env.PESA_BASE || 'http://localhost:8933/index.html', PESA = !process.env.PESA_BASE;
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport:{ width:390, height:844 } }), errs = []; await c.addInitScript(() => localStorage.setItem('pesaNoPreview', '1'));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName', 'Word Shop'); await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit'); await p.waitForSelector('#cnAgree', { timeout:20000 });
  const con = await p.evaluate(() => document.body.innerText);
  ok(/What the developer can and cannot see/i.test(con), 'the agreement a new user accepts has the new heading');
  ok(!/no way to open|has no server|cannot see your financial records/i.test(con), 'and none of the old promises');
  if(PESA) ok(/orders customers place on it/.test(con) && /words of each alert/.test(con), 'it names online orders and phone alerts');
  await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForFunction(() => window.__t.State.session && window.__t.State.company); await p.waitForTimeout(1500);
  const src = await p.evaluate(async () => (await (await fetch([...document.scripts].map(s => s.src).find(s => /app\.js/.test(s)) || location.href)).text()));
  for(const w of ['no server of ours', 'zero access', 'no central server trackers', 'has no way to open', 'The developer has no server']) ok(!src.includes(w), 'gone from the app: ' + w);
  const lang = f => require('fs').readFileSync(require('path').join(process.env.PESA_LANG || process.cwd(), f), 'utf8');
  for(const f of ['lang_af.js', 'lang_de.js']){ const t = lang(f); ok(['What the developer can and cannot see', 'Promise two: your own device first', 'are the protections that apply to your business and what you can still do.'].every(k => t.includes(k)), f + ' has the new texts'); }
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing runs off the side'); ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 400)); process.exit(1); });

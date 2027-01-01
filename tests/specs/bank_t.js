// The company's bank account is locked: the customer asks, the owner of the product releases it on the licence admin page, and only that device sees it. In the app and on the website.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const BASE = process.env.PESA_BASE || 'http://localhost:8933/index.html', APP = process.env.PESA_APP || 'pesa', OUT = process.env.PESA_OUT || '', SRV = 'https://acc.test/access', N = '1234567890';
let bad = 0; const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  let dir = __dirname; while(!fs.existsSync(path.join(dir, 'supabase/functions/bank'))) dir = path.dirname(dir);
  const { mkBank } = await import(path.join(dir, 'tests/bank_mock.mjs')), { mkAccess } = await import(path.join(dir, 'tests/access_mock.mjs')), h = mkBank(), acc = await mkAccess(), b = await chromium.launch(), errs = []; let net = true;
  const H = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*' };
  const serve = async r => { if(!net) return r.abort(); const q = r.request(); if(q.method() === 'OPTIONS') return r.fulfill({ status:204, headers:H }); const x = await h.call(new URL(q.url()).searchParams.get('a'), JSON.parse(q.postData() || '{}'), (q.headers().authorization || '').replace('Bearer ', '')); r.fulfill({ status:x.status, headers:H, contentType:'application/json', body:JSON.stringify(x.body) }); };
  const c = await b.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:'block' }); await c.route('https://acc.test/**', r => /\/bank/.test(r.request().url()) ? serve(r) : r.fulfill({ status:200, headers:H, contentType:'application/json', body:'{}' }));
  await c.addInitScript(() => { try{ localStorage.setItem('pesaNoPreview', '1'); }catch(e){} });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName', 'Kudu Shop'); await p.fill('#rcOwnerPassword', 'aaaa1111'); await p.fill('#rcOwnerPassword2', 'aaaa1111'); await p.click('#rcSubmit'); await p.waitForSelector('#cnAgree', { timeout:20000 }); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card');
  await p.evaluate(o => { try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} window.__t.setContact({ email:'a@b.na', wa:'0836768512' }); window.__t.setAcc(o); }, { server:SRV, pub:acc.pub });
  const open = async () => { await p.evaluate(() => { window.__t.closeModal(); window.__t.openPaySheet(); }); await p.waitForSelector('#payAmt'); }, txt = () => p.innerText('#payRoot'), row = () => [...h.rows.values()].pop();
  await open(); let t = await txt();
  ok(/Beware of fake bank details/.test(t) && /do not pay/.test(t) && /Bank details are locked/.test(t), 'the Pay page warns about fraud and says the account is locked', t);
  ok(!/\d{9,}/.test(t.replace(/[A-Z]+-[A-Z0-9-]+/g, '')) && !(await p.$('#payWa')), 'no account number, and nothing to send yet', t);
  await p.fill('#blName', ''); await p.fill('#blPhone', ''); await p.fill('#blMail', ''); await p.click('#blAsk'); ok(/Fill in your name/.test(await p.innerText('#blMsg')) && !h.rows.size, 'a name and a way to reach them are needed');
  await p.fill('#blName', 'Anna'); await p.fill('#blPhone', '12'); await p.click('#blAsk'); ok(/Check the phone/.test(await p.innerText('#blMsg')) && await p.inputValue('#blName') === 'Anna', 'a wrong number is refused, what was typed stays');
  await p.fill('#blPhone', '081 234 5678'); await p.click('[data-payper="yearly"]'); ok(await p.inputValue('#blPhone') === '081 234 5678', 'choosing yearly keeps what was typed');
  net = false; await p.click('#blAsk'); await p.waitForFunction(() => /Could not reach/.test((document.getElementById('blMsg') || {}).innerText || '')); ok(!h.rows.size, 'without internet it says so'); net = true;
  if(OUT) await p.screenshot({ path:OUT + 'bank_ask_' + APP + '.png' });
  await p.click('#blAsk'); await p.waitForSelector('#blWa');
  ok(h.rows.size === 1 && row().status === 'pending' && row().app === APP && row().business === 'Kudu Shop', 'the request reached the server', row()); ok(new RegExp('licence_admin\\.html#bank-' + row().id).test(decodeURIComponent(await p.getAttribute('#blWa', 'href'))), 'the WhatsApp message links to the licence admin page');
  if(OUT) await p.screenshot({ path:OUT + 'bank_wait_' + APP + '.png' });
  await p.click('#blCheck'); await p.waitForTimeout(400); ok(!(await txt()).includes(N), 'not approved yet: still locked');

  // the owner decides on the licence admin page
  const admin = await b.newContext({ viewport:{ width:390, height:844 } }), a = await admin.newPage(); a.on('pageerror', e => errs.push('admin ' + e.message)); a.on('dialog', d => d.accept());
  await admin.route('https://trinqddnhirohnqotbax.supabase.co/**', r => { const u = r.request().url(), m = r.request().method(), J = o => r.fulfill({ status:200, headers:H, contentType:'application/json', body:JSON.stringify(o) }); if(m === 'OPTIONS') return r.fulfill({ status:204, headers:H }); if(/\/auth\//.test(u)) return J({ access_token:'good' }); if(/\/bank/.test(u)) return serve(r); return J(/a=me/.test(u) ? { email:'boss@mula.na' } : /a=keys_status/.test(u) ? { exists:false } : { requests:[] }); });
  const id = row().id; await a.goto(new URL('/', BASE).origin.replace(/:\d+$/, ':8933') + '/tools/licence_admin.html#bank-' + id).catch(() => {});
  const hasAdmin = await a.$('#lEmail');
  if(hasAdmin){
    await a.fill('#lEmail', 'boss@mula.na'); await a.fill('#lPass', 'x'); await a.click('#lGo'); await a.waitForSelector('[data-bank="' + id + '"]');
    ok(/Kudu Shop/.test(await a.innerText('[data-bank="' + id + '"]')) && !(await a.content()).includes(N), 'the request is on the licence admin page, without the account number');
    if(OUT) await (await a.$('#bank')).screenshot({ path:OUT + 'bank_admin1.png' });
    await a.click('[data-bank="' + id + '"] [data-release]'); await a.waitForSelector('[data-bank="' + id + '"] [data-lock]'); ok(row().status === 'released', 'one tap releases it');
    ok(!decodeURIComponent(await a.getAttribute('[data-tell]', 'href')).includes(N), 'the WhatsApp message to the customer holds no account number'); if(OUT) await (await a.$('#bank')).screenshot({ path:OUT + 'bank_admin2.png' });
  } else await h.call('release', { id }, 'good');

  await p.click('#blCheck'); await p.waitForFunction(n => document.querySelector('#payRoot').innerText.includes(n), N); t = await txt();
  ok(/Test Company CC/.test(t) && /123456/.test(t) && /Unlocked for you until/.test(t) && /Beware of fake/.test(t) && !!(await p.$('#payWa')), 'then the account shows on this device, with the fraud warning and the proof of payment button', t);
  if(OUT){ await p.setViewportSize({ width:390, height:1700 }); await p.waitForTimeout(300); await p.screenshot({ path:OUT + 'bank_open_' + APP + '.png' }); await p.setViewportSize({ width:390, height:844 }); }
  ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes(N), 'the account is never saved on the device');
  await p.evaluate(() => window.__t.closeModal()); if(hasAdmin) { await a.click('[data-lock]'); await a.waitForFunction(i => /locked/.test(document.querySelector('[data-bank="' + i + '"] .pill').textContent), id); } else await h.call('lock', { id }, 'good');
  await open(); await p.waitForSelector('#blAsk'); ok(!(await txt()).includes(N) && /can ask again/.test(await txt()), 'after Lock again it is closed at once');

  // the page on the website
  const site = path.join(dir, 'mula'), w = await b.newContext({ viewport:{ width:390, height:844 } }), q = await w.newPage(); q.on('pageerror', e => errs.push('site ' + e.message));
  await w.route('https://site.test/**', r => { const f = path.join(site, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ path:f }) : r.fulfill({ status:404, body:'' }); }); await w.route('https://trinqddnhirohnqotbax.supabase.co/**', serve);
  await q.goto('https://site.test/bank.html'); await q.waitForSelector('#bkForm:not([hidden])'); ok(/Beware of fake bank details/.test(await q.innerText('main')), 'the website page warns about fraud');
  await q.click('#bkAsk'); ok(/business name/.test(await q.innerText('#bkErr')), 'names are needed'); await q.fill('#bkFirm', 'Oryx Lodge'); await q.fill('#bkName', 'Ben'); await q.fill('#bkMail', 'ben@oryx.na'); if(OUT) await q.screenshot({ path:OUT + 'bank_site1.png', fullPage:true }); await q.click('#bkAsk'); await q.waitForSelector('#bkWait:not([hidden])');
  ok(row().app === 'mula' && !(await q.content()).includes(N), 'the website request waits, still locked', row()); await h.call('release', { id:row().id }, 'good'); await q.click('#bkCheck'); await q.waitForSelector('#bkOpen:not([hidden])');
  ok((await q.innerText('#bkOpen')).includes(N) && /Unlocked for Oryx Lodge/.test(await q.innerText('#bkOpen')), 'after release this browser sees the account'); if(OUT) await q.screenshot({ path:OUT + 'bank_site2.png' });
  const o = await (await b.newContext()).newPage(); await o.context().route('https://site.test/**', r => { const f = path.join(site, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ path:f }) : r.fulfill({ status:404, body:'' }); }); await o.goto('https://site.test/bank.html'); await o.waitForSelector('#bkForm:not([hidden])'); ok(!(await o.content()).includes(N), 'another browser sees nothing');
  // a real looking account number must never be in what we publish
  const pub = ['app.js', 'royalstay/app.js', 'tools/licence_admin.html', 'mula/bank.html', 'mula/js/bank.js', 'site/index.html', 'lodge/index.html', 'docs/provisioning/13_bank_requests.sql', 'supabase/functions/bank/index.ts', 'supabase/functions/_shared/bankhandler.mjs'].filter(f => fs.existsSync(path.join(dir, f))).filter(f => /accountNumber["']?\s*:\s*["'](?!0{10})\d{6,}/.test(fs.readFileSync(path.join(dir, f), 'utf8'))); ok(!pub.length, 'no account number is written in the code or on the websites', pub);
  ok(!errs.length, 'no page errors', errs); await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 500)); process.exit(1); });

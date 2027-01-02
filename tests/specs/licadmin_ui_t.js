// The licence admin page, driven in a real browser against the real server logic (database, vault and email in memory).
const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); if (!c) fail++; };
(async () => {
  const { handle } = await import('../../supabase/functions/_shared/licadmin.mjs'); const { make } = await import('../../supabase/functions/_shared/licdocs.mjs'); const { ASSETS } = await import('../../supabase/functions/_shared/assets.mjs'); const { jsPDF } = require('jspdf');
  const rows = [], keys = [], vault = {}, mails = []; let n = 0; const SELLER = { name:'Mula Pride Technologies CC', email:'a@b.c', whatsapp:'081 821 1692', place:'Windhoek, Namibia' };
  const deps = { db:{ byRef:async r => rows.filter(x => x.ref === r).map(x => ({ ...x })), byId:async id => { const r = rows.find(x => x.id === id); return r ? { ...r } : null; }, insert:async r => { rows.push({ ...r }); }, update:async (id, p) => { Object.assign(rows.find(x => x.id === id), p); },
      claim:async (id, from, p) => { const r = rows.find(x => x.id === id); if (!r || from.indexOf(r.status) < 0) return null; Object.assign(r, p); return { ...r }; }, all:async () => rows.map(x => ({ ...x })),
      keyCurrent:async () => keys.filter(k => k.status === 'active')[0] || null, keyInsert:async r => { keys.push({ ...r }); }, keyRetire:async id => { keys.find(k => k.id === id).status = 'replaced'; } },
    vault:{ put:async (k, v) => { vault[k] = v; }, get:async k => vault[k], del:async k => { delete vault[k]; } }, mail:async m => { mails.push(m); }, now:() => Date.now(), genId:() => 'id' + (++n), makeDocs:() => make(jsPDF, ASSETS, SELLER),
    verifyAdmin:async t => t === 'good-token' ? 'owner@mula.test' : '', adminEmail:'owner@mula.test', adminUrl:'https://x.test/admin', seller:SELLER };
  const ANON = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from('{"role":"anon"}').toString('base64url') + '.sig-sig-sig-sig';
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{ width:412, height:915 }, acceptDownloads:true });
  await ctx.route('https://proj.supabase.co/**', async route => {
    const rq = route.request(), u = new URL(rq.url()); const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*', 'access-control-allow-methods':'*', 'access-control-expose-headers':'content-disposition' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status:204, headers:CORS });
    if (u.pathname === '/auth/v1/token') { const bd = JSON.parse(rq.postData()); return route.fulfill({ status:bd.password === 'right' ? 200 : 400, headers:{ ...CORS, 'content-type':'application/json' }, body:JSON.stringify(bd.password === 'right' ? { access_token:'good-token' } : { error:'bad' }) }); }
    let body = {}; try { body = JSON.parse(rq.postData() || '{}'); } catch (e) {}
    const out = await handle({ method:rq.method(), action:u.searchParams.get('a') || '', query:Object.fromEntries(u.searchParams), headers:rq.headers(), body }, deps);
    if (out.file) return route.fulfill({ status:out.status, headers:{ ...CORS, 'content-type':out.file.type, 'content-disposition':'attachment; filename="' + out.file.name + '"' }, body:out.file.text });
    route.fulfill({ status:out.status, headers:{ ...CORS, 'content-type':'application/json' }, body:JSON.stringify(out.body) });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const dialogs = []; let answers = [];
  p.on('dialog', async d => { dialogs.push(d.message()); await d.accept(d.type() === 'prompt' ? (answers.length ? answers.shift() : '') : undefined); });
  await p.goto('http://localhost:8933/tools/licence_admin.html');
  ck('it opens straight at the sign in, with the server already filled in', await p.isVisible('#login') && !(await p.isVisible('#setup')) && !(await p.isVisible('#app')));
  await p.click('#lSetup');
  ck('Change project asks for the project, and nothing else is shown', await p.isVisible('#setup') && !(await p.isVisible('#login')) && !(await p.isVisible('#app')));
  await p.fill('#sUrl', 'https://proj.supabase.co'); await p.fill('#sAnon', ANON); await p.click('#sSave');
  ck('then the sign in', await p.isVisible('#login') && !(await p.isVisible('#app')));
  await p.fill('#lEmail', 'owner@mula.test'); await p.fill('#lPass', 'wrong'); await p.click('#lGo'); await p.waitForSelector('#lMsg .msg.bad');
  ck('a wrong password is refused', /Wrong email or password/.test(await p.innerText('#lMsg')) && !(await p.isVisible('#app')));
  await p.fill('#lPass', 'right'); await p.click('#lGo'); await p.waitForSelector('#kMake');
  ck('signed in: the keys section offers Set up signing keys', await p.isVisible('#kMake') && /owner@mula.test/.test(await p.innerText('#who')));
  await p.click('#kMake'); await p.waitForSelector('#kBackup');
  const priv = JSON.parse(Object.values(vault)[0]);
  ck('keys made: fingerprint and public key are shown, the private key is not', /[0-9A-F]{4} [0-9A-F]{4}/.test(await p.innerText('#keyBox')) && (await p.innerText('#pubTxt')).includes('"kty":"EC"') && !(await p.content()).includes(priv.d));
  ck('the owner was emailed the public key', mails.length === 1 && /Public key/.test(mails[0].text));
  answers = ['pass phrase long enough', 'pass phrase long enough'];
  const dl = p.waitForEvent('download'); await p.click('#kBackup'); const dwn = await dl; const txt = fs.readFileSync(await dwn.path(), 'utf8');
  ck('the backup downloads as an encrypted file without the private key', /licence-signing-key-backup/.test(dwn.suggestedFilename()) && JSON.parse(txt).cipher === 'AES-256-GCM' && !txt.includes(priv.d));
  const chk = async (body, pass, re) => { answers = pass === null ? [] : [pass]; const c = p.waitForEvent('filechooser'); await p.click('#kCheck'); await (await c).setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(body) }); await p.waitForFunction(r => new RegExp(r).test(document.getElementById('keyMsg').innerText), re, { timeout: 15000 }).catch(() => {}); return new RegExp(re).test(await p.innerText('#keyMsg')); };
  ck('Check my backup: the right passphrase proves the key in use, without showing it', await chk(txt, 'pass phrase long enough', 'backup works') && !(await p.content()).includes(priv.d));
  ck('Check my backup: a wrong passphrase and another file are refused', await chk(txt, 'wrong passphrase', 'does not open') && await chk('{}', null, 'not a licence key backup'));
  const { webcrypto: wc } = require('crypto'), oldK = await wc.subtle.exportKey('jwk', (await wc.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])).privateKey), sg = await import(require('path').resolve(__dirname, '../../supabase/functions/_shared/sign.mjs'));
  ck('Check my backup: an older key is not accepted', await chk(JSON.stringify(await sg.encryptBackup(oldK, 'older passphrase', {})), 'older passphrase', 'older key'));
  answers = ['replace']; await p.click('#kReplace'); await p.waitForFunction(() => /Not replaced/.test(document.getElementById('keyMsg').innerText));
  ck('Replace keys with the wrong words does nothing, and warns first', keys.length === 1 && dialogs.some(x => /stop working/.test(x)));
  await handle({ method:'POST', action:'request', query:{}, headers:{}, body:{ ref:'PESA-UIUI-0001', shop:'<img src=x onerror=alert(1)> Shop', email:'cust@x.test', plan:'business', period:'monthly', app:'pesa' } }, deps);
  await p.click('#reload'); await p.waitForSelector('.req.awaiting_payment');
  ck('the request shows, customer text is shown as plain text', (await p.innerText('.req')).includes('<img src=x onerror=alert(1)> Shop') && (await p.$$('.req img')).length === 0);
  ck('before confirming there is no Send button', !(await p.innerText('.req')).includes('Send to customer'));
  await p.click('.req button.gold'); await p.waitForFunction(() => /Payment confirmed/.test(document.getElementById('reqMsg').innerText));
  ck('Confirm payment: preview email to the owner, nothing to the customer', mails.filter(m => /PREVIEW/.test(m.subject)).length === 1 && !mails.some(m => m.to === 'cust@x.test') && rows[0].status === 'ready_to_send');
  await p.click('#tabs button:has-text("Ready to send")'); await p.waitForSelector('.req.ready_to_send'); await p.click('.req.ready_to_send button:has-text("Send to customer")'); await p.waitForFunction(() => /Sent to/.test(document.getElementById('reqMsg').innerText));
  ck('Send to customer: customer emailed with key and two PDFs, owner copied, marked issued', rows[0].status === 'issued' && mails.filter(m => m.to === 'cust@x.test').length === 1 && mails.some(m => /^COPY/.test(m.subject)) && mails.filter(m => m.to === 'cust@x.test')[0].attachments.length === 2);
  const csvd = p.waitForEvent('download'); await p.click('#csv'); const cs = fs.readFileSync(await (await csvd).path(), 'utf8'); ck('CSV downloads with the record and no licence key', /PESA-UIUI-0001/.test(cs) && !/PESA1\./.test(cs));
  // the simple way: no email set up at all
  deps.mail = null; const sent = mails.length;
  await handle({ method:'POST', action:'request', query:{}, headers:{}, body:{ ref:'PESA-NMAA-0002', shop:'No Mail Shop', email:'', plan:'pro', period:'monthly', app:'pesa' } }, deps);
  await p.reload(); await p.waitForSelector('.req.awaiting_payment'); await p.click('.req.awaiting_payment button.gold'); await p.waitForSelector('.req.ready_to_send');
  const st = () => handle({ method:'GET', action:'status', query:{ ref:'PESA-NMAA-0002' }, headers:{} }, deps);
  ck('without email: Confirm payment works, and the shop gets nothing yet', (await st()).body.status === 'pending' && /Now tap Send to customer/.test(await p.innerText('#reqMsg')));
  await p.click('.req.ready_to_send button:has-text("Send to customer")'); await p.waitForFunction(() => /switches on by itself/.test(document.getElementById('reqMsg').innerText));
  const got = (await st()).body; ck('then Send to customer: the app can collect its licence, no email address needed, no email sent', got.status === 'issued' && /^PESA1\./.test(got.key) && got.plan === 'pro' && mails.length === sent, got);
  await p.click('#logout'); ck('signing out hides everything', !(await p.isVisible('#app')) && await p.isVisible('#login'));
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL error ' + (e && e.stack || e)); process.exit(1); });

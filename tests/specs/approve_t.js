// The owner's approval page (tools/approve.html): sign in, see who asks, approve, and send the approval on WhatsApp.
const { chromium } = require('playwright'), path = require('path');
let bad = 0;
const ok = (c, n, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); if(!c) bad++; };
(async () => {
  const { mkAccess } = await import(path.join(__dirname, '../access_mock.mjs')), h = await mkAccess();
  const b = await chromium.launch(), c = await b.newContext({ viewport:{ width:390, height:844 } }), errs = [], H = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*' };
  const S = 'a'.repeat(64), OUT = process.env.PESA_OUT || '';
  const add = (id, o) => h.call('request', Object.assign({ id, secret:S, app:'pesa', business:'Kudu <b>Shop</b>', person:'Anna', phone:'0812345678', email:'', channel:'whatsapp', terms:'terms and privacy 1.5' }, o));
  await add('KUDU2345');
  await add('LDGE2345', { app:'royalstay', business:'Oryx Lodge', email:'ben@oryx.na', channel:'email' });
  await add('SPAM2345', { business:'Spam' });
  let tok = 'good', renewed = 0;
  await c.route('https://trinqddnhirohnqotbax.supabase.co/**', async r => {
    const q = r.request(), u = new URL(q.url());
    if(q.method() === 'OPTIONS') return r.fulfill({ status:204, headers:H });
    const B = JSON.parse(q.postData() || '{}'), J = (s, o) => r.fulfill({ status:s, headers:H, contentType:'application/json', body:JSON.stringify(o) });
    if(u.pathname.endsWith('/logout')) return J(200, {});
    if(u.pathname.includes('/auth/')){
      const g = u.searchParams.get('grant_type');
      if(g === 'password' && B.password !== 'right') return J(400, {});
      if(g === 'refresh_token'){ renewed++; if(B.refresh_token !== 'R1') return J(400, {}); }
      return J(200, { access_token:tok, refresh_token:'R1' });
    }
    const x = await h.call(u.searchParams.get('a'), B, (q.headers().authorization || '').replace('Bearer ', '')); J(x.status, x.body);
  });
  const U = 'http://localhost:8933/tools/approve.html', p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const note = t => p.waitForFunction(x => document.getElementById('note').textContent.includes(x), t);
  await p.goto(U + '#LDGE2345');
  ok(await p.isVisible('#login') && !(await p.isVisible('#app')), 'nothing is shown before signing in');
  await p.fill('#em', 'boss@mula.na'); await p.fill('#pw', 'wrong'); await p.click('#go'); await note('Wrong');
  ok(!(await p.isVisible('#app')), 'a wrong password stays out');
  tok = 'other'; await p.fill('#pw', 'right'); await p.click('#go'); await note('not the owner');
  ok(!(await p.isVisible('#app')), 'another account stays out');
  tok = 'good'; await p.fill('#pw', 'right'); await p.click('#go'); await p.waitForSelector('.card[data-id]');
  ok(await p.getAttribute('.card[data-id]', 'data-id') === 'LDGE2345', 'the request from the message is on top');
  ok((await p.$$('.card[data-id]')).length === 3 && !(await p.$('.card h2 b')), 'all waiting requests are listed, names are shown as plain text');
  if(OUT) await p.screenshot({ path:OUT + 'approve1.png' });
  ok((await p.getAttribute('[data-id=KUDU2345] a[href*="wa.me"]', 'href')).startsWith('https://wa.me/264812345678?text='), 'talk to the customer on WhatsApp first');
  await p.click('[data-id=KUDU2345] [data-ok]'); await p.waitForSelector('[data-id=KUDU2345] [data-wa]');
  const m = decodeURIComponent(await p.getAttribute('[data-id=KUDU2345] [data-wa]', 'href'));
  ok(/approved to use Pesa Retail/.test(m) && /trial runs until \d+ \w+ \d{4}/.test(m) && /index\.html#open=[a-f0-9]{64}/.test(m), 'approve, then send it on WhatsApp', m);
  ok((await h.call('check', { id:'KUDU2345', secret:S })).body.status === 'approved', 'the waiting app is let in');
  if(OUT) await p.screenshot({ path:OUT + 'approve2.png' });
  await p.goto('about:blank'); await p.goto(U + '#LDGE2345'); await p.waitForSelector('[data-id=LDGE2345]');
  ok(renewed >= 1, 'the phone stays signed in, so the next approval is one tap');
  await p.selectOption('[data-id=LDGE2345] [data-days]', '30'); await p.click('[data-id=LDGE2345] [data-ok]'); await p.waitForSelector('[data-id=LDGE2345] [data-wa]');
  ok(h.sent.pop().to === 'ben@oryx.na' && h.rows.get('LDGE2345').days === 30 && /emailed/.test(await p.textContent('[data-id=LDGE2345]')), 'approval by email goes out by itself, with the trial you chose');
  await p.goto('about:blank'); await p.goto(U + '#SPAM2345'); await p.waitForSelector('[data-id=SPAM2345]'); await p.click('[data-id=SPAM2345] [data-no]');
  await p.waitForFunction(() => !document.getElementById('note').textContent && !document.querySelector('#list [data-id=SPAM2345]'));
  ok(h.rows.get('SPAM2345').status === 'refused', 'refuse');
  await p.click('#out'); await p.reload(); ok(await p.isVisible('#login'), 'sign out forgets the device');
  ok(!errs.length, 'no page errors', errs);
  await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('  FAIL crashed', e.message.slice(0, 500)); process.exit(1); });

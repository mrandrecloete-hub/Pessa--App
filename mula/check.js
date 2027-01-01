// Checks the Mula Pride website: every page loads, no errors, every internal link and picture exists, nothing scrolls sideways on a phone.
// Run from the repository folder after: python3 mula/build.py   then   node mula/check.js [shots]
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname); const shots = process.argv[2] === 'shots'; let fail = 0;
const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.xml': 'text/xml', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(res => srv.listen(8975, res)); const B = 'http://localhost:8975/';
  const pages = ['index.html', 'about.html', 'services.html', 'products.html', 'documents.html', 'contact.html', 'privacy.html', 'terms.html'];
  const b = await chromium.launch();
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp }); const bad404 = [];
    for (const f of pages) {
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      p.on('response', r => { if (r.status() >= 400) bad404.push(r.url()); });
      await p.goto(B + f); await p.waitForLoadState('load'); await p.evaluate(() => { document.querySelectorAll('.rv').forEach(e => e.classList.add('in')); document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager'); }); await p.waitForTimeout(300);
      const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, h1: (document.querySelector('h1') || {}).textContent || '', imgs: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src) }));
      ck(name + ' ' + f + ': no errors, no sideways scroll, pictures load', errs.length === 0 && m.over <= 1 && m.imgs.length === 0, { errs, over: m.over, imgs: m.imgs });
      if (shots && (f === 'index.html' || f === 'products.html' || f === 'contact.html')) await p.screenshot({ path: '/tmp/claude-0/stk/mula_' + name + '_' + f.replace('.html', '') + '.png', fullPage: true });
      await p.close();
    }
    ck(name + ': no missing files', bad404.length === 0, bad404); await ctx.close();
  }
  // internal links
  const ctx = await b.newContext(); const p = await ctx.newPage(); const missing = [];
  for (const f of pages) { await p.goto(B + f); const hs = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))); for (const h of hs) { if (/^(https?:|mailto:|#)/.test(h)) continue; const file = h.split('#')[0]; if (file && !fs.existsSync(path.join(root, file))) missing.push(f + ' -> ' + h); } }
  ck('every internal link points to a page that exists', missing.length === 0, missing);
  // the contact form builds an email
  await p.goto(B + 'contact.html'); await p.fill('#cfName', 'Test'); await p.fill('#cfMail', 'a@b.co'); await p.fill('#cfMsg', 'Hello'); let url = '';
  await p.route('mailto:**', r => r.abort()); p.on('request', r => { if (r.url().startsWith('mailto:')) url = r.url(); });
  await p.evaluate(() => { window.__o = []; window.open = u => { window.__o.push(u); return {}; }; });
  await p.click('#contactForm button[type=submit]'); const wu = decodeURIComponent(await p.evaluate(() => window.__o[0] || '')); ck('Send on WhatsApp opens the chat with the message', wu.startsWith('https://wa.me/264836768512?text=') && /Name: Test\nEmail: a@b\.co/.test(wu) && /Hello$/.test(wu));
  await p.click('#cfByMail'); const l = await p.evaluate(() => ['cfGmail', 'cfApp'].map(i => decodeURIComponent(document.getElementById(i).href))); ck('Send by email offers Gmail, the email app and copy', await p.isVisible('#cfGmail') && await p.isVisible('#cfCopy') && /^https:\/\/mail\.google\.com\/.*to=mulapride[@]pesanamibia\.com/.test(l[0]) && l[1].startsWith('mailto:mulapride' + '@pesanamibia.com?subject=') && l.every(x => /Hello$/.test(x)));
  await p.locator('#contactForm').screenshot({ path: '/tmp/mform.png' });
  await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[href^="mailto:"]')) e.preventDefault(); })); await p.click('.citem a[href^="mailto:"]'); await p.waitForTimeout(300); ck('tapping the address says what happened', /mulapride[@]pesanamibia\.com/.test(await p.textContent('#mailNote')));
  await p.fill('#cfMsg', ''); await p.click('#contactForm button[type=submit]'); ck('an empty message shows a warning', /fill in/i.test(await p.textContent('#cfErr')));
  await b.close(); srv.close(); console.log(fail ? 'FAILED ' + fail : 'all ok'); process.exit(fail ? 1 : 0);
})();

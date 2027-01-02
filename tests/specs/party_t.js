// The agreements name the company itself, in every language and on the website, and anyone who accepted the older text is asked again.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), boot = require('./biz_boot.js');
const RS = path.basename(path.resolve(__dirname, '../..')) === 'royalstay', APP = RS ? 'RoyalStay' : 'Pesa', ROOT = path.resolve(__dirname, RS ? '../../..' : '../..'), WEB = ROOT + (RS ? '/lodge/' : '/site/');
const CO = 'Mula Pride Technologies CC, ', NO = 'CC/2026/14761', AD = 'Unit 30, La Rene Complex, Kleine Kuppe, Windhoek', OLD = /Van Rensburg|RoyalStay Hospitality/;
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x).slice(0, 400))); if (!c) fail++; };
const names = s => s.includes(CO) && s.includes(NO) && s.includes(AD) && s.includes(APP) && !OLD.test(s);
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000); await boot(p);
  const J = JSON.parse(fs.readFileSync(ROOT + (RS ? '/royalstay' : '') + '/docs/legal.json', 'utf8')), terms = J.docs.terms.intro, priv = await p.evaluate(() => window.__t.PRIV.I);
  ck('the terms name the company, its number and address', names(terms), terms); ck('the privacy agreement names the same company', names(priv), priv);
  const txt = f => fs.readFileSync(WEB + f, 'utf8').replace(/&amp;/g, '&');
  ck('the website shows the same words', txt('terms.html').includes(terms) && txt('privacy.html').includes(priv), 0);
  for (const f of ['terms.html', 'refunds.html']) ck(f + ' shows the version of the app', txt(f).includes('Version ' + J.version) && txt(f).includes(J.updated), 0);
  // somebody who accepted the older version
  for (const lang of ['en', 'af', 'de']) {
    await p.evaluate(l => { const t = window.__t; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf('pesa_consent_') === 0 || k.indexOf('_consent_') > 0) localStorage.setItem(k, JSON.stringify({ v: '1.5x', at: '2026-12-01T10:00:00Z' })); } t.State.settings = Object.assign({}, t.State.settings, { language: l }); return t.refs.settings.set(t.State.settings); }, lang);
    await p.evaluate(() => window.__t.checkAuthAndRoute()); await p.waitForSelector('#cnAgree'); await p.waitForTimeout(500); await p.evaluate(() => window.__t.checkAuthAndRoute()); await p.waitForTimeout(200);
    const s = await p.evaluate(() => document.body.innerText); ck('asked again in ' + lang + ', with the company named', s.includes(CO) && s.includes(NO) && s.includes(AD) && !OLD.test(s), s.slice(0, 700));
    if (lang !== 'en') ck('and translated in ' + lang, (lang === 'af' ? /Dit is tussen jou en Mula/ : /Sie gilt zwischen Ihnen und Mula/).test(s), s.slice(0, 500));
    if (process.env.PARTY_SHOT) await p.screenshot({ path: process.env.PARTY_SHOT + APP + '_' + lang + '.png' });
  }
  await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); ck('accepting opens the app again', true);
  await p.evaluate(() => window.__t.checkAuthAndRoute()); await p.waitForTimeout(300); ck('and it does not ask twice', !(await p.isVisible('#cnAgree').catch(() => false)), 0);
  ck('no page errors', !errs.length, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL test broke ' + e.message.slice(0, 400)); process.exit(1); });

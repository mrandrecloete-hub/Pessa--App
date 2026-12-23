// Pesa Chat in a shop with no employees (owner, 2026-12-23: "i cannot type a message"): the typing box is there on a computer, and a phone says what to do.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 760 }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p, { demo: true }); const inbox = () => p.evaluate(() => { window.__t.closeModal(); window.__t.openInboxSheet(); });
  await inbox(); ck('on a computer the typing box is there at once', await p.isVisible('#mvText')); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/alone.png' });
  await p.click('#mvText'); await p.keyboard.type('How many rice left?'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ck('typing and Enter work', /Rice 2kg: \d+ left/.test(await p.innerText('#mvChat')), await p.innerText('#mvChat'));
  await p.click('#mvNew'); ck('the plus button says what to do', /no employees/.test(await p.innerText('.mv-c-pop'))); await p.click('.mv-c-pop [data-a]'); await p.waitForSelector('#sfName'); ck('and opens the add employee form', true);
  await p.setViewportSize({ width: 390, height: 844 }); await inbox(); ck('a phone shows the list with the same help', /no employees/.test(await p.innerText('#pcList'))); await p.click('[data-pcblaze]'); ck('and opens the typing box', await p.isVisible('#mvText')); ck('no page errors', !errs.length, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();

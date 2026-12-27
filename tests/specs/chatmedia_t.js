// Pesa Chat: all emojis with search and skin tones, GIFs, the sticker maker and attaching files.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport:{ width:390, height:800 }, serviceWorkers:'block', acceptDownloads:true }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__classicForce = true; });
  await require('./biz_boot.js')(p, { demo: true });
  let fail = 0; const ck = (n, ok) => { console.log((ok ? 'ok  ' : 'FAIL ') + n); if (!ok) fail++; };
  const shot = async n => { if (process.env.PESA_OUT) await p.screenshot({ path: process.env.PESA_OUT + n + '.png' }); };
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const mine = () => p.evaluate(() => window.__t.State.messages.filter(m => m.kind === 'message').map(m => ({ img:(m.img || '').slice(0, 22), stk:m.stk, gif:m.gif, body:m.body, fname:m.fname, file:(m.file || '').slice(0, 37) })));
  await p.evaluate(() => window.__t.refs.users.doc('u2').set({ name:'Maria', role:'cashier', active:true })); await wait();
  await p.evaluate(() => window.__t.openInboxSheet()); await wait();
  await p.locator('[data-thread="u2"]').click().catch(async () => { await p.click('#mvNew'); await p.click('.mv-c-pop [data-pi] >> nth=1'); }); await p.waitForSelector('#mvText');
  await p.click('#mvEmo'); await wait();
  const counts = [];
  for (let i = 0; i < 9; i++) { await p.click('[data-cat="' + i + '"]'); counts.push(await p.locator('[data-emo]').count()); }
  ck('nine emoji groups, well over 1000 emojis (' + counts.reduce((a, n) => a + n, 0) + ')', counts.every(n => n > 50) && counts.reduce((a, n) => a + n, 0) > 1000);
  await p.fill('#mvEmoQ', 'namibia'); await wait(150);
  ck('search finds the Namibian flag', (await p.locator('[data-emo]').first().textContent()) === '🇳🇦');
  await p.fill('#mvEmoQ', 'thumbs up'); await p.click('#mvTone'); await wait(150); await p.locator('[data-emo]').first().click();
  ck('a skin tone applies and the emoji goes in the box', (await p.inputValue('#mvText')).indexOf('👍') === 0 && Array.from(await p.inputValue('#mvText')).length === 2);
  await p.fill('#mvEmoQ', ''); await p.click('[data-cat="0"]'); await wait(200); ck('the picked group is the one marked', (await p.getAttribute('.mv-pick-cats button.on', 'data-cat')) === '0'); await shot('emoji');
  await p.click('#mvSend'); await wait();
  // GIF
  const gif = Buffer.from('R0lGODlhAQABAIAAAP8AAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
  await p.click('#mvEmo'); await wait(200); if (!(await p.locator('[data-tab="gif"]').count())) { await p.click('#mvEmo'); await wait(200); }
  await p.click('[data-tab="gif"]'); await wait();
  await p.setInputFiles('#mvGifIn', { name:'a.gif', mimeType:'image/gif', buffer:gif }); await wait(800);
  ck('a GIF from the phone is kept', await p.locator('.mv-grid2 img[data-i]').count() === 1);
  await p.locator('.mv-grid2 img[data-i]').click(); await wait();
  ck('tapping it sends it', (await mine()).some(m => m.gif && m.img === 'data:image/gif;base64,'));
  await p.click('#mvEmo'); await wait(200); await p.click('[data-tab="gif"]'); await wait();
  ck('36 Pesa GIFs are offered', await p.locator('[data-pg]').count() === 36);
  await p.locator('[data-pg="thank-you"]').scrollIntoViewIfNeeded(); await wait(600); await shot('pesagifs');
  const before = (await mine()).length; await p.locator('[data-pg="thank-you"]').click(); await wait(900);
  const sent = await mine();
  ck('tapping a Pesa GIF sends it', sent.length === before + 1 && sent.some(m => m.gif && m.img === 'data:image/gif;base64,'));
  // sticker
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 200); x.fillStyle = '#c22'; x.beginPath(); x.arc(100, 100, 60, 0, 7); x.fill(); return c.toDataURL().split(',')[1]; });
  await p.click('#mvEmo'); await wait(200); await p.click('[data-tab="stk"]'); await wait();
  await p.setInputFiles('#mvStkIn', { name:'s.png', mimeType:'image/png', buffer:Buffer.from(png, 'base64') }); await wait();
  await p.check('[data-s="cut"]'); await p.fill('[data-s="bottom"]', 'SHARP'); await wait(200);
  const alpha = await p.evaluate(() => { const c = document.querySelector('.mv-stk-pre canvas'); const x = c.getContext('2d'); return [x.getImageData(30, 160, 1, 1).data[3], x.getImageData(160, 160, 1, 1).data[3]]; });
  ck('the plain background is taken away and the picture stays', alpha[0] === 0 && alpha[1] === 255);
  await shot('maker'); await p.click('[data-stk]'); await wait(900);
  ck('the sticker is sent', (await mine()).some(m => m.stk && /^data:image\/(webp|png)/.test(m.img)));
  await p.click('#mvEmo'); await wait(200); await p.click('[data-tab="stk"]'); await wait();
  ck('and kept for next time', await p.locator('.mv-grid2 img[data-i]').count() === 1);
  ck('50 Pesa stickers are offered', await p.locator('[data-ps]').count() === 50);
  await p.locator('[data-ps="heart"]').scrollIntoViewIfNeeded(); await wait(900); await shot('stickers');
  ck('every Pesa sticker file loads', await p.evaluate(async () => (await Promise.all([...document.querySelectorAll('[data-ps]')].map(i => fetch(i.getAttribute('src')).then(async r => r.ok && (await r.blob()).size < 200001)))).every(Boolean)));
  const n0 = (await mine()).length; await p.locator('[data-ps="birthday-cake"]').click(); await wait(1200);
  const got = await mine();
  ck('tapping a Pesa sticker sends it', got.length === n0 + 1 && got.filter(m => m.stk && m.img.indexOf('data:image/webp') === 0).length >= 1);
  // files
  await p.click('#mvClip'); await wait(200); await shot('attach');
  ck('the paperclip offers photo, camera and file', await p.locator('[data-att="photo"],[data-att="cam"],[data-att="doc"]').count() === 3);
  await p.setInputFiles('#mvDoc', { name:'evil.html', mimeType:'text/html', buffer:Buffer.from('<script>1</script>') }); await wait();
  ck('a web page file is refused', await p.locator('#mvFileX').count() === 0);
  await p.setInputFiles('#mvDoc', { name:'big.zip', mimeType:'application/zip', buffer:Buffer.alloc(1200000) }); await wait();
  ck('a file over the limit is refused', await p.locator('#mvFileX').count() === 0);
  await p.setInputFiles('#mvDoc', { name:'Price list.pdf', mimeType:'application/pdf', buffer:Buffer.from('%PDF-1.4\n%%EOF') }); await wait(700);
  await p.click('#mvSend'); await wait(700);
  ck('a PDF is sent as a file', (await mine()).some(m => m.fname === 'Price list.pdf' && m.file.indexOf('data:application/octet-stream') === 0));
  await shot('chat');
  await p.locator('[data-file]').click(); await wait(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-sv]')]);
  ck('it opens and saves under its own name', dl.suggestedFilename() === 'Price list.pdf' && await p.locator('[data-op]').count() === 1);
  ck('no page errors', errs.length === 0); if (errs.length) console.log(errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();

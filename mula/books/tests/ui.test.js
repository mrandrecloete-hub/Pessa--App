/* Mula Books screen test in a simulated browser (jsdom with a stand in for IndexedDB).
   Run: NODE_PATH=<folder with jsdom and fake-indexeddb>/node_modules node mula/books/tests/ui.test.js
   It opens the app, loads the sample company, visits every page, makes an invoice, receives the money, processes a bank line,
   runs every report as PDF and CSV, and fails on any error shown on screen or written to the console. */
'use strict';
const path = require('path'), fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');
require('fake-indexeddb/auto');
const root = path.join(__dirname, '..');
let fail = 0, n = 0; const errs = [];
function ok(name, cond, extra){ n++; if(cond) console.log('  ok   ' + name); else { fail++; console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const vc = new VirtualConsole(); vc.on('error', e => errs.push(String(e && e.stack || e))); vc.on('jsdomError', e => { const t = String(e && e.message || e); if(!/HTMLCanvasElement.prototype.getContext/.test(t)) errs.push(t); });
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url:'https://example.test/mula/books/', runScripts:'outside-only', pretendToBeVisual:true, virtualConsole:vc });
  const w = dom.window; w.indexedDB = indexedDB; w.IDBKeyRange = IDBKeyRange; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function(){};
  w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {};
  const downloads = []; w.HTMLAnchorElement.prototype.click = function(){ downloads.push(this.download); };
  for(const f of ['../../jspdf.umd.min.js', 'engine.js', 'sample.js', 'app.js']) w.eval(fs.readFileSync(path.join(root, f), 'utf8'));
  await sleep(300);
  const $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles:true }));
  const go = async h => { w.location.hash = h; await sleep(30); };
  const main = () => $('#main').textContent;
  const noErr = name => ok(name + ': no error on screen', !$('#main .err') && !/Something went wrong/.test(main()), ($('#main .err') || {}).textContent);
  ok('start screen shows', /Mula Books/.test(main()) && /Try the sample company/.test(main()));
  click($('[data-a=sample]')); await sleep(200);
  ok('sample company opens on Home', /Kalahari Hardware/.test(main()) && /Bank and cash/.test(main()));
  ok('home: the checks banner shows the books balance', /All checks pass|The books balance/.test(main()), main().slice(0, 300));
  for(const r of ['sales','sales/credits','sales/contacts','sales/money','sales/drafts','purchases','purchases/contacts','purchases/money','bank','bank/1000','bank/1050','journals','checks','more','settings','settings/accounts','settings/recurring','settings/lock','settings/backup','audit','opening','newjournal','reports']){ await go(r); noErr(r); }
  await go('checks'); ok('checks page has no failed error checks', !/check.* failed/.test(main()));
  await go('sales'); const firstDoc = $('#main .item[data-to^="doc/"]'); click(firstDoc); await sleep(30); noErr('invoice view'); ok('invoice view shows totals', /Total/.test(main()));
  click($('[data-a=docpdf]')); await sleep(50); ok('invoice PDF downloads', downloads.some(d => /\.pdf$/.test(d)), downloads.join(','));
  await go('edit/invoice'); noErr('new invoice form');
  const f = $('#docForm'); f.querySelector('[name=contactId]').selectedIndex = 1;
  const tr = $('#lnBody tr'); tr.querySelector('[data-k=desc]').value = 'Test item'; tr.querySelector('[data-k=qty]').value = '2'; tr.querySelector('[data-k=price]').value = '100'; f.dispatchEvent(new w.Event('input', { bubbles:true }));
  ok('live total shows 230.00 with VAT', /230\.00/.test($('#docTot').textContent), $('#docTot').textContent);
  click($('[data-a=savedoc][data-post="1"]')); await sleep(60);
  ok('invoice posted and opened', /Invoice INV-\d+/.test(main()) && /Unpaid/.test(main()), main().slice(0, 200));
  click($('[data-a=pay]')); await sleep(30);
  const sh = $('#modal .sheet'); ok('receive money form opens with the amount', sh && sh.querySelector('[name=amount]').value === '230.00', sh && sh.querySelector('[name=amount]').value);
  click(sh.querySelector('[data-s=ok]')); await sleep(60);
  ok('receipt recorded and invoice paid', /Paid/.test(main()) && !$('#modal .sheet'), ($('#modal .err') || {}).textContent);
  await go('bank/1000'); ok('bank page shows one line to process', /To process \(1\)/.test(main()), (main().match(/To process \(\d+\)/) || [])[0]);
  click($('[data-a=choose]')); await sleep(30); click($('#modal [data-s=acct]')); await sleep(30);
  const bs = $('#modal .sheet'); bs.querySelector('[name=account]').value = '5100'; click(bs.querySelector('[data-s=ok]')); await sleep(60);
  ok('bank line posted, nothing left, reconciled', /To process \(0\)/.test(main()) && /Reconciled/.test(main()), (($('#modal .err') || {}).textContent || '') + main().slice(0, 300));
  await go('newjournal'); const rows = $$('#lnBody tr'); rows[0].querySelector('[data-k=account]').value = '6190'; rows[0].querySelector('[data-k=dr]').value = '50'; rows[1].querySelector('[data-k=account]').value = '1000'; rows[1].querySelector('[data-k=cr]').value = '49.99'; $('#jForm').dispatchEvent(new w.Event('input', { bubbles:true }));
  ok('unbalanced journal: Post is switched off and shows the difference', $('#jPost').disabled && /0\.01/.test($('#jTot').textContent));
  rows[1].querySelector('[data-k=cr]').value = '50'; $('#jForm').dispatchEvent(new w.Event('input', { bubbles:true })); ok('balanced journal can be posted', !$('#jPost').disabled);
  click($('#jPost')); await sleep(60); ok('journal posted', /JNL-\d+/.test(main()));
  for(const k of ['tb','is','bs','gl','aged-customer','aged-supplier','vat','journal']){
    await go('report/' + k); noErr('report ' + k);
    const before = downloads.length; click($('[data-a=rpdf]')); await sleep(40); click($('[data-a=rcsv]')); await sleep(20);
    ok('report ' + k + ': PDF and CSV download', downloads.length === before + 2, downloads.slice(before).join(','));
  }
  await go('report/tb'); ok('trial balance balances on screen', /Balances\./.test(main()));
  await go('report/bs'); ok('balance sheet has no difference', !/OUT BY/.test(main()));
  await go('settings/backup'); click($('[data-a=backup]')); await sleep(30); ok('backup downloads', downloads.some(d => /\.json$/.test(d)));
  await sleep(200);
  const saved = await new Promise(res => { const q = indexedDB.open('mulabooks', 1); q.onsuccess = () => { const g = q.result.transaction('companies').objectStore('companies').getAll(); g.onsuccess = () => res(g.result); }; });
  ok('books are saved on the device', saved.length === 1 && JSON.parse(saved[0].json).journals.length > 200, saved.length);
  const MB = w.MB; const c = JSON.parse(saved[0].json); const ch = MB.runChecks(c);
  ok('saved books pass every check', ch.ok && ch.warnings === 0, ch.checks.filter(x => !x.ok && x.level !== 'info').map(x => x.title + ': ' + x.detail).join(' | '));
  await go('companies'); click($('[data-a=newco]')); await sleep(30); const ns = $('#modal .sheet'); ns.querySelector('[name=name]').value = 'Test Trading CC'; click(ns.querySelector('[data-s=ok]')); await sleep(60);
  ok('new company opens on Opening balances', /Opening balances/.test(main()));
  ok('no errors in the console', !errs.length, errs.slice(0, 3).join(' || '));
  console.log(fail ? 'FAILED ' + fail + ' of ' + n : 'all ' + n + ' ok');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });

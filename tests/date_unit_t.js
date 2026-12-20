// Fixed dates, checked in Node with no browser: node tests/date_unit_t.js
process.chdir(require('path').join(__dirname, '..'));
const fs = require('fs'), vm = require('vm');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x) : '')); if(!c) fail++; };
const pad = n => String(n).padStart(2, '0'), todayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const app = fs.readFileSync('app.js', 'utf8');
const pick = name => { const i = app.indexOf('function ' + name + '('); return app.slice(i, app.indexOf('\n', i)); };
const els = {}, saved = [], toasts = [];
const ctx = { console, Date, Math, String, Number, JSON, Object, Array, isNaN, todayKey, DAY_MS:86400000, tr:k => k, esc:s => String(s), uiLocale:() => 'en-GB',
  toast:t => toasts.push(t), setInterval(){}, setTimeout(){}, MutationObserver:function(){ this.observe = () => {}; },
  document:{ body:{ contains:() => true }, getElementById:id => els[id] || null, querySelectorAll:() => [] },
  saveInvoiceRecord:d => { saved.push(Object.assign({}, d)); return 'ok'; }, window:{} };
vm.createContext(ctx);
vm.runInContext([pick('btAddDays'), pick('btDiffDays'), pick('fmtDateNice')].join('\n') + '\n' + fs.readFileSync('tools/date_fix.js', 'utf8'), ctx);
const t = todayKey(), add = n => ctx.btAddDays(t, n);
ck('dates are written in words, day before month', /^Sunday,? 20 December 2026$/.test(ctx.dfWords('2026-12-20')), ctx.dfWords('2026-12-20'));
ck('fmtDateNice writes 20 Dec 2026 and reads a plain date as a local day', ctx.fmtDateNice('2026-12-20') === '20 Dec 2026', ctx.fmtDateNice('2026-12-20'));
ck('today, tomorrow and days ago', ctx.dfRel(t) === 'today' && ctx.dfRel(add(1)) === 'tomorrow' && ctx.dfRel(add(-5)) === '5 days ago' && ctx.dfRel(add(30)) === 'in 30 days');
ck('a made up date is not a date', !ctx.dfKeyOk('2026-13-40') && ctx.dfKeyOk('2027-01-19'));
const w = () => ({ textContent:'', style:{} });
els.invDate = { id:'invDate', type:'date', value:t, _dfWords:w(), getAttribute:() => '', closest:() => null };
els.invDue = { id:'invDue', type:'date', value:add(-10), _dfWords:w(), getAttribute:() => '', closest:() => null };
ctx.dfDueSync();
ck('a due date before the invoice date is moved to the invoice date', els.invDue.value === t && /cannot be before/.test(els.invDue._dfWords.textContent), els.invDue);
ck('the due date box will not offer days before the invoice date', els.invDue.min === t);
els.invDue._dfTerm = 30; ctx.dfDueSync(true);
ck('30 days terms give a due date 30 days after the invoice date', els.invDue.value === add(30), els.invDue.value);
els.invDate.value = add(2); ctx.dfDueSync();
ck('the due date moves when the invoice date changes', els.invDue.value === ctx.btAddDays(add(2), 30), els.invDue.value);
els.invDate.value = '2027-01-19'; ctx.dfLine(els.invDate);
ck('an invoice date far ahead is marked to check', /more than a week ahead/.test(els.invDate._dfWords.textContent) && els.invDate._dfWords.style.color, els.invDate._dfWords.textContent);
ctx.saveInvoiceRecord({ number:'INV-1', dateStr:'2027-01-19', dueDateStr:'2026-12-29' });
ck('a saved invoice never has a due date before its date', saved[0].dueDateStr === '2027-01-19' && toasts.length === 1, saved[0]);
ctx.saveInvoiceRecord({ number:'INV-2', dateStr:t, dueDateStr:add(14) });
ck('a right due date is kept', saved[1].dueDateStr === add(14));
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

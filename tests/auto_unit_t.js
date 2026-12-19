// Pesa Auto, checked in Node with no browser: node tests/auto_unit_t.js
// 1. The books engine (taken from app.js as it is): invoices put on account post to debtors, sales and VAT; pay runs marked paid
//    from 2026.10.416 post the deductions held back from wages as owed; old charges and old pay runs are read as before; every
//    journal balances and the trial balance agrees.
// 2. The Pesa Auto block (tools/pesa_auto.js): repeating expenses come due on their day, are recorded only when asked and skip
//    a month; credit invoices go on the customer's account with the VAT split; the month end check; Blaze's new commands; the
//    jobs leave one note each and the live alerts.
process.chdir(require('path').join(__dirname, '..'));
const fs = require('fs'), vm = require('vm');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 600) : '')); if(!c) fail++; };
const app = fs.readFileSync('app.js', 'utf8');
function region(a, b){ const i = app.indexOf(a), j = app.indexOf(b, i); if(i < 0 || j < 0) throw new Error('region not found: ' + a); return app.slice(i, j); }
const pad = n => String(n).padStart(2, '0');
const todayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

/* ---------------- 1. books ---------------- */
{
  const ctx = { console, Math, JSON, Date, Number, String, Object, Array, isFinite, Error, todayKey,
    fmtMoney: v => 'N$' + Number(v).toFixed(2), taxRegisteredOn: () => true, taxRateAt: () => ({ bp:1500, v:1 }),
    saleIsSplit: () => false, salePayParts: s => [{ method:s.paymentMethod, amount:s.total }], State:{} };
  vm.createContext(ctx);
  vm.runInContext(region('var ACCT_CATCHUP_MONTHS', 'function acctView(') + '\nthis.acctBuild=acctBuild;this.acctTrialBalance=acctTrialBalance;this.acctCustJournal=acctCustJournal;this.ACCT_BY=ACCT_BY;this.ACCT_EXP=ACCT_EXP;this.acctPayDedJournal=acctPayDedJournal;', ctx);
  const dk = v => String(v).slice(0, 10);
  const G = { vatVendor:true, vatRatePct:15, sales:[], wastage:[], supInv:[], supPay:[], byId:{}, byName:{}, custName:{}, sup:{}, opening:null, voucherClaims:[],
    expenses:[ { id:'e1', category:'Wages', amount:9000, paidFrom:'Bank', createdAt:'2026-12-25T10:00:00Z' }, { id:'e2', category:'PAYE and deductions paid', amount:600, paidFrom:'Bank', createdAt:'2026-12-28T10:00:00Z' } ],
    custEntries:[
      { id:'l1', customerId:'c1', customerName:'Maria', type:'charge', kind:'invoice', amount:1150, invoiceNo:'INV-0007', note:'Invoice INV-0007', createdAt:'2026-12-20T09:00:00Z', tax:{ registered:true, stdNet:1000, vat:150, zero:0, exempt:0, non:0, total:1150 } },
      { id:'l2', customerId:'c1', customerName:'Maria', type:'charge', amount:300, note:'Previous balance', createdAt:'2026-12-01T09:00:00Z' },
      { id:'l3', customerId:'c2', customerName:'Jo', type:'charge', kind:'invoice', amount:500, invoiceNo:'INV-0008', createdAt:'2026-12-21T09:00:00Z', tax:{ registered:false, stdNet:0, vat:0, zero:0, exempt:0, non:500, total:500 } },
      { id:'l4', customerId:'c1', customerName:'Maria', type:'payment', amount:1150, method:'Bank transfer', createdAt:'2026-12-22T09:00:00Z' }
    ],
    payRuns:[ { month:'2026-12', status:'paid', booksDed:true, paidAt:'2026-12-25T10:00:00Z', lines:[ { deductions:[ { name:'PAYE', amount:700 }, { name:'SSC', amount:100.5 }, { name:'Advance or loan repaid', amount:250 } ] } ] } ]
  };
  const B = ctx.acctBuild(G), J = id => B.journals.find(j => j.id.indexOf(id) === 0);
  const lines = j => j ? j.lines.map(l => l.account + ':' + l.dr + ':' + l.cr).join(' ') : null;
  ck('the new account 2160 is in the chart', !!ctx.ACCT_BY['2160'] && ctx.ACCT_BY['2160'].type === 'LIABILITY', ctx.ACCT_BY['2160']);
  ck('PAYE and deductions paid maps to 2160', ctx.ACCT_EXP['PAYE and deductions paid'] === '2160');
  ck('an invoice on account posts debtors, sales and VAT', lines(J('CINV-c1')) === '1300:115000:0 4000:0:100000 2150:0:15000', lines(J('CINV-c1')));
  ck('an invoice for a business without VAT posts all to sales', lines(J('CINV-c2')) === '1300:50000:0 4000:0:50000', lines(J('CINV-c2')));
  ck('an old charge with no kind is read as before (balance brought forward)', lines(J('COPEN-c1')) === '1300:30000:0 3000:0:30000', lines(J('COPEN-c1')));
  ck('pay run deductions post wages and what is owed, advance left out', lines(J('PAYDED-2026-12')) === '5130:80050:0 2160:0:80050' && J('PAYDED-2026-12').date === '2026-12-25', J('PAYDED-2026-12'));
  ck('paying PAYE over reduces what is owed', lines(J('EXP-e2')) === '2160:60000:0 1020:0:60000', lines(J('EXP-e2')));
  const G2 = Object.assign({}, G, { payRuns:[] }), B2 = ctx.acctBuild(G2);
  ck('a pay run without booksDed adds nothing (old filed months unchanged)', !B2.journals.some(j => j.kind === 'PAYDED'));
  ck('a run with only an advance repaid adds nothing', ctx.acctPayDedJournal({ month:'2026-11', lines:[{ deductions:[{ name:'Advance or loan repaid', amount:50 }] }] }, { dateKey:dk }) === null);
  const tb = ctx.acctTrialBalance(B, '2026-12-01', '2026-12-31'), r2160 = tb.rows.find(r => r.code === '2160');
  ck('the trial balance agrees to the cent', tb.totalDr === tb.totalCr && tb.closeNet === 0, tb);
  ck('2160 closes at what is still owed (800.50 held, 600 paid)', r2160 && r2160.close === -20050, r2160);
  const r1300 = tb.rows.find(r => r.code === '1300');
  ck('debtors close at the customers\u2019 balances (300 + 500)', r1300 && r1300.close === 80000, r1300);
  const bad = Object.assign({}, G.custEntries[0], { id:'l9', amount:1200 });
  const jb = ctx.acctCustJournal(bad, { dateKey:dk });
  ck('an invoice whose VAT split does not add up still balances and is flagged', jb.flags.indexOf('ITEMS_DIFFER_FROM_TOTAL') > -1 && jb.lines.reduce((a, l) => a + l.dr - l.cr, 0) === 0, jb);
}

/* ---------------- 2. the Pesa Auto block ---------------- */
function makeRefs(store){
  let n = 0;
  function coll(name){
    store[name] = store[name] || [];
    return {
      doc(id){ id = id || name + '-' + (++n); return { id, set(d){ store[name].push(Object.assign({ id }, d)); return Promise.resolve(); }, update(d){ const x = store[name].find(r => r.id === id); if(x) Object.assign(x, d); (store.updates = store.updates || []).push([name, id, d]); return Promise.resolve(); },
        collection(sub){ return { add(d){ (store[name + '/' + id + '/' + sub] = store[name + '/' + id + '/' + sub] || []).push(d); return Promise.resolve(); } }; } }; },
      add(d){ return this.doc().set(d); }
    };
  }
  return new Proxy({}, { get:(t, k) => t[k] || (t[k] = coll(k)) });
}
function loadAuto(S, extra){
  const store = {};
  const ctx = Object.assign({ console, Math, JSON, Date, Number, String, Object, Array, isFinite, Error, Proxy, setTimeout:(f) => 0, window:{}, todayKey,
    periodKeyOf: d => d.getFullYear() + '-' + pad(d.getMonth() + 1), mRound2: x => Math.round(Number(x) * 100) / 100, fmtMoney: v => 'N$' + Number(v).toFixed(2), tr: s => s, toast(){}, esc: s => String(s),
    logAudit(){}, syncNowSafe(){}, agentCanRun: () => true, agentReady: () => true, agentOn: () => true, isManagerOrOwner: () => true, notes:[], told:[],
    lateCustomers: () => S.customers.filter(c => c.balance > 0 && c.late >= 30), customerDaysLate: c => c.late, btReminderText: (c, d) => 'Hello ' + c.name + ' ' + d,
    taxDayOf: v => String(v || '').slice(0, 10), taxFromItems: (items) => { const g = items.reduce((a, it) => a + Math.round(it.qty * it.unitPrice * 100), 0), vat = Math.round(g * 15 / 115); return { g, vat }; },
    taxSnap: d => ({ registered:true, rate:15, stdNet:(d.g - d.vat) / 100, vat:d.vat / 100, zero:0, exempt:0, non:0, total:d.g / 100 }),
    draftTotal: d => (d.items || []).reduce((a, it) => a + it.qty * it.unitPrice, 0), payStaff: () => S.users || [], payProfile: u => ({ rate:u.rate || 0 }),
    sdItem: (level, text, sub, go, label) => ({ level, text, sub, go, label }), sdNames: l => l.join(', '),
    agentTick(){ return 'tick'; }, smartAlerts(){ return [{ id:'old' }]; }, openSmartSection(k){ return 'orig:' + k; }, sdFinAttention(){ return []; }, sdFinGo(k){ return 'fin:' + k; },
    saveInvoiceRecord(){ return 'saved'; }, agentParse(raw){ return { text:'orig ' + raw }; }, State:S }, extra || {});
  ctx.refs = makeRefs(store); ctx.store = store;
  ctx.agentNote = (id, n) => { if(ctx.notes.some(x => x.id === id)) return false; ctx.notes.push(Object.assign({ id }, n)); return true; };
  ctx.agentTellOwner = (t, b) => ctx.told.push(t + ': ' + b);
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tools/pesa_auto.js', 'utf8'), ctx);
  return ctx;
}
{
  const S = { session:{ name:'Owner' }, settings:{}, users:[{ id:'u1', role:'cashier', rate:5000 }], customers:[ { id:'c1', name:'Maria', balance:200, late:45, phone:'0811' }, { id:'c2', name:'Jo', balance:0, late:0 } ],
    expenses:[ { id:'rent1', category:'Rent', amount:8000, paidFrom:'Bank', note:'Shop rent', repeat:'monthly', repeatDay:5, createdAt:'2026-11-05T08:00:00' },
      { id:'net1', category:'Airtime/Data', amount:499, paidFrom:'Bank', repeat:'monthly', repeatDay:28, createdAt:'2026-11-28T08:00:00' },
      { id:'one', category:'Transport', amount:50, createdAt:'2026-11-03T08:00:00' } ],
    invoices:[ { id:'i1', type:'invoice', number:'INV-0010', payMethod:'credit', customerId:'c1', billToName:'Maria', items:[{ desc:'Bread', qty:10, unitPrice:11.5 }], createdAt:'2026-12-18T09:00:00', dateStr:'2026-12-18' },
      { id:'i2', type:'invoice', number:'INV-0011', payMethod:'cash', billToName:'Maria', items:[{ desc:'Milk', qty:1, unitPrice:20 }], createdAt:'2026-12-18T09:00:00' },
      { id:'i3', type:'invoice', number:'INV-0012', payMethod:'credit', billToName:'Unknown Shop', items:[{ desc:'Rice', qty:1, unitPrice:50 }], createdAt:'2026-12-18T09:00:00' } ],
    tillSessions:[{ status:'open' }], payRuns:[], sales:[{ total:30, cost:0, createdAt:'2026-12-10T10:00:00' }], stockTakes:[], products:[{ id:'p', stockQty:4 }] };
  const A = loadAuto(S);
  const d19 = new Date(2026, 11, 19, 10), d30 = new Date(2026, 11, 30, 10);
  ck('rent repeats on the 5th: due on the 19th', A.autoRepeatDue(d19).map(x => x.series).join() === 'rent1', A.autoRepeatDue(d19));
  ck('internet repeats on the 28th: not due yet on the 19th, due on the 30th', A.autoRepeatDue(d30).map(x => x.series).join() === 'rent1,net1');
  ck('a one off expense never repeats', !A.autoRepeatDue(d30).some(x => x.series === 'one'));
  ck('nothing is due in the month it was first added', A.autoRepeatDue(new Date(2026, 10, 29, 10)).length === 0);
  const feb = new Date(2027, 1, 28, 10); S.expenses.push({ id:'x31', category:'Rent', amount:1, repeat:'monthly', repeatDay:31, createdAt:'2027-01-31T08:00:00' });
  ck('the 31st falls on the last day of a short month', A.autoRepeatDue(feb).some(x => x.series === 'x31')); S.expenses.pop();
  // recorded only when asked
  const n = A.autoRecordRepeat([Object.assign({}, A.autoRepeatDue(d19)[0], { amount:8100 })]);
  const rec = A.store.expenses && A.store.expenses[0];
  ck('recording makes one expense with the changed amount, in the series, VAT not copied', n === 1 && rec.amount === 8100 && rec.repeatOf === 'rent1' && rec.repeat === 'monthly' && rec.vat === 0 && rec.category === 'Rent', rec);
  S.expenses.push(Object.assign({}, rec, { createdAt:'2026-12-19T10:00:00' }));
  ck('once recorded it is not due again this month', !A.autoRepeatDue(d19).length);
  ck('it is due again next month on its day', A.autoRepeatDue(new Date(2027, 0, 6, 9)).some(x => x.series === 'rent1'));
  S.expenses.push(Object.assign({}, rec, { id:'stop', repeat:'off', createdAt:'2027-01-06T10:00:00' }));
  ck('unticking the newest one stops the series', !A.autoRepeatDue(new Date(2027, 1, 6, 9)).some(x => x.series === 'rent1'));
  A.autoSkipRepeat([{ series:'net1' }]);
  ck('skip this month hides it for this month only', !A.autoRepeatDue(new Date(new Date().getFullYear(), new Date().getMonth(), 28, 10)).some(x => x.series === 'net1' && x.due.slice(0, 7) === A.autoMonthKey()));
  // invoices on account
  const ci = A.autoInvNotOnAccount();
  ck('only credit invoices not yet on account are listed', ci.map(i => i.id).sort().join() === 'i1,i3', ci.map(i => i.id));
  ck('the customer is found by id or by a unique name', A.autoInvCustomer(S.invoices[0]).id === 'c1' && A.autoInvCustomer(S.invoices[2]) === null);
  const ok = A.autoPutOnAccount(S.invoices[0], S.customers[0]);
  const led = A.store['customers/c1/ledger'] || [];
  ck('putting it on account adds a ledger charge with the VAT split', ok && led.length === 1 && led[0].kind === 'invoice' && led[0].amount === 115 && led[0].tax.vat === 15 && led[0].tax.stdNet === 100 && led[0].balanceAfter === 315, led[0]);
  ck('the customer balance and the invoice are updated', A.store.updates.some(u => u[0] === 'customers' && u[2].balance === 315) && A.store.updates.some(u => u[0] === 'invoices' && u[1] === 'i1' && u[2].onAccountAt), A.store.updates);
  ck('an invoice is never put on account twice', A.autoPutOnAccount(S.invoices[0], S.customers[0]) === false && (A.store['customers/c1/ledger'] || []).length === 1);
  // month end
  const me = A.autoMonthEndItems(d30).map(x => x.go);
  ck('month end check lists the open till, invoice, repeating expense, pay run, no cost sale and stock count', ['till', 'inv', 'pay', 'stock', 'count'].every(k => me.includes(k)), me);
  ck('month end window is the last three days', A.autoInMonthEnd(d30) && A.autoInMonthEnd(new Date(2026, 11, 29)) && !A.autoInMonthEnd(new Date(2026, 11, 28)));
  S.payRuns = [{ month:'2026-12', status:'paid', booksDed:true, paidAt:'2026-12-25T10:00:00', lines:[{ deductions:[{ name:'PAYE', amount:700 }, { name:'Advance or loan repaid', amount:100 }] }] }];
  S.expenses.push({ id:'pp', category:'PAYE and deductions paid', amount:300, createdAt:'2026-12-27T10:00:00' });
  ck('deductions still owed: 700 held, 300 paid', A.autoDedOwed() === 400, A.autoDedOwed());
  // Blaze
  const P = t => A.agentParse(t);
  ck('Blaze lists the automations', /by itself/.test(P('what do you do automatically').text) && P('automations').lines.length >= 8, P('automations'));
  ck('Blaze understands month end check', /finish before the month is filed|Nothing is waiting/.test(P('month end check').text), P('month end check'));
  ck('Blaze understands invoices not on account', /not on an account|already on/.test(P('put the invoices on account').text), P('put the invoices on account'));
  ck('Blaze understands record due expenses', /repeating|Record/i.test(P('record the repeating expenses').text) && /repeating/i.test(P('which expenses are due').text), P('record the repeating expenses'));
  ck('anything else still goes to Blaze as before', P('sell 2 bread').text === 'orig sell 2 bread');
  // the jobs and the live alerts
  A.State.invoices.push({ id:'i4', type:'invoice', number:'INV-0013', payMethod:'credit', customerId:'c1', billToName:'Maria', items:[{ desc:'Tea', qty:1, unitPrice:30 }], createdAt:'2026-12-30T09:00:00' });
  A.autoJobs(d30); const first = A.notes.length; A.autoJobs(d30);
  ck('the jobs leave notes once and tell the owner', first >= 3 && A.notes.length === first && A.told.length === first, A.notes.map(x => x.id));
  ck('the notes do not repeat in the Alert centre (marked done) and open the right page', A.notes.every(x => x.status === 'done' && /^auto:/.test(x.go)));
  ck('agentTick still runs the old jobs and then these', A.agentTick() === 'tick');
  const al = A.smartAlerts().map(a => a.id);
  ck('the Alert centre keeps the old alerts and adds the new ones', al[0] === 'old' && al.includes('auto-inv'), al);
  ck('auto keys open Pesa Auto pages, others go to the old handler', A.openSmartSection('reorder') === 'orig:reorder' && A.sdFinGo('acct') === 'fin:acct');
}

/* ---------------- 3. client files and monthly bills ---------------- */
{
  const S = { session:{}, settings:{}, customers:[{ id:'c9', name:'Desert Rose Lodge', email:'' }], expenses:[], invoices:[], suppliers:[{ id:'s1', name:'Namib Security' }], recurring:[], tillSessions:[], payRuns:[], sales:[], stockTakes:[], products:[], users:[],
    supplierInvoices:[{ id:'b1', supplierId:'s1', amount:2500, date:'2026-11-10', repeat:'monthly', repeatDay:10, createdAt:'2026-11-10T08:00:00' }, { id:'b2', supplierId:'s1', amount:900, date:'2026-11-12', createdAt:'2026-11-12T08:00:00' }] };
  const A = loadAuto(S, { btItemsTotal:l => l.reduce((a, i) => a + i.qty * i.unitPrice, 0) });
  const word = 'Client Profile\nClient name\tKalahari Traders CC\nContact person\tAnna Shikongo\nEmail\taccounts@kalahari.com.na\nCell\t081 234 5678\nPhysical address\t12 Sam Nujoma Ave, Windhoek\nTIN\t1234567-011\nAnnual turnover\tN$ 2,500,000.00\nPayment terms\t30 days\nServices\nMonthly bookkeeping: N$ 1,500.00 per month\nPayroll for 6 staff: N$ 600.00\nVAT returns (bi-monthly) N$ 450.00\nTotal N$ 2,550.00';
  const w = A.autoClientsFrom(word, false)[0];
  ck('a Word profile gives the client details', w && w.name === 'Kalahari Traders CC' && w.contact === 'Anna Shikongo' && w.email === 'accounts@kalahari.com.na' && w.phone === '081 234 5678' && w.tin === '1234567-011' && w.due === 30, w);
  ck('its fees, not the turnover or the total', w && w.items.map(i => i.desc + ' ' + i.unitPrice).join('; ') === 'Monthly bookkeeping 1500; Payroll for 6 staff 600; VAT returns (bi-monthly) 450', w && w.items);
  ck('a per month fee is marked monthly, bi-monthly is not', w && w.items[0].monthly === true && w.items[2].monthly === false);
  const pdf = 'CLIENT PORTFOLIO\nClient name: Swakop Fresh Market\nEmail: hello@swakopfresh.na\nTel: 064 123 4567\nServices and fees\nAccounting retainer N$ 2,000.00 per month\nAnnual financial statements N$ 3,500.00\nNumber of employees: 12\nClient name: Namib Auto Repairs\nEmail: namibauto@mail.na\nMonthly bookkeeping fee: N$ 1,200.00';
  const p = A.autoClientsFrom(pdf, false);
  ck('a portfolio with two clients gives two clients with their own fees', p.length === 2 && p[0].items.length === 2 && p[1].name === 'Namib Auto Repairs' && p[1].items[0].unitPrice === 1200, p);
  const t = A.autoClientsFrom('Client Name,Email,Phone,Service,Qty,Monthly Fee (N$),TIN\nOshana Hardware,info@oshanahw.na,065 220 111,Bookkeeping,1,1800,7654321\n,,,Payroll,1,500,\nDesert Rose Lodge,book@desertrose.na,064 400 900,Tax returns,2,750,\n', true);
  ck('a spreadsheet gives one client per name, with the rows under it', t.length === 2 && t[0].items.length === 2 && t[1].items[0].qty === 2 && t[0].tin === '7654321', t);
  ck('a client already saved is matched', t[1].match && t[1].match.id === 'c9');
  ck('a file with no client details gives nothing', A.autoClientsFrom('Hello, see you on Friday.', false).length === 0);
  const now = new Date(2026, 11, 19, 10);
  ck('a monthly supplier bill is due on its day, a one off bill is not', A.autoSupDue(now).map(x => x.series).join() === 'b1', A.autoSupDue(now));
  const n = A.autoRecordSupRepeat(A.autoSupDue(now)), bill = (A.store.supplierInvoices || [])[0];
  ck('recording it adds what is owed to the supplier, in the series', n === 1 && bill.supplierId === 's1' && bill.amount === 2500 && bill.repeatOf === 'b1' && bill.vat === 0, bill);
  ck('Blaze understands the monthly commands', /supplier bill|No monthly supplier/.test(A.agentParse('record the monthly supplier bills').text) && /monthly invoice/i.test(A.agentParse('make the monthly invoices').text) && /Attach/.test(A.agentParse('make invoices from my file').text));
}
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

/* Mula Books engine tests. Run: node mula/books/tests/engine.test.js
   Part 1 is a small set of books worked out by hand, so every figure is checked against a known answer.
   Part 2 runs the nine month sample company and checks that everything agrees. Part 3 tries to break the books. */
'use strict';
const assert = require('assert');
const MB = require('../engine.js');
const Sample = require('../sample.js');
let n = 0, fail = 0;
function t(name, fn){ n++; try { fn(); console.log('  ok   ' + name); } catch(e){ fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } }
const eq = (a, b, m) => assert.strictEqual(a, b, m + ': got ' + a + ', expected ' + b);

console.log('Part 1: books worked out by hand');
const c = MB.newCompany({ name:'Hand test CC', vatNumber:'1234567-01-5', vatRate:15, fyStartMonth:3 });
const alpha = MB.addContact(c, { kind:'customer', name:'Alpha Trading', terms:30 });
const omega = MB.addContact(c, { kind:'supplier', name:'Omega Supplies', terms:30 });
t('opening balances post and balance', () => {
  MB.openingBalances(c, { date:'2026-03-01', accounts:[{ account:'1000', amount:'50 000.00' }, { account:'1500', amount:'120000' }, { account:'3000', amount:'100,000.00' }, { account:'3100', amount:'76900' }],
    contacts:[{ contactId:alpha.id, amount:'11500' }, { contactId:omega.id, amount:'4600' }] });
  eq(MB.balance(c, '3900'), 0, 'opening clearing');
  eq(MB.balance(c, '1100'), 1150000, 'debtors'); eq(MB.balance(c, '2000'), -460000, 'creditors');
});
let inv, bill;
t('invoice: 10 x 1 000.00 plus 15% VAT is 11 500.00', () => {
  inv = MB.saveDoc(c, { type:'invoice', contactId:alpha.id, date:'2026-03-05', lines:[{ desc:'Consulting', qty:10, price:'1000', account:'4000', vat:'S' }] });
  MB.postDoc(c, inv.id);
  eq(inv.totals.net, 1000000, 'net'); eq(inv.totals.vat, 150000, 'vat'); eq(inv.totals.gross, 1150000, 'gross'); eq(inv.number, 'INV-0001', 'number');
});
t('bill: 2 300.00 VAT inclusive is 2 000.00 plus 300.00 VAT', () => {
  bill = MB.saveDoc(c, { type:'bill', contactId:omega.id, date:'2026-03-10', ref:'OM-77', inclusive:true, lines:[{ desc:'Stock', qty:1, price:'2300', account:'5100', vat:'S' }] });
  MB.postDoc(c, bill.id);
  eq(bill.totals.net, 200000, 'net'); eq(bill.totals.vat, 30000, 'vat');
});
t('receipt and payment settle the opening balances', () => {
  const oa = c.docs.find(d => d.opening && d.contactId === alpha.id), oo = c.docs.find(d => d.opening && d.contactId === omega.id);
  MB.recordPayment(c, { type:'receipt', contactId:alpha.id, bank:'1000', date:'2026-03-15', amount:'11500', allocations:[{ docId:oa.id, amount:1150000 }] });
  MB.recordPayment(c, { type:'payment', contactId:omega.id, bank:'1000', date:'2026-03-20', amount:'4600', allocations:[{ docId:oo.id, amount:460000 }] });
  eq(MB.outstanding(c, oa), 0, 'opening debtor'); eq(MB.outstanding(c, oo), 0, 'opening creditor');
});
t('bank entries: fees without VAT, rent 5 750.00 with VAT inside', () => {
  MB.bankEntry(c, { bank:'1000', date:'2026-03-25', amount:-15000, account:'6020', vat:'N', memo:'Service fee' });
  const j = MB.bankEntry(c, { bank:'1000', date:'2026-03-31', amount:'-5750', account:'6110', vat:'S', memo:'Rent March' });
  eq(j.lines.find(l => l.account === '2200').dr, 75000, 'VAT on rent'); eq(j.lines.find(l => l.account === '6110').dr, 500000, 'rent net');
});
t('credit note 1 150.00 applied, then the rest of the invoice paid', () => {
  const cn = MB.saveDoc(c, { type:'credit', contactId:alpha.id, date:'2026-04-02', lines:[{ desc:'Discount', qty:1, price:'1000', account:'4000', vat:'S' }] });
  MB.postDoc(c, cn.id); eq(cn.number, 'CRN-0001', 'number');
  MB.applyCredit(c, cn.id, inv.id, 115000);
  eq(MB.outstanding(c, inv), 1035000, 'left on invoice');
  MB.recordPayment(c, { type:'receipt', contactId:alpha.id, bank:'1000', date:'2026-04-10', amount:1035000, ref:'INV-0001', allocations:[{ docId:inv.id, amount:1035000 }] });
  eq(MB.outstanding(c, inv), 0, 'invoice paid'); eq(MB.outstanding(c, cn), 0, 'credit used');
});
t('ledger balances agree with the hand working', () => {
  eq(MB.balance(c, '1000', '2026-04-30'), 6135000, 'bank 61 350.00');
  eq(MB.balance(c, '1100', '2026-04-30'), 0, 'debtors 0');
  eq(MB.balance(c, '2000', '2026-04-30'), -230000, 'creditors 2 300.00');
  eq(MB.balance(c, '2200', '2026-04-30'), -30000, 'VAT owed 300.00');
  eq(MB.balance(c, '4000', '2026-04-30'), -900000, 'sales 9 000.00');
});
t('income statement: gross profit 7 000.00, net profit 1 850.00', () => {
  const is = MB.incomeStatement(c, '2026-03-01', '2026-04-30');
  eq(is.income.total, 900000, 'income'); eq(is.cos.total, 200000, 'cost of sales'); eq(is.gross, 700000, 'gross'); eq(is.expenses.total, 515000, 'expenses'); eq(is.net, 185000, 'net');
});
t('balance sheet: 181 350.00 = 2 600.00 + 178 750.00', () => {
  const bs = MB.balanceSheet(c, '2026-04-30');
  assert(bs.ok, 'balances'); eq(bs.assets.total, 18135000, 'assets'); eq(bs.liabilities.total, 260000, 'liabilities'); eq(bs.equity.total, 17875000, 'equity');
});
t('trial balance balances', () => { const tb = MB.trialBalance(c, '2026-04-30'); assert(tb.ok); });
t('VAT report: output 1 350.00, input 1 050.00, payable 300.00', () => {
  const v = MB.vatReport(c, '2026-03-01', '2026-04-30');
  eq(v.salesS, 900000, 'standard sales'); eq(v.outVat, 135000, 'output'); eq(v.buyS, 700000, 'standard purchases'); eq(v.inVat, 105000, 'input'); eq(v.payable, 30000, 'payable');
});
t('age analysis: Alpha owes nothing, Omega is owed 2 300.00', () => {
  const ar = MB.aged(c, 'customer', '2026-04-30'), ap = MB.aged(c, 'supplier', '2026-04-30');
  eq(ar.total.total, 0, 'customers'); eq(ap.total.total, 230000, 'suppliers'); eq(MB.contactBalance(c, omega.id), 230000, 'Omega');
});
t('bank statement: imports, matches what is in the books, a rule picks up the SMS fee, reconciles to zero', () => {
  const csv = 'Date;Description;Debit;Credit;Balance\n15/03/2026;ALPHA TRADING PAYMENT;;11 500,00;61 500,00\n20/03/2026;OMEGA SUPPLIES EFT;4 600,00;;56 900,00\n25/03/2026;SERVICE FEE;150,00;;56 750,00\n31/03/2026;RENT MARCH;5 750,00;;51 000,00\n10/04/2026;ALPHA TRADING INV-0001;;10 350,00;61 350,00\n28/04/2026;SMS NOTIFICATION FEE;80,00;;61 270,00\n';
  const p = MB.readStatement(csv); eq(p.lines.length, 6, 'lines read'); eq(p.lines[1].amount, -460000, 'debit is money out');
  const r = MB.importStatement(c, '1000', p); eq(r.added.length, 6, 'added'); eq(c.statements[0].closing, 6127000, 'closing balance');
  MB.addRule(c, { contains:'sms notification', account:'6020', vat:'N', direction:'out' });
  const a = MB.autoMatch(c); eq(a.done, 6, 'matched'); eq(a.waiting, 0, 'waiting');
  const rec = MB.reconcile(c, '1000'); eq(rec.difference, 0, 'difference'); eq(rec.book, 6127000, 'book balance');
  eq(MB.importStatement(c, '1000', p).added.length, 0, 'second import of the same file adds nothing');
});
t('learning: after one choice, a similar line is suggested the same account', () => {
  const p = MB.readStatement('Date,Description,Amount,Balance\n2026-04-29,PAYTODAY FUEL 1234,-500.00,60770.00\n2026-04-30,PAYTODAY FUEL 9876,-400.00,60370.00\n');
  const r = MB.importStatement(c, '1000', p);
  MB.applySuggestion(c, r.added[0].id, { kind:'account', account:'6090', vat:'S' });
  const s = MB.suggest(c, r.added[1].id); eq(s[0].kind, 'learned', 'kind'); eq(s[0].account, '6090', 'account');
  MB.applySuggestion(c, r.added[1].id, s[0]);
  eq(MB.reconcile(c, '1000').difference, 0, 'still reconciles');
});
t('all checks pass on the hand books', () => { const ch = MB.runChecks(c, '2026-04-30'); const bad = ch.checks.filter(x => !x.ok && x.level !== 'info'); assert(!bad.length, bad.map(x => x.title + ': ' + x.detail).join(' | ')); });

console.log('Part 2: the nine month sample company');
const s = Sample(MB);
t('sample: trial balance, balance sheet and sub ledgers agree at every month end', () => {
  ['2026-03-31','2026-04-30','2026-05-31','2026-06-30','2026-07-31','2026-08-31','2026-09-30','2026-10-31','2026-11-30'].forEach(d => {
    const tb = MB.trialBalance(s, d); assert(tb.ok, 'TB ' + d);
    const bs = MB.balanceSheet(s, d); assert(bs.ok, 'BS ' + d + ' out by ' + bs.check);
    const ar = MB.aged(s, 'customer', d); eq(ar.total.total, MB.balance(s, '1100', d), 'debtors ' + d);
    const ap = MB.aged(s, 'supplier', d); eq(-ap.total.total, MB.balance(s, '2000', d), 'creditors ' + d);
  });
});
t('sample: profit in the income statement equals the change in net assets', () => {
  const open = MB.balanceSheet(s, '2026-03-01'), close = MB.balanceSheet(s, '2026-11-30'), is = MB.incomeStatement(s, '2026-03-01', '2026-11-30');
  const openProfitDay = MB.incomeStatement(s, '2026-03-01', '2026-03-01').net;
  eq((close.assets.total - close.liabilities.total) - (open.assets.total - open.liabilities.total), is.net - openProfitDay, 'net assets change');
});
t('sample: the statement imports, auto matching leaves only the unknown POS line, and the bank reconciles to zero', () => {
  const p = MB.readStatement(s.sampleStatement); MB.importStatement(s, '1000', p);
  const a = MB.autoMatch(s); eq(a.waiting, 1, 'one line waits for you');
  const r = MB.reconcile(s, '1000'); eq(r.difference, 0, 'difference'); eq(r.notInBooks.length, 1, 'not in books'); eq(r.notOnStatement.length, 2, 'payments the bank has not processed');
  const L = r.notInBooks[0]; MB.applySuggestion(s, L.id, { kind:'account', account:'5100', vat:'S' });
  eq(MB.reconcile(s, '1000').difference, 0, 'still zero');
});
t('sample: every check passes', () => { const ch = MB.runChecks(s, '2026-11-30'); const bad = ch.checks.filter(x => !x.ok && x.level !== 'info'); assert(!bad.length, bad.map(x => x.title + ': ' + x.detail).join(' | ')); });
t('sample: VAT for the year agrees with 15% of the standard rated amounts within a cent a line', () => {
  const v = MB.vatReport(s, '2026-03-01', '2026-11-30');
  assert(Math.abs(v.outVat - v.expectedOut) <= v.sLinesOut, 'output'); assert(Math.abs(v.inVat - v.expectedIn) <= v.sLinesIn, 'input');
  eq(MB.balance(s, '2200', '2026-11-30'), -(v.payable - v.paid) + 0 * 1 - MB.balance(s, '2200', '2026-02-28'), 'VAT control equals VAT for the period less what was paid');
});
t('sample: backup file restores the same books', () => {
  const back = MB.importCompany(MB.exportCompany(s)); eq(JSON.stringify(back), JSON.stringify(s), 'same');
  assert(MB.runChecks(back, '2026-11-30').ok);
});

console.log('Part 3: trying to break the books');
t('an unbalanced journal is refused', () => {
  assert.throws(() => MB.manualJournal(c, { date:'2026-04-30', lines:[{ account:'6190', dr:'100.00' }, { account:'1000', cr:'99.99' }] }), /differ by 0.01/);
});
t('a journal to debtors without a customer is refused', () => {
  assert.throws(() => MB.manualJournal(c, { date:'2026-04-30', lines:[{ account:'1100', dr:'100' }, { account:'4000', cr:'100' }] }), /needs a customer/);
});
t('locked months cannot be posted to', () => {
  MB.lockTo(c, '2026-03-31');
  assert.throws(() => MB.bankEntry(c, { bank:'1000', date:'2026-03-30', amount:-100, account:'6190' }), /locked/);
  MB.lockTo(c, '');
});
t('a posted invoice cannot be edited, only voided, and voiding reverses it exactly', () => {
  const d = MB.saveDoc(c, { type:'invoice', contactId:alpha.id, date:'2026-04-20', lines:[{ desc:'Extra', qty:1, price:'500', account:'4000', vat:'S' }] }); MB.postDoc(c, d.id);
  assert.throws(() => MB.saveDoc(c, { id:d.id, type:'invoice', contactId:alpha.id, date:'2026-04-20', lines:[{ desc:'Extra', qty:1, price:'5', account:'4000' }] }), /cannot be edited/);
  const before = MB.balance(c, '4000', '2026-04-30');
  MB.voidDoc(c, d.id, 'test'); eq(MB.balance(c, '4000', '2026-04-30') - before, 50000, 'sales back');
  eq(MB.contactBalance(c, alpha.id, '2026-04-30'), 0, 'Alpha back to zero');
});
t('a refused invoice leaves no gap in the numbers', () => {
  const z = MB.newCompany({ name:'Gap CC' }); const cu = MB.addContact(z, { kind:'customer', name:'G' });
  const a = MB.saveDoc(z, { type:'invoice', contactId:cu.id, date:'2026-05-01', lines:[{ desc:'a', qty:1, price:'10', account:'4000' }] }); MB.postDoc(z, a.id);
  MB.lockTo(z, '2026-05-31');
  const b = MB.saveDoc(z, { type:'invoice', contactId:cu.id, date:'2026-05-02', lines:[{ desc:'b', qty:1, price:'10', account:'4000' }] });
  assert.throws(() => MB.postDoc(z, b.id), /locked/);
  b.date = '2026-06-01'; MB.postDoc(z, b.id); eq(b.number, 'INV-0002', 'next number');
});
t('a payment cannot be allocated more than the invoice', () => {
  const d = MB.saveDoc(c, { type:'invoice', contactId:alpha.id, date:'2026-04-21', lines:[{ desc:'X', qty:1, price:'100', account:'4000', vat:'S' }] }); MB.postDoc(c, d.id);
  assert.throws(() => MB.recordPayment(c, { type:'receipt', contactId:alpha.id, bank:'1000', date:'2026-04-22', amount:'200', allocations:[{ docId:d.id, amount:20000 }] }), /only has/);
  MB.recordPayment(c, { type:'receipt', contactId:alpha.id, bank:'1000', date:'2026-04-22', amount:'115', allocations:[{ docId:d.id, amount:11500 }] });
});
t('changing a posted journal behind the app\'s back is caught', () => {
  const x = JSON.parse(MB.exportCompany(c)).company; const j = x.journals.find(j => j.no === 'JNL-0002');
  j.lines[0].dr += 100; j.lines[1].cr += 100;
  const ch = MB.runChecks(x, '2026-04-30'); assert(!ch.checks.find(k => k.id === 'audit').ok, 'audit check fails');
});
t('changing the audit trail is caught', () => {
  const x = JSON.parse(MB.exportCompany(c)).company; x.audit[3].text = 'something else';
  assert(!MB.runChecks(x, '2026-04-30').checks.find(k => k.id === 'audit').ok);
});
t('a company without a VAT number never charges VAT', () => {
  const z = MB.newCompany({ name:'No VAT CC' }); const cu = MB.addContact(z, { kind:'customer', name:'Beta' });
  const d = MB.saveDoc(z, { type:'invoice', contactId:cu.id, date:'2026-05-01', lines:[{ desc:'X', qty:3, price:'33.33', account:'4000', vat:'S' }] }); MB.postDoc(z, d.id);
  eq(d.totals.vat, 0, 'no VAT'); eq(d.totals.gross, 9999, 'gross'); eq(MB.balance(z, '2200'), 0, 'VAT account untouched');
  assert(MB.runChecks(z, '2026-05-31').ok);
});
t('money in many spellings is read to the cent', () => {
  [['1 234,56', 123456], ['1,234.56', 123456], ['1.234,56', 123456], ['(50.00)', -5000], ['50.00-', -5000], ['50.00 Dr', -5000], ['50.00 Cr', 5000], ['N$ 1,000', 100000], ['0.1', 10], ['12', 1200], ['1,5', 150], ['abc', NaN]]
    .forEach(([s, v]) => { const r = MB.toCents(s); assert(Number.isNaN(v) ? Number.isNaN(r) : r === v, s + ' gave ' + r); });
});
t('dates the way Namibian banks write them are read', () => {
  [['31/12/2026', '2026-12-31'], ['2026-12-31', '2026-12-31'], ['31-12-26', '2026-12-31'], ['5 Jan 2027', '2027-01-05'], ['20261231', '2026-12-31'], ['31/02/2026', '']].forEach(([s, v]) => eq(MB.parseDate(s), v, s));
});
t('rounding: 3 lines of 0.01 VAT each still balance and agree', () => {
  const z = MB.newCompany({ name:'Round CC', vatNumber:'1' }); const cu = MB.addContact(z, { kind:'customer', name:'R' });
  const d = MB.saveDoc(z, { type:'invoice', contactId:cu.id, date:'2026-05-01', lines:[1,2,3].map(() => ({ desc:'p', qty:1, price:'0.07', account:'4000', vat:'S' })) });
  MB.postDoc(z, d.id); eq(d.totals.vat, 3, 'vat'); eq(d.totals.gross, 24, 'gross'); assert(MB.runChecks(z, '2026-05-31').ok);
});
t('a repeating bill is made each month and skips locked months', () => {
  const z = MB.newCompany({ name:'Rep CC' }); const su = MB.addContact(z, { kind:'supplier', name:'Landlord' });
  MB.addRecurring(z, { name:'Rent', kind:'bill', next:'2026-01-31', autoPost:true, template:{ contactId:su.id, lines:[{ desc:'Rent', qty:1, price:'1000', account:'6110' }] } });
  const made = MB.runRecurring(z, '2026-04-30'); eq(made.length, 4, 'four months'); eq(made[1].date, '2026-02-28', 'end of February');
  eq(MB.runRecurring(z, '2026-04-30').length, 0, 'not twice');
});

console.log(fail ? 'FAILED ' + fail + ' of ' + n : 'all ' + n + ' ok');
process.exit(fail ? 1 : 0);

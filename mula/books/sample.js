/* Mula Books sample company: a made up hardware shop with nine months of books and a bank statement.
   Used by "Try the sample company" in the app and by the tests. Every name in it is invented. */
(function(root, factory){
  if(typeof module === 'object' && module.exports) module.exports = factory;
  else root.MBSample = factory;
})(typeof self !== 'undefined' ? self : this, function(MB){
  'use strict';
  var seed = 20261227;
  function rnd(){ seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  function pick(a){ return a[Math.floor(rnd() * a.length)]; }
  function money(lo, hi){ return Math.round((lo + rnd() * (hi - lo)) / 5) * 500; }
  seed = 20261227;

  var c = MB.newCompany({ name:'Sample: Kalahari Hardware CC', regNo:'CC/2020/00000', vatNumber:'0000000-01-5', vatRate:15, fyStartMonth:3, address:'Sample address, Windhoek', email:'', phone:'' });
  c.sample = true;
  var custNames = ['Ombuga Builders', 'Erongo Lodge', 'Khomas Plumbing', 'Otjiwarongo Farm Supplies', 'Katutura Community School'];
  var supNames = ['Namib Steel', 'Swakop Timber', 'Windhoek Paint Centre', 'Desert Hardware Wholesale', 'NamPower prepaid'];
  var cust = custNames.map(function(n, i){ return MB.addContact(c, { kind:'customer', name:n, terms: i === 4 ? 60 : 30 }); });
  var sup = supNames.map(function(n){ return MB.addContact(c, { kind:'supplier', name:n, terms:30 }); });

  MB.openingBalances(c, { date:'2026-03-01', accounts:[
    { account:'1000', amount:8500000 }, { account:'1050', amount:200000 }, { account:'1200', amount:15000000 }, { account:'1500', amount:9500000 },
    { account:'1510', amount:-1900000 }, { account:'3000', amount:10000000 }, { account:'3100', amount:19782000 } ],
    contacts:[ { contactId:cust[0].id, amount:1150000 }, { contactId:cust[2].id, amount:437000 }, { contactId:sup[0].id, amount:2300000 }, { contactId:sup[1].id, amount:805000 } ] });

  MB.addRule(c, { contains:'service fee', account:'6020', vat:'N', direction:'out' });
  MB.addRule(c, { contains:'interest', account:'4500', vat:'E', direction:'in' });
  MB.addRecurring(c, { name:'Shop rent', kind:'bill', next:'2026-03-01', autoPost:true, template:{ contactId:sup[3].id, ref:'Rent', inclusive:true, lines:[{ desc:'Monthly rent', qty:1, price:1725000, account:'6110', vat:'S' }] } });

  var items = [['Cement 50kg', 11500], ['Roof sheets', 32000], ['Paint 20l', 145000], ['PVC pipe 6m', 18900], ['Door frame', 89900], ['Wheelbarrow', 79500], ['Tile adhesive', 21500], ['Brick force wire', 6500]];
  var months = ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
  months.forEach(function(m, mi){
    MB.runRecurring(c, m + '-01');
    for(var i = 0; i < 8; i++){
      var lines = [], n = 1 + Math.floor(rnd() * 3);
      for(var k = 0; k < n; k++){ var it = pick(items); lines.push({ desc:it[0], qty:5 + Math.floor(rnd() * 36), price:it[1], account:'4000', vat:'S' }); }
      var d = MB.saveDoc(c, { type:'invoice', contactId:pick(cust).id, date:m + '-' + String(2 + i * 3).padStart(2, '0'), lines:lines });
      MB.postDoc(c, d.id);
    }
    for(i = 0; i < 4; i++){
      var b = MB.saveDoc(c, { type:'bill', contactId:sup[i % 3].id, date:m + '-' + String(2 + i * 6).padStart(2, '0'), ref:'S' + (mi * 10 + i), inclusive:true, lines:[{ desc:'Stock purchase', qty:1, price:money(15000, 45000), account:'5100', vat:'S' }] });
      MB.postDoc(c, b.id);
    }
    /* electricity, no VAT on prepaid in this sample */
    var e = MB.saveDoc(c, { type:'bill', contactId:sup[4].id, date:m + '-05', ref:'Prepaid ' + m, lines:[{ desc:'Electricity', qty:1, price:money(2500, 4500), account:'6060', vat:'Z' }] });
    MB.postDoc(c, e.id);
    /* customers pay most invoices of last month, suppliers are paid what is due */
    var payDay = m + '-25';
    MB.openDocs(c, null, ['invoice']).forEach(function(d){
      if(MB.daysBetween(d.date, payDay) < 20 || rnd() < 0.15) return;
      var left = MB.outstanding(c, d);
      MB.recordPayment(c, { type:'receipt', contactId:d.contactId, bank:'1000', date:MB.addDays(d.date, 22 + Math.floor(rnd() * 6)) > payDay ? payDay : MB.addDays(d.date, 22 + Math.floor(rnd() * 6)), amount:left, ref:d.number, allocations:[{ docId:d.id, amount:left }] });
    });
    MB.openDocs(c, null, ['bill']).forEach(function(d){
      if(d.due > payDay) return; var left = MB.outstanding(c, d);
      MB.recordPayment(c, { type:'payment', contactId:d.contactId, bank:'1000', date:payDay, amount:left, ref:d.ref || d.number, allocations:[{ docId:d.id, amount:left }] });
    });
    MB.bankEntry(c, { bank:'1000', date:m + '-28', amount:-3200000, account:'6130', vat:'N', memo:'Salaries ' + m });
    MB.bankEntry(c, { bank:'1050', date:m + '-15', amount:-money(300, 900), account:'6180', vat:'N', memo:'Tea and coffee' });
    MB.transfer(c, { from:'1000', to:'1050', date:m + '-14', amount:80000 });
    if(mi === 2 || mi === 4 || mi === 6){
      var vr = MB.vatReport(c, MB.addMonths(m + '-01', -2, 1), MB.addDays(m + '-01', -1));
      if(vr.payable > 0) MB.vatPayment(c, { bank:'1000', date:m + '-24', amount:vr.payable, ref:'VAT ' + m });
    }
  });
  /* one credit note, applied to an open invoice */
  var open = MB.openDocs(c, null, ['invoice']);
  if(open.length){
    var target = open[open.length - 1];
    var cn = MB.saveDoc(c, { type:'credit', contactId:target.contactId, date:'2026-11-27', ref:'Damaged goods', lines:[{ desc:'Returned cement', qty:2, price:11500, account:'4000', vat:'S' }] });
    MB.postDoc(c, cn.id); MB.applyCredit(c, cn.id, target.id, cn.totals.gross);
  }
  /* depreciation for the nine months */
  MB.manualJournal(c, { date:'2026-11-30', memo:'Depreciation on equipment, March to November', lines:[{ account:'6050', dr:712500 }, { account:'1510', cr:712500 }] });

  /* a bank statement made from the books, as the bank would send it: everything that went through the cheque account,
     except two payments the bank has not processed yet, plus the bank's own fees and interest that are not in the books yet */
  function statementCsv(){
    var mv = [];
    c.journals.forEach(function(j){ var n = 0; j.lines.forEach(function(l){ if(l.account === '1000') n += l.dr - l.cr; }); if(n) mv.push({ date:j.date, amount:n, desc:j.memo + ' ' + j.ref, no:j.no }); });
    mv.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.no < b.no ? -1 : 1); });
    var open = mv.filter(function(x){ return x.desc.indexOf('Opening') === 0; })[0];
    var bal = open ? open.amount : 0;
    var late = mv.filter(function(x){ return x.date >= '2026-11-25' && x.amount < 0 && x.desc.indexOf('Payment to') === 0; }).slice(0, 2).map(function(x){ return x.no; });
    var rows = [['Date', 'Description', 'Amount', 'Balance']];
    var extra = [];
    extra.push({ date:'2026-11-20', amount:-125000, desc:'POS PURCHASE BUILDERS WAREHOUSE WHK' });
    months.forEach(function(m){ extra.push({ date:m + '-27', amount:-money(150, 400), desc:'MONTHLY SERVICE FEE' }); extra.push({ date:m + '-27', amount:money(200, 1200), desc:'CREDIT INTEREST' }); });
    mv.filter(function(x){ return x !== open && late.indexOf(x.no) < 0; }).concat(extra).sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function(x){
      bal += x.amount; var d = x.date.split('-');
      rows.push([d[2] + '/' + d[1] + '/' + d[0], x.desc.replace(/,/g, ' ').toUpperCase(), MB.cents2num(x.amount), MB.cents2num(bal)]);
    });
    return MB.toCsv(rows);
  }
  c.sampleStatement = statementCsv();
  c.lockDate = '';
  return c;
});

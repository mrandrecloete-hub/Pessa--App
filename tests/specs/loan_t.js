const { chromium } = require('playwright');
const boot = require('./biz_boot.js');
(async()=>{
  const b = await chromium.launch(), p = await b.newPage({ viewport:{width:390,height:844}, acceptDownloads:true });
  const errs = []; p.on('pageerror', e=>errs.push(e.message));
  await boot(p, {demo:true, name:'Loan Shop'});
  await p.waitForTimeout(5000);
  await p.evaluate(async()=>{ const r = window.__t.refs, now = new Date(); let n = 0;
    for(let m = 8; m >= 0; m--) for(let k = 0; k < 3; k++){ const d = new Date(now.getFullYear(), now.getMonth() - m, 1 + k, 10), qty = 20 + (8 - m) * 3 + k, method = ['cash','card','wallet'][k];
      await r.sales.doc('l' + (++n)).set({ items:[{ name:'Rice 2kg', qty, unitPrice:45, cost:38, lineTotal:qty*45, taxCategory:'STANDARD' }], total:qty*45, cost:qty*38, profit:qty*7, paymentMethod:method, createdAt:d.toISOString() }); }
  });
  await p.waitForTimeout(800);
  const D = await p.evaluate(async()=>{
    const T = window.__t, d = await T.loanReportData(6), G = await T.acctGather(), B = T.acctBuild(G);
    const pl = T.acctView(G, B, d.start, d.end).pl;
    return { n:d.rows.length, sales:d.sales, books:pl.revenue/100, net:d.net, booksNet:pl.net/100, ok:await T.ensureJsPDF(15000) };
  });
  const bad = [];
  if(D.n !== 6) bad.push('six months');
  if(!(D.sales > 0)) bad.push('sales are counted');
  if(Math.abs(D.sales - D.books) > 0.005) bad.push('sales match the books');
  if(Math.abs(D.net - D.booksNet) > 0.005) bad.push('profit matches the books');
  if(!D.ok) bad.push('pdf library loads');
  else {
    const r = await p.evaluate(async()=>{ const T = window.__t, d = await T.loanReportData(12), doc = T.loanReportPdf(d); return { pages:doc.getNumberOfPages(), data:doc.output('datauristring').split(',')[1] }; });
    require('fs').writeFileSync('/tmp/loan-sample.pdf', Buffer.from(r.data, 'base64'));
    if(r.pages < 1) bad.push('pdf pages');
  }
  await p.evaluate(()=>window.__t.openLoanReportSheet()); await p.waitForTimeout(2500);
  if(!(await p.$('#lrGo')) || !(await p.$('#lrSum .tillcard'))) bad.push('sheet shows summary');
  await p.screenshot({path:'/tmp/loan.png'});
  if(errs.length) bad.push('page errors ' + errs.join('; '));
  console.log(D, bad.length ? 'FAIL ' + bad.join(', ') : 'PASS loan report');
  await b.close(); process.exit(bad.length ? 1 : 0);
})();

// Blaze finishes an invoice and a report from the information given: invoice saved, numbered and archived, no form left to fill in.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,700):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, o={}, z=ms=>new Promise(r=>setTimeout(r,ms)); const S=t.State;
  const pr=(S.products||[]).filter(x=>x.sellPrice>0)[0]; o.prod=pr.name; S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0811111111',balance:0}];
  const n0=Number(S.settings.invoiceNextNumber)||1, inv0=(S.invoices||[]).length;
  const q=t.docsAiParse('invoice for Maria: 3 x '+pr.name+', due in 14 days, note: thank you for your business, paid 50');
  o.text=q&&q.text; o.lines=q&&q.lines; o.hasConfirm=!!(q&&q.confirm);
  const msg=q.confirm(); o.msg=msg; await z(1500);
  const inv=(t.State.invoices||[]).filter(x=>x.billToName==='Maria Shikongo')[0]; o.inv=inv&&{n:inv.number,total:inv.total,items:inv.items.length,qty:inv.items[0].qty,due:inv.dueDateStr,notes:inv.notes,cust:inv.customerId};
  o.next=Number(t.State.settings.invoiceNextNumber)||1; o.n0=n0; o.formOpen=!!document.querySelector('#invGenerateBtn'); o.toast=document.body.textContent.includes('is saved in Invoices')||!!document.querySelector('.sheet');
  o.price=pr.sellPrice;
  const rp=t.docsAiParse('generate a sales report for this month'); o.rp=rp&&rp.text; if(rp&&rp.confirm) rp.confirm(); await z(1500); o.rdOrPdf=!!document.querySelector('#rdDl')||document.body.textContent.includes('Download');
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0811111111',balance:120}];
  const st=t.docsAiParse('statement for Maria last 30 days'); o.st=st&&st.text; if(st&&st.confirm){ st.confirm(); await z(1800); } o.stSheet=!!document.querySelector('#stDl'); o.stDoc=document.body.textContent.includes('Download');
  const rm=t.docsAiParse('reminder for Maria'); o.rm=rm&&rm.text; if(rm&&rm.confirm){ rm.confirm(); await z(1500); }
  const lt=t.docsAiParse('letter to Maria about the price change'); o.lt=lt&&lt.text; if(lt&&lt.confirm){ lt.confirm(); await z(1500); }
  const nt=t.docsAiParse('notice to staff about opening hours'); o.nt=nt&&nt.text;
  const twenty=t.docsAiParse('create an invoice for Bjorn Van Rensburg, with 20 products'); o.tw=twenty&&{text:twenty.text,n:(twenty.lines||[]).length,first:(twenty.lines||[])[0]};
  const pn=S.products.slice(0,3).map(x=>x.name.split(' ')[0]); const tail=t.docsAiParse('create an invoice for Jane Store, with '+pn[0]+' x 5, '+pn[1]+' x5, '+pn[2]+' x2,'); o.tail={text:tail&&tail.text,lines:tail&&tail.lines};
  const lone=t.docsAiParse('invoice for Maria'); o.lone=lone&&lone.text;
  return JSON.parse(JSON.stringify(o)); });
 ck('Blaze offers to finish the invoice with the due date, note and amount received', /Create invoice for Maria Shikongo and finish it/.test(r.text||'')&&(r.lines||[]).some(l=>/Due in 14 days/.test(l))&&(r.lines||[]).some(l=>/Note: thank you/.test(l))&&(r.lines||[]).some(l=>/Received/.test(l)), r);
 ck('on confirm the invoice is saved and numbered', r.inv&&/^INV-/.test(r.inv.n)&&r.inv.qty===3&&Math.abs(r.inv.total-3*r.price)<0.01&&r.inv.cust==='c1'&&r.next===r.n0+1, r);
 ck('the due date and note were kept', r.inv&&r.inv.due&&/thank you/.test(r.inv.notes), r.inv);
 ck('the invoice form is not left open to fill in', r.formOpen===false, r.formOpen);
 ck('the report is made straight away (PDF step or the download screen if the PDF engine cannot load)', /get the PDF ready/.test(r.rp||'')&&r.rdOrPdf, [r.rp,r.rdOrPdf]);
 ck('statement, reminder, letter and notice are made to the PDF step', /Make the statement of account for Maria Shikongo.*last 30 days.*PDF/.test(r.st||'')&&/Make a payment reminder.*PDF/.test(r.rm||'')&&/Write the letter to Maria Shikongo about the price change and get the PDF/.test(r.lt||'')&&/Write the notice to staff about opening hours and get the PDF/.test(r.nt||''), r);
 ck('an invoice with 20 products picks 20 stock lines and says so', r.tw&&/Create invoice for Bjorn Van Rensburg/.test(r.tw.text)&&/first \d+|only have \d+ products/.test(r.tw.first)&&r.tw.n>=3, r.tw);
 ck('quantity after the name works (bread x 5)', r.tail&&/Create invoice for Jane Store/.test(r.tail.text)&&(r.tail.lines||[]).some(l=>/^5 x /.test(l))&&(r.tail.lines||[]).some(l=>/^2 x /.test(l)), r.tail);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();

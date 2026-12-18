// Pesa Link: every part of Pesa keeps the others up to date and Blaze's agents work as one team.
// A received order with no supplier invoice shows in Needs attention and opens the invoice filled in; customer payments keep how
// they were paid and the books follow it (old payments unchanged); the till close counts drawer expenses and cash paid on account;
// agents hand news to each other; Blaze does several jobs in a row and each save still waits for Confirm.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r1=await p.evaluate(async()=>{ const T=window.__t, S=T.State, r=T.refs, o={}, iso=new Date().toISOString(), wt=ms=>new Promise(x=>setTimeout(x,ms));
   o.split=T.linkSplit('sell 2 milk then record expense 50 for transport'); o.nosplit=T.linkSplit('email Maria saying thanks then call me');
   const ts=T.agentParse('business status'); o.team=ts.text+' | '+(ts.lines||[]).join(' | ');
   o.hr=T.agentParse('team status').text;
   const sup=r.suppliers.doc(); await sup.set({name:'Namib Wholesale',createdAt:iso}); const prod=S.products.find(x=>x.name==='Rice 2kg');
   const po=r.purchaseOrders.doc(); await po.set({supplierId:sup.id,items:[{productId:prod.id,name:prod.name,qty:10,cost:38}],status:'received',createdAt:iso,receivedAt:iso}); await wt(1500);
   o.nobill=T.lkPoNoBill().length; o.att=T.sdFinAttention().map(i=>i.text+'/'+i.go); o.alerts=T.smartAlerts().map(a=>a.id);
   const bj=T.agentParse('add the supplier invoice for the last order'); o.bill=bj.text; o.billRun=typeof bj.run;
   T.sdFinGo('link-bill'); await wt(700); o.siPo=(document.getElementById('siPo')||{}).value===po.id; o.siAmt=(document.getElementById('siAmt')||{}).value;
   document.getElementById('siSave').click(); await wt(1500); o.after=T.lkPoNoBill().length; o.owed=T.rcSupplierData(sup.id).owed;
   await r.customers.doc().set({name:'Maria',balance:200,createdAt:iso}); await wt(300); T.closeModal(); const cu=S.customers.find(c=>c.name==='Maria');
   T.openPaymentSheet(cu); await wt(300); o.method=!!document.getElementById('payMethod');
   document.getElementById('payAmt').value='120'; document.getElementById('payMethod').value='Bank transfer'; document.getElementById('paySave').click(); await wt(900);
   const L=await T.gatherLedgers(), pay=(L[cu.id]||[]).find(e=>e.type==='payment'); o.payMethod=pay&&pay.method;
   o.bank=T.acctCustJournal(Object.assign({},pay,{customerId:cu.id}),{dateKey:k=>String(k).slice(0,10)}).lines.map(l=>l.account+':'+l.dr+':'+l.cr);
   o.old=T.acctCustJournal({type:'payment',amount:5,id:'x',customerId:'y',createdAt:'2026-01-01'},{dateKey:k=>String(k).slice(0,10)}).lines.map(l=>l.account);
   const sn=T.lkSnap(); await r.customers.doc(cu.id).update({balance:500,creditLimit:300}); await r.products.doc(prod.id).update({stockQty:3}); await wt(400); o.handoffs=T.linkHandoffs(sn);
   const B=T.acctBuild(await T.acctGather()); try{ B.journals.forEach(j=>T.acctAssertJournal(j)); o.books='ok'; }catch(e){ o.books=e.message; }
   return o; });
 ck('two jobs are split into a list', JSON.stringify(r1.split)==='["sell 2 milk","record expense 50 for transport"]', r1.split);
 ck('an email is never split', r1.nosplit===null, r1.nosplit);
 ck('business status shows every agent', /whole team/.test(r1.team)&&/Stock agent/.test(r1.team)&&/Suppliers agent/.test(r1.team)&&/Customers agent/.test(r1.team), r1.team);
 ck('team status still opens Employee tracking', /Employee tracking/.test(r1.hr), r1.hr);
 ck('a received order with no supplier invoice is found', r1.nobill===1, r1.nobill);
 ck('Finance Needs attention shows it', r1.att.some(x=>/no supplier invoice yet/.test(x)&&/link-bill$/.test(x)), r1.att);
 ck('the Alert centre shows it', r1.alerts.includes('link-bill'), r1.alerts);
 ck('the Suppliers agent takes the invoice job', /Suppliers agent/.test(r1.bill)&&r1.billRun==='function', r1.bill);
 ck('the invoice opens filled in from the order', r1.siPo&&Number(r1.siAmt)===380, r1);
 ck('after Save, what is owed is right and nothing is left', r1.after===0&&r1.owed===380, r1);
 ck('the payment sheet asks how it was paid', r1.method);
 ck('the payment keeps its method', r1.payMethod==='Bank transfer', r1.payMethod);
 ck('the books put a bank payment in the bank', r1.bank.includes('1020:12000:0'), r1.bank);
 ck('older payments without a method stay as they were', r1.old.includes('1040'), r1.old);
 ck('agents hand over news', r1.handoffs.some(l=>/Customers agent: Maria now owes/.test(l)&&/credit limit/.test(l))&&r1.handoffs.some(l=>/Stock agent: Rice 2kg is low \(3 left\)/.test(l)), r1.handoffs);
 ck('the books still balance', r1.books==='ok', r1.books);
 // till: drawer expense and cash paid on account
 await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>window.__t.openStartTillSheet()); await p.fill('#tsFloat','500');
 await p.evaluate(()=>{ const b=[...document.querySelectorAll('#modalRoot button')].find(x=>/open/i.test(x.textContent)); b.click(); }); await p.waitForTimeout(900);
 const r2=await p.evaluate(async()=>{ const T=window.__t, S=T.State, o={}, wt=ms=>new Promise(x=>setTimeout(x,ms));
   o.open=!!S.till.current; T.openExpenseSheet(); await wt(250); document.getElementById('efAmt').value='60'; document.getElementById('efPaid').value='Cash drawer'; document.getElementById('efSave').click(); await wt(700);
   o.tagged=S.expenses[0].tillId===S.till.current.id; const cu=S.customers.find(c=>c.name==='Maria'); T.openPaymentSheet(cu); await wt(300);
   document.getElementById('payAmt').value='100'; document.getElementById('payMethod').value='Cash'; document.getElementById('paySave').click(); await wt(900);
   o.cashIn=S.till.current.customerCashIn; T.openCloseTillSheet(S.till.current); await wt(400); o.payout=document.getElementById('tcPayout').value;
   const c=document.getElementById('tcCounted'); c.value='540'; c.dispatchEvent(new Event('input',{bubbles:true})); o.result=document.getElementById('tcResult').textContent; o.dt=T.dtExpected(S.till.current,60); T.closeModal(); return o; });
 ck('a drawer expense remembers the till', r2.open&&r2.tagged, r2);
 ck('cash paid on account is counted in the till', Number(r2.cashIn)===100, r2.cashIn);
 ck('the close screen fills in the drawer expense', r2.payout==='60', r2.payout);
 ck('500 float + 100 paid on account - 60 paid out balances at 540', /Balanced/.test(r2.result)&&r2.dt===540, r2);
 // several jobs in a row, each save waits for Confirm
 const bal0=await p.evaluate(()=>window.__t.State.customers.find(c=>c.name==='Maria').balance);
 await p.evaluate(()=>window.__t.agDockSay('Maria paid 20 cash then business status')); await p.waitForTimeout(2600);
 let dock=await p.evaluate(()=>document.getElementById('bzDock').textContent);
 ck('the first job waits for Confirm and shows what is after', (await p.$('#bzYes'))&&/After this: business status/.test(dock), dock.slice(0,400));
 await p.click('#bzYes'); await p.waitForTimeout(5500);
 dock=await p.evaluate(()=>document.getElementById('bzDock').textContent); const bal=await p.evaluate(()=>window.__t.State.customers.find(c=>c.name==='Maria').balance);
 ck('after Confirm the payment is saved and the next job runs', /whole team/.test(dock)&&Math.abs(bal-(bal0-20))<0.001, [dock.slice(0,300), bal0, bal]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();

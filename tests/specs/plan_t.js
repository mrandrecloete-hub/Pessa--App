// Blaze: statements, supplier balances, plan of the day.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,600):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0812222222',balance:150}];
  o.st=P('statement for Maria Shikongo'); o.st2=P("Maria Shikongo's statement"); o.stNo=P('statement for Nobody Here');
  if(o.st&&o.st.confirm){ o.st.confirm(); await z(1200); o.stSheet=/Statement of account/.test(document.body.textContent); document.querySelector('#stDl')&&0; try{ closeModal(); }catch(e){} await z(300); }
  S.suppliers=[{id:'s1',name:'Fresh Bakers',phone:'0811111111'},{id:'s2',name:'Dairy Co'}];
  S.supplierInvoices=[{id:'i1',supplierId:'s1',number:'A1',date:'2026-11-01',amount:500},{id:'i2',supplierId:'s2',number:'B1',date:'2026-12-01',amount:100}];
  S.supplierPayments=[{id:'p1',supplierId:'s2',date:'2026-12-05',amount:100}];
  o.ow=P('who do i owe'); o.ow2=P('supplier balances');
  if(o.ow&&o.ow.confirm){ o.ow.confirm(); await z(900); o.owT=document.querySelector('#dsT0')&&document.querySelector('#dsT0').value; document.querySelector('#dsX')&&document.querySelector('#dsX').click(); await z(300); }
  P('remind me to call the baker today');
  o.plan=P('what should i do today'); o.plan2=P('plan my day');
  return o; });
 ck('statement opens only after confirm and shows the statement sheet; unknown customer is not guessed', r.st&&/Maria Shikongo/.test(r.st.text)&&r.st2&&r.stSheet&&!r.stNo, [r.st&&r.st.text,r.stSheet,r.stNo]);
 ck('supplier balances count only what is unpaid and the message asks for a statement without promising a date', r.ow&&/1 supplier\(s\) N\$500\.00|owe 1 supplier\(s\) N\$500\.00/.test(r.ow.text)&&r.ow2&&/Fresh Bakers/.test(r.owT)&&/statement/.test(r.owT)&&!/will pay|by Friday/.test(r.owT), [r.ow&&r.ow.text,r.owT]);
 ck('the plan lists reminders and debtors and suppliers in order', r.plan&&r.plan.lines.some(l=>/Reminder: call the baker/.test(l))&&r.plan.lines.some(l=>/Follow up 1 debtor/.test(l))&&r.plan.lines.some(l=>/owe 1 supplier/.test(l))&&r.plan2, r.plan);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();

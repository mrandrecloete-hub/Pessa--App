// Pesa Auto: repeating expenses come back each month and are recorded on Confirm; credit invoices go on the customer's account
// and into the books; the month end check, the automations list and Blaze's new commands; the jobs leave one note each.
// The pure logic is also checked without a browser by node tests/auto_unit_t.js.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const o=await p.evaluate(async()=>{ const T=window.__t,S=T.State,r=T.refs,o={},wt=ms=>new Promise(x=>setTimeout(x,ms));
   T.openExpenseSheet(); await wt(250);
   document.getElementById('efCat').value='Rent'; document.getElementById('efAmt').value='8000'; document.getElementById('efNote').value='Shop rent';
   o.hasRepeat=!!document.getElementById('efRepeat'); document.getElementById('efRepeat').checked=true; document.getElementById('efSave').click(); await wt(700);
   const e=S.expenses.find(x=>x.note==='Shop rent'); o.repeat=e&&e.repeat;
   const last=new Date(); last.setMonth(last.getMonth()-1); last.setDate(1);
   await r.expenses.doc(e.id).update({createdAt:last.toISOString(),repeatDay:1}); await wt(500);
   o.due=T.autoRepeatDue().length; o.alert=T.smartAlerts().some(a=>a.id==='auto-rep');
   const bz=T.agentParse('record the repeating expenses'); o.bz=bz.text; o.bzRec=bz.confirm(); await wt(700);
   o.after=T.autoRepeatDue().length; o.copies=S.expenses.filter(x=>x.repeatOf===e.id).length;
   const c=r.customers.doc(); await c.set({name:'Maria',balance:0,createdAt:new Date().toISOString()}); await wt(300);
   T.saveInvoiceRecord({number:'INV-T1',billToName:'Maria',payMethod:'credit',items:[{desc:'Bread',qty:10,unitPrice:11.5}],dateStr:T.todayKey()},'invoice',c.id); await wt(2600);
   o.inv=T.autoInvNotOnAccount().length;
   o.put=T.autoPutOnAccount(T.autoInvNotOnAccount()[0],S.customers.find(x=>x.name==='Maria')); await wt(900);
   o.bal=S.customers.find(x=>x.name==='Maria').balance;
   const G=await T.acctGather(), B=T.acctBuild(G); try{ B.journals.forEach(j=>T.acctAssertJournal(j)); o.books='ok'; }catch(err){ o.books=err.message; }
   o.cust=T.acctView(G,B,T.todayKey().slice(0,8)+'01',T.todayKey()).checks.filter(x=>/Customer credit/.test(x.text)).map(x=>x.level);
   o.me=Array.isArray(T.autoMonthEndItems()); o.list=T.agentParse('what do you do automatically').lines.length;
   /* the month end check only comes in the last three days of a month */ const me=new Date(); me.setMonth(me.getMonth()+1,0); await r.tills.doc('lt').set({status:'open',openedAt:new Date().toISOString(),openingFloat:0}); await wt(200); T.autoJobs(me); await wt(300); o.notes=S.agentNotes.filter(n=>/^auto-/.test(n.id)).length; T.autoJobs(me); await wt(300); o.notes2=S.agentNotes.filter(n=>/^auto-/.test(n.id)).length;
   return o; });
 ck('the expense form has Repeats every month', o.hasRepeat&&o.repeat==='monthly', o);
 ck('last month\u2019s rent is due this month and shows in the Alert centre', o.due===1&&o.alert, o);
 ck('Blaze records it after Confirm, once', /Record/.test(o.bz)&&/1 expense recorded/.test(o.bzRec)&&o.after===0&&o.copies===1, o);
 ck('a credit invoice is listed until it is on account', o.inv===1, o.inv);
 ck('putting it on account raises what Maria owes', o.put===true&&o.bal===115, o);
 ck('the books balance and agree with the customer list', o.books==='ok'&&o.cust.every(l=>l==='ok'), o);
 ck('month end check and the automations list work', o.me&&o.list>=8, o);
 ck('the jobs leave each note once', o.notes>=1&&o.notes2===o.notes, o);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
